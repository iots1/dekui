/** What may be attached, and how a size reads. */

/** Nothing a browser would run as a page: a stored file is opened on the application's origin. */
import type { FileProblem } from './types/file-problem.type.ts';

export const FILE_TYPES: readonly string[] = ['application/pdf', 'image/jpeg', 'image/png'];

export const MAX_FILE_BYTES: number = 5 * 1024 * 1024;

export function fileProblem({ type, size }: { type: string; size: number }): FileProblem | null {
    if (!FILE_TYPES.includes(type)) return 'TYPE';
    if (size <= 0) return 'EMPTY';
    return size > MAX_FILE_BYTES ? 'SIZE' : null;
}

export function formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
