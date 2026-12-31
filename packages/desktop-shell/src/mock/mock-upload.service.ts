/**
 * The file half of the pretend backend, as presigned uploads work: ask for a ticket, PUT the bytes
 * to its URL, then create the record that names the object.
 */
import { fileProblem } from '../utils/file.util.ts';
import { REFUSAL_DETAILS, TICKET_LIFETIME_MS } from './constants/upload.constants.ts';
import type { ILinks } from './interfaces/links.interface.ts';
import type { IMockFiles } from './interfaces/mock-files.interface.ts';
import type { ITickets } from './interfaces/tickets.interface.ts';
import { invalid, type Problem } from './problem.util.ts';

/** The refusal of a file of this type and size, or null. */
export function refusalOf(type: unknown, size: unknown): Problem | null {
    const problem = fileProblem({
        type: typeof type === 'string' ? type : '',
        size: typeof size === 'number' ? size : 0,
    });
    if (problem === null) return null;
    const field = problem === 'TYPE' ? 'content_type' : 'size';
    return invalid([{ field, detail: REFUSAL_DETAILS[problem] }]);
}

/**
 * Stands for the signature of an upload URL. The key is the secret: only who asked for the ticket
 * has been told it, and it is spent before any record shows it.
 */
export function createTickets(): ITickets {
    const until = new Map<string, number>();
    const uploaded = new Set<string>();
    return {
        issue(key): void {
            until.set(key, Date.now() + TICKET_LIFETIME_MS);
        },
        take(key): boolean {
            const isInTime = Date.now() < (until.get(key) ?? 0);
            until.delete(key);
            return isInTime;
        },
        keep(key): void {
            uploaded.add(key);
        },
        claim: (key) => uploaded.delete(key),
    };
}

/** Stands for signed download URLs. A link lives until its file is removed or the page is closed. */
export function createLinks(): ILinks {
    const links = new Map<string, string>();
    return {
        to(key, file): string {
            const link = links.get(key) ?? URL.createObjectURL(file);
            links.set(key, link);
            return link;
        },
        drop(key): void {
            const link = links.get(key);
            if (link !== undefined) URL.revokeObjectURL(link);
            links.delete(key);
        },
    };
}

/**
 * What the record says about its file comes from the stored object, not from the body. An object is
 * named by one record: whoever reads a key cannot name it in a record of their own, to download it
 * under that record's rights.
 */
export async function storedFile(
    files: IMockFiles,
    tickets: ITickets,
    type: string,
    key: unknown,
): Promise<{ content_type: string; size: number }> {
    if (typeof key === 'string' && key.startsWith(`${type}/`)) {
        const file = await files.get(key);
        if (file !== null && tickets.claim(key))
            return { content_type: file.type, size: file.size };
    }
    throw invalid([{ field: 'object_key', detail: 'was not uploaded yet' }]);
}
