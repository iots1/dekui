/** Between the path of a route, such as `guests/:id`, and an address. */
import type { IRoute } from '../core/interfaces/route.interface.ts';
import type { Params } from '../core/types/params.type.ts';
import { ROUTE_PARAM } from './constants/route.constants.ts';

/** The address of a page of this path; null when a parameter that the path names is missing. */
export function pathOf(pattern: string, params: Params = {}): string | null {
    const valueOf = (key: string): string => params[key] ?? '';
    const isLacking = [...pattern.matchAll(ROUTE_PARAM)].some(
        ([, key = '']) => valueOf(key) === '',
    );
    if (isLacking) return null;
    return pattern.replace(ROUTE_PARAM, (_, key: string) => encodeURIComponent(valueOf(key)));
}

/** The route an address leads to, with what it holds; null when it leads nowhere. */
export function routeAt(
    routes: Iterable<Pick<IRoute, 'name' | 'path'>>,
    path: string,
): { name: string; params: Params } | null {
    for (const route of routes) {
        const keys: string[] = [];
        const pattern = route.path.replace(ROUTE_PARAM, (_, key: string) => {
            keys.push(key);
            return '([^/]+)';
        });
        const found = new RegExp(`^${pattern}$`).exec(path);
        if (found === null) continue;
        try {
            const params = keys.map((key, i): [string, string] => [
                key,
                decodeURIComponent(found[i + 1] ?? ''),
            ]);
            return { name: route.name, params: Object.fromEntries(params) };
        } catch {
            return null; // a `%` that stands for no character
        }
    }
    return null;
}
