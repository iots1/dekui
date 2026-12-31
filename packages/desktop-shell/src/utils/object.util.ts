import { PROTOTYPE_KEYS } from './constants/path.constants.ts';

/** An object with keys: not null, not an array. */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/** What the object itself holds at `key`, never what it inherits. */
function ownValue(node: object, key: string): unknown {
    return Object.hasOwn(node, key) ? Reflect.get(node, key) : undefined;
}

/** Objects and arrays alike: a path such as 'addresses.0.zipcode' goes through both. */
export function getPath(object: object, path: string): unknown {
    return path.split('.').reduce<unknown>((node, key) => {
        if (typeof node !== 'object' || node === null || PROTOTYPE_KEYS.includes(key)) {
            return undefined;
        }
        return ownValue(node, key);
    }, object);
}

/** Throws for a path that names a prototype key, and writes nothing then. */
export function setPath<Target extends object>(
    object: Target,
    path: string,
    value: unknown,
): Target {
    const keys = path.split('.');
    if (keys.some((key) => PROTOTYPE_KEYS.includes(key))) {
        throw new Error(`A path may not lead into a prototype: ${path}`);
    }
    const last = keys.pop() ?? path;
    let node: object = object;
    for (const key of keys) {
        const found = ownValue(node, key);
        const child = found ?? {};
        if (typeof child !== 'object') throw new TypeError(`No object at '${key}' of: ${path}`);
        if (child !== found) Object.assign(node, { [key]: child });
        node = child;
    }
    Object.assign(node, { [last]: value });
    return object;
}
