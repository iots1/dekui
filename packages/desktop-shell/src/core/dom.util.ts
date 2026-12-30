/** What can stand between two tags. Nothing is drawn for null, undefined and false. */
export type Child = Node | string | number | false | null | undefined | Child[];

/** Attributes and properties; `on<event>` adds a listener. */
export type Props = {
    [Type in keyof HTMLElementEventMap as `on${Type}`]?: (event: HTMLElementEventMap[Type]) => void;
} & {
    class?: string;
    dataset?: Record<string, string | number>;
    [name: string]: unknown;
};

function toNodes(child: Child): (Node | string)[] {
    if (child === null || child === undefined || child === false) return [];
    if (Array.isArray(child)) return child.flatMap(toNodes);
    return [typeof child === 'number' ? String(child) : child];
}

/**
 * Tiny element builder. Children are appended as text nodes / elements, never parsed
 * as HTML, so data cannot inject markup. Do not use innerHTML in this project.
 */
export function h<Tag extends keyof HTMLElementTagNameMap>(
    tag: Tag,
    props: Props = {},
    ...children: Child[]
): HTMLElementTagNameMap[Tag] {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (value === null || value === undefined || value === false) continue;
        if (key === 'class') el.className = props.class ?? '';
        else if (key === 'dataset') Object.assign(el.dataset, value);
        else if (key.startsWith('on')) el.addEventListener(key.slice(2), value as EventListener);
        else if (key in el && typeof value !== 'string') Object.assign(el, { [key]: value });
        else if (value === true) el.setAttribute(key, '');
        else if (typeof value === 'string' || typeof value === 'number') {
            el.setAttribute(key, String(value));
        }
    }
    el.append(...children.flatMap(toNodes));
    return el;
}

let sequence = 0;

/** Ids for aria attributes: a page may be open in several windows at once. */
export const uid = (prefix = 'id'): string => `${prefix}-${++sequence}`;
