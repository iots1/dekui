import { thaiRowToDigits } from '../utils/digit-input.util.ts';
import type { ICommitOptions } from './interfaces/commit-options.interface.ts';
import type { ICommit } from './interfaces/commit.interface.ts';
import type { IOption } from './interfaces/option.interface.ts';

const norm = (s: string | null | undefined): string => (s ?? '').trim().toLowerCase();
const bare = (code: string): string => norm(code).replace(/^0+(?=\d)/, '');

/** Lower is better, null means no match. */
function rank(option: IOption<unknown>, query: string): number | null {
    const q = norm(query);
    const label = norm(option.label);
    const aliases = (option.aliases ?? []).map(norm);
    if (option.code !== undefined && bare(option.code) === bare(q)) return 0;
    if (label === q) return 1;
    if (aliases.includes(q)) return 2;
    if (label.startsWith(q)) return 3;
    if (label.includes(q)) return 4;
    if (aliases.some((a) => a.startsWith(q))) return 5;
    return null;
}

export function matchOptions<Item extends IOption<unknown>>(
    options: Item[],
    query: string | undefined,
): Item[] {
    if (query === undefined || norm(query) === '') return options;
    const search = (q: string): Item[] =>
        options
            .flatMap((option) => {
                const score = rank(option, q);
                return score === null ? [] : [{ option, score }];
            })
            .sort((a, b) => a.score - b.score)
            .map((r) => r.option);

    const found = search(query);
    if (found.length > 0) return found;
    // Nothing matched as text: maybe a numeric code typed with the Thai layout on.
    const digits = thaiRowToDigits(query);
    if (!/^\d+$/.test(digits)) return [];
    const byCode = options.filter((o) => o.code !== undefined && bare(o.code) === bare(digits));
    return byCode.length > 0 || digits.length < 3 ? byCode : search(digits); // e.g. a postcode
}

/**
 * The rows to show and the one to highlight. An opened list (no query) starts at the current
 * value, even when that is past the `limit` rows that fit.
 */
export function listView<Item extends IOption<unknown>>(
    options: Item[],
    { value, query, limit = 50 }: { value?: unknown; query?: string; limit?: number },
): { rows: Item[]; index: number } {
    const found = matchOptions(options, query);
    const at = norm(query) === '' ? found.findIndex((o) => o.value === value) : 0;
    const start = Math.max(0, Math.min(at - limit / 2, found.length - limit));
    return { rows: found.slice(start, start + limit), index: Math.max(0, at - start) };
}

/**
 * Whether leaving with `key` takes the highlighted row. Enter takes it once the user arrowed or
 * asked for the list; Tab only after arrowing, so tabbing past an open list records nothing.
 */
export const takesHighlight = ({
    key,
    hasArrowed,
    hasAsked,
}: {
    key?: string | undefined;
    hasArrowed: boolean;
    hasAsked: boolean;
}): boolean => (key === 'Enter' && (hasArrowed || hasAsked)) || (key === 'Tab' && hasArrowed);

/**
 * What a combobox should hold when the user leaves it.
 * `isPicked` = the user confirmed `highlighted`, see takesHighlight().
 */
export function resolveCommit<Item extends IOption<unknown>>({
    options,
    value,
    text,
    highlighted = null,
    isPicked = false,
    canBeFreeText = false,
}: ICommitOptions<Item>): ICommit<Item> {
    const chosen = (option: Item): ICommit<Item> => ({
        value: option.value,
        text: option.text ?? option.label,
        option,
    });
    if (isPicked && highlighted !== null) return chosen(highlighted);

    const typed = text.trim();
    if (typed === '') return { value: null, text: '' };
    // Untouched text keeps its value: the highlight must not replace free text, a value that
    // left the list, or the second of two options that share a value.
    const current = options.find((o) => o.value === value);
    const shown = current !== undefined ? (current.text ?? current.label) : value;
    if (value !== null && String(shown) === text) return { value, text };

    if (canBeFreeText) {
        const option = options.find((o) => (o.text ?? o.label) === typed) ?? highlighted;
        return option !== null ? chosen(option) : { value: typed, text: typed };
    }
    const best = highlighted ?? matchOptions(options, typed)[0];
    return best !== undefined ? chosen(best) : { value: null, text: typed, isUnmatched: true };
}
