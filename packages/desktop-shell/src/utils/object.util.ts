/** Objects and arrays alike: a path such as 'addresses.0.zipcode' goes through both. */
import type { PathNode } from './types/path-node.type.ts';

export function getPath(object: object, path: string): unknown {
    return path.split('.').reduce<unknown>((node, key) => (node as PathNode)?.[key], object);
}

export function setPath<Target extends object>(
    object: Target,
    path: string,
    value: unknown,
): Target {
    const keys = path.split('.');
    const last = keys.pop() ?? path;
    let node = object as Record<string, unknown>;
    for (const key of keys) node = (node[key] ??= {}) as Record<string, unknown>;
    node[last] = value;
    return object;
}
