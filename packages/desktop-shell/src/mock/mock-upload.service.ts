/**
 * The file half of the pretend backend, as presigned uploads work: ask for a ticket, PUT the bytes
 * to its URL, then create the record that names the object.
 */
import { FILE_TYPES, fileProblem, MAX_FILE_BYTES } from '../utils/file.util.ts';
import type { MockFiles } from './mock-files.store.ts';
import { invalid, type Problem } from './problem.util.ts';

/** The path under `basePath` that stands for the object storage. */
export const STORAGE_PATH = '_storage';

const DETAILS = {
    TYPE: `content_type must be one of ${FILE_TYPES.join(', ')}`,
    EMPTY: 'the file is empty',
    SIZE: `size must not be greater than ${MAX_FILE_BYTES}`,
} as const;

/** The refusal of a file of this type and size, or null. */
export function refusalOf(type: unknown, size: unknown): Problem | null {
    const problem = fileProblem({
        type: typeof type === 'string' ? type : '',
        size: typeof size === 'number' ? size : 0,
    });
    if (problem === null) return null;
    const field = problem === 'TYPE' ? 'content_type' : 'size';
    return invalid([{ field, detail: DETAILS[problem] }]);
}

export interface Links {
    /** The link to a stored file, the same one every time it is asked for. */
    to: (key: string, file: Blob) => string;
    drop: (key: string) => void;
}

/** Stands for signed URLs. A link lives until its file is removed or the page is closed. */
export function createLinks(): Links {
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

/** What the record says about its file comes from the stored object, not from the body. */
export async function storedFile(
    files: MockFiles,
    type: string,
    key: unknown,
): Promise<{ content_type: string; size: number }> {
    const file =
        typeof key === 'string' && key.startsWith(`${type}/`) ? await files.get(key) : null;
    if (file === null) throw invalid([{ field: 'object_key', detail: 'was not uploaded yet' }]);
    return { content_type: file.type, size: file.size };
}
