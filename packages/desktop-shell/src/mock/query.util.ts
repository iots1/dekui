/** The query parameters of a list, read and refused as the backend does. */
import type { Pagination } from '../api/envelope.type.ts';
import type { MockRow } from './mock.type.ts';
import { badParameter } from './problem.util.ts';

const DEFAULT_LIMIT = 10;
/** More than this is refused. */
const MAX_LIMIT = 2000;
/** More than this is cut short, and flagged. */
const CAP_LIMIT = 500;
const MAX_PAGE = 10000;
const IGNORE_LIMIT_CAP = 5000;
const KNOWN = [
    'page',
    'offset',
    'limit',
    'sort',
    's',
    'filter',
    'or',
    'fields',
    'exclude_ids',
    'timezone',
    'ignore_limit',
    'get_count_only',
];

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

const OPERATORS: Record<string, (actual: unknown, value: string) => boolean> = {
    $eq: (a, v) => textOf(a) === v,
    $ne: (a, v) => textOf(a) !== v,
    $in: (a, v) => v.split(',').includes(textOf(a)),
    $cont: (a, v) => textOf(a).toLowerCase().includes(v.toLowerCase()),
    $starts: (a, v) => textOf(a).toLowerCase().startsWith(v.toLowerCase()),
    $gt: (a, v) => compare(a, typeof a === 'number' ? Number(v) : v) > 0,
    $gte: (a, v) => compare(a, typeof a === 'number' ? Number(v) : v) >= 0,
    $lt: (a, v) => compare(a, typeof a === 'number' ? Number(v) : v) < 0,
    $lte: (a, v) => compare(a, typeof a === 'number' ? Number(v) : v) <= 0,
    $isnull: (a) => a === null || a === undefined,
    $notnull: (a) => a !== null && a !== undefined,
};

/** `field||$operator||value` */
function condition(text: string, parameter: string, columns: string[]): (row: MockRow) => boolean {
    const [field = '', operator = '', value = ''] = text.split('||');
    const column = columnOf(field, parameter, columns);
    const test = Object.hasOwn(OPERATORS, operator) ? OPERATORS[operator] : undefined;
    if (test === undefined) throw badParameter(parameter, `Unknown operator '${operator}'`);
    return (row) => test(row[column], value);
}

/** s={"status":"BOOKED","name.th":{"$cont":"a"}} */
function search(text: string, columns: string[]): ((row: MockRow) => boolean)[] {
    let parsed: unknown;
    try {
        parsed = JSON.parse(text);
    } catch {
        throw badParameter('s', 's must be JSON');
    }
    if (typeof parsed !== 'object' || parsed === null) throw badParameter('s', 's must be JSON');
    return Object.entries(parsed as Record<string, unknown>).flatMap(([field, wanted]) => {
        const tests =
            typeof wanted === 'object' && wanted !== null
                ? Object.entries(wanted)
                : [['$eq', wanted] as [string, unknown]];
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

export interface Listed {
    rows: MockRow[];
    pagination: Pagination;
    /** The columns asked for, or null for all of them. */
    fields: string[] | null;
    isPaged: boolean;
}

export function listed(all: MockRow[], query: URLSearchParams, columns: string[]): Listed {
    for (const name of query.keys()) {
        if (!KNOWN.includes(name)) throw badParameter(name, `property ${name} should not exist`);
    }
    const filters = [
        ...query.getAll('filter').map((f) => condition(f, 'filter', columns)),
        ...search(query.get('s') ?? '{}', columns),
    ];
    const alternatives = query.getAll('or').map((f) => condition(f, 'or', columns));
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
