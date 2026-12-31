import type { IMockResource } from './mock-resource.interface.ts';
import type { IMockRow } from './mock-row.interface.ts';

/** A table as an action found it, and as it has written it so far. */
export interface IMockStaged {
    resource: IMockResource;
    before: IMockRow[];
    after: IMockRow[];
}
