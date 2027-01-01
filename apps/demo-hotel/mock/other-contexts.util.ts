/** What a table of one context lets the pages of another read. */
import type { IMockResource, IMockWrite, MockNeed, MockRule } from '@dekui/desktop-shell/mock';

import { OTHER_CONTEXT_READERS } from './constants/other-readers.constants.ts';

function withReaders(rule: MockRule, others: readonly string[]): MockRule {
    return (write: IMockWrite): MockNeed =>
        others.concat(typeof rule === 'function' ? rule(write) : rule);
}

export function acrossContexts(resource: IMockResource): IMockResource {
    const { type, permissions } = resource;
    const read = withReaders(permissions?.read ?? [], OTHER_CONTEXT_READERS.get(type) ?? []);
    return { ...resource, permissions: { ...permissions, read } };
}
