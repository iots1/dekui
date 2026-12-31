import type { MockCondition } from '../types/mock-condition.type.ts';
import type { IMockAction } from './mock-action.interface.ts';
import type { IMockPermissions } from './mock-permissions.interface.ts';
import type { IMockWithheld } from './mock-withheld.interface.ts';

/** A table of the pretend backend. */
export interface IMockResource {
    /** Plural kebab-case: the path and the JSON:API `type`. */
    type: string;
    /** Columns a body may set. Others are dropped, as a whitelisting pipe does. */
    columns: string[];
    required?: string[];
    unique?: string[];
    /**
     * Rows that name an uploaded file: adds POST /<type>/presign and GET /<type>/:id/download-url.
     * The columns must include `object_key`, `content_type` and `size`.
     */
    holdsFiles?: boolean;
    /** The rows to start with. Asked for only while nothing is stored. */
    seed?: () => Promise<unknown>;
    /** Who may ask for what. Looked at only when the mock is told who is asking. */
    permissions?: IMockPermissions;
    /**
     * By permission: whether it counts for a row, for a user who holds it only under a condition.
     * A permission without one counts as held.
     */
    conditions?: Readonly<Record<string, MockCondition>>;
    /** By name: the writes that belong together, each asked for with one request of a row. */
    actions?: Readonly<Record<string, IMockAction>>;
    /** Columns that not every reader of a row is given. Looked at as `permissions` are. */
    withheld?: IMockWithheld;
    /**
     * Rows that the application ships and nobody edits: asked of `seed` on every request, never
     * stored, and no write is taken. Give each row its `id`.
     */
    isReadOnly?: boolean;
}
