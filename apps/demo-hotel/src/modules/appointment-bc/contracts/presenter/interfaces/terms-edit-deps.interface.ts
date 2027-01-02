import type { HeldRead } from '@dekui/desktop-shell';

/** What asking for the terms of a contract needs of the page that asks. */
export interface ITermsEditDeps {
    reading: HeldRead;
    /** Reads the page again, after a save that was refused. */
    reload: () => Promise<void>;
}
