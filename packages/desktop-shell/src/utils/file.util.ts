/** What may be attached, and how a size reads. */

/** Nothing a browser would run as a page: a stored file is opened on the application's origin. */
import type { FileProblem } from './types/file-problem.type.ts';

export const FILE_TYPES: readonly string[] = ['application/pdf', 'image/jpeg', 'image/png'];

const KB = 1024;
const MB = 1024 * KB;

export const MAX_FILE_BYTES: number = 5 * MB;

export function fileProblem({ type, size }: { type: string; size: number }): FileProblem | null {
    if (!FILE_TYPES.includes(type)) return 'TYPE';
    if (size <= 0) return 'EMPTY';
    return size > MAX_FILE_BYTES ? 'SIZE' : null;
}

export function formatSize(bytes: number): string {
    if (bytes < KB) return `${bytes} B`;
    if (bytes < MB) return `${Math.round(bytes / KB)} KB`;
    return `${(bytes / MB).toFixed(1)} MB`;
}
