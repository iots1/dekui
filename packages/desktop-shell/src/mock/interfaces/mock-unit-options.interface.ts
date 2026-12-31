import type { MockSession } from '../types/mock-session.type.ts';
import type { IMockDb } from './mock-db.interface.ts';
import type { IMockResource } from './mock-resource.interface.ts';

export interface IMockUnitOptions {
    db: IMockDb;
    resources: IMockResource[];
    session: (() => MockSession | undefined) | undefined;
    shouldPermitEachWrite: boolean;
}
