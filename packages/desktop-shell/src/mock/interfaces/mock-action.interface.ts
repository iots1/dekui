import type { MockRule } from '../types/mock-rule.type.ts';
import type { IMockActionRequest } from './mock-action-request.interface.ts';
import type { IMockRefusal } from './mock-refusal.interface.ts';
import type { IMockTables } from './mock-tables.interface.ts';

/** POST /<type>/:id/<name>: what a server does in one transaction. */
export interface IMockAction {
    /**
     * Who may ask for it, as a rule of `permissions` says; `values` is the body and `row` the row
     * of the path. Left out, it is closed.
     */
    permission?: MockRule;
    /** Also ask each write of the handler of its table's `permissions`, as a request of its own. */
    shouldPermitEachWrite?: boolean;
    /** Resolves with null when it is done. A refusal or a throw leaves every table as it was. */
    run: (request: IMockActionRequest, tables: IMockTables) => Promise<IMockRefusal | null>;
}
