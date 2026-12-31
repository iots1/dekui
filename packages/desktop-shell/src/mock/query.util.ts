/** The query parameters of a list, read and refused as the backend does. */

import { isRecord } from '../utils/object.util.ts';
import {
    CAP_LIMIT,
    DEFAULT_LIMIT,
    IGNORE_LIMIT_CAP,
    KNOWN_PARAMETERS,
    MAX_LIMIT,
    MAX_PAGE,
} from './constants/query.constants.ts';
import type { IListed } from './interfaces/listed.interface.ts';
import type { IMockRow } from './interfaces/mock-row.interface.ts';
import { badParameter } from './problem.util.ts';

/** `name.th` names the same column as `name_th`. */
function columnOf(field: string, parameter: string, columns: string[]): string {
    const column = field.replace(/\.(th|en)$/, '_$1');
    if (!columns.includes(column)) throw badParameter(parameter, `Unknown field '${field}'`);
    return column;
}

function textOf(value: unknown): string {
    if (typeof value === 'string') return value;
    return value === null || value === undefined ? '' : JSON.stringify(value);
}

const compare = (a: unknown, b: unknown): number =>
    typeof a === 'number' && typeof b === 'number'
        ? a - b
        : textOf(a).localeCompare(textOf(b), undefined, { numeric: true });

const digitsOf = (text: string): string => text.replace(/\D/g, '');

/** As in SQL, a column that is empty matches no comparison. */
const ordered =
    (holds: (difference: number) => boolean) =>
    (actual: unknown, value: string): boolean =>
        actual !== null &&
        actual !== undefined &&
        holds(compare(actual, typeof actual === 'number' ? Number(value) : value));

const operators: Record<string, (actual: unknown, value: string) => boolean> = {
    $eq: (actual, value) => textOf(actual) === value,
    $ne: (actual, value) => textOf(actual) !== value,
    $in: (actual, value) => value.split(',').includes(textOf(actual)),
    $cont: (actual, value) => textOf(actual).toLowerCase().includes(value.toLowerCase()),
    $starts: (actual, value) => textOf(actual).toLowerCase().startsWith(value.toLowerCase()),
    // A phone number is stored with dashes or spaces that nobody types.
    $digits: (actual, value) =>
        digitsOf(value) !== '' && digitsOf(textOf(actual)).includes(digitsOf(value)),
    $gt: ordered((difference) => difference > 0),
    $gte: ordered((difference) => difference >= 0),
    $lt: ordered((difference) => difference < 0),
    $lte: ordered((difference) => difference <= 0),
    $isnull: (actual) => actual === null || actual === undefined,
    $notnull: (actual) => actual !== null && actual !== undefined,
};

/** `field||$operator||value` */
function condition(text: string, parameter: string, columns: string[]): (row: IMockRow) => boolean {
    const [field = '', operator = '', value = ''] = text.split('||');
    const column = columnOf(field, parameter, columns);
    const test = Object.hasOwn(operators, operator) ? operators[operator] : undefined;
    if (test === undefined) throw badParameter(parameter, `Unknown operator '${operator}'`);
    return (row) => test(row[column], value);
}

/** s={"status":"BOOKED","name.th":{"$cont":"a"}} */
function search(text: string, columns: string[]): ((row: IMockRow) => boolean)[] {
    let parsed: unknown;
    try {
        parsed = JSON.parse(text);
    } catch {
        throw badParameter('s', 's must be JSON');
    }
    if (!isRecord(parsed)) throw badParameter('s', 's must be JSON');
    return Object.entries(parsed).flatMap(([field, wanted]) => {
        const tests: [string, unknown][] =
            typeof wanted === 'object' && wanted !== null
                ? Object.entries(wanted)
                : [['$eq', wanted]];
        return tests.map(([operator, value]) =>
            condition(`${field}||${operator}||${textOf(value)}`, 's', columns),
        );
    });
}

function numberOf(query: URLSearchParams, name: string, fallback: number, max: number): number {
    const text = query.get(name);
    if (text === null) return fallback;
    const value = Number(text);
    if (!Number.isInteger(value) || value < 0) throw badParameter(name, `${name} must be a number`);
    if (value > max) throw badParameter(name, `${name} must not be greater than ${max}`);
    return value;
}

export function listed(all: IMockRow[], query: URLSearchParams, columns: string[]): IListed {
    for (const name of query.keys()) {
        if (!KNOWN_PARAMETERS.includes(name))
            throw badParameter(name, `property ${name} should not exist`);
    }
    const filters = [
        ...query.getAll('filter').map((filter) => condition(filter, 'filter', columns)),
        ...search(query.get('s') ?? '{}', columns),
    ];
    const alternatives = query.getAll('or').map((filter) => condition(filter, 'or', columns));
    const excluded = (query.get('exclude_ids') ?? '').split(',');
    const rows = all.filter(
        (row) =>
            !excluded.includes(row.id) &&
            filters.every((meets) => meets(row)) &&
            (alternatives.length === 0 || alternatives.some((meets) => meets(row))),
    );

    const orders = (query.get('sort') ?? '')
        .split(',')
        .filter((part) => part !== '')
        .map((part) => {
            const [field = '', direction = 'asc'] = part.split(':');
            const column = columnOf(field, 'sort', columns);
            return { column, sign: direction === 'desc' ? -1 : 1 };
        });
    rows.sort((a, b) => {
        for (const { column, sign } of orders) {
            const result = compare(a[column], b[column]);
            if (result !== 0) return sign * result;
        }
        return 0;
    });

    const fields = query.get('fields');
    const isWhole = query.get('ignore_limit') === 'true';
    const asked = numberOf(query, 'limit', DEFAULT_LIMIT, MAX_LIMIT);
    const size = isWhole ? IGNORE_LIMIT_CAP : Math.min(Math.max(1, asked), CAP_LIMIT);
    const page = Math.max(1, numberOf(query, 'page', 1, MAX_PAGE));
    const offset = isWhole ? 0 : numberOf(query, 'offset', (page - 1) * size, rows.length);
    const isCut = isWhole ? rows.length > IGNORE_LIMIT_CAP : asked > CAP_LIMIT;
    return {
        rows: query.get('get_count_only') === 'true' ? [] : rows.slice(offset, offset + size),
        pagination: {
            page: isWhole ? 1 : page,
            page_size: isWhole ? rows.length : size,
            total: rows.length,
            total_records: rows.length,
            total_pages: isWhole ? 1 : Math.ceil(rows.length / size),
            ...(isCut ? { is_large_dataset: true } : {}),
        },
        fields:
            fields === null
                ? null
                : fields.split(',').flatMap((field) =>
                      // A bare bilingual name takes both sides.
                      columns.includes(`${field}_th`)
                          ? [`${field}_th`, `${field}_en`]
                          : [columnOf(field, 'fields', columns)],
                  ),
        isPaged: !isWhole,
    };
}
