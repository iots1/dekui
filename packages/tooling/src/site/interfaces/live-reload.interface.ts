import type { IncomingMessage, ServerResponse } from 'node:http';

export interface ILiveReload {
    /** Keeps the response open, to tell that page about changes. */
    connect: (req: IncomingMessage, res: ServerResponse) => void;
}
