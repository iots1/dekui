/** What may be attached, and how a size reads. */
import { FILE_TYPES, KB_BYTES, MAX_FILE_BYTES, MB_BYTES } from './constants/file.constants.ts';
import type { FileProblem } from './types/file-problem.type.ts';

export function fileProblem({ type, size }: { type: string; size: number }): FileProblem | null {
    if (!FILE_TYPES.includes(type)) return 'TYPE';
    if (size <= 0) return 'EMPTY';
    return size > MAX_FILE_BYTES ? 'SIZE' : null;
}

export function formatSize(bytes: number): string {
    if (bytes < KB_BYTES) return `${bytes} B`;
    if (bytes < MB_BYTES) return `${Math.round(bytes / KB_BYTES)} KB`;
    return `${(bytes / MB_BYTES).toFixed(1)} MB`;
}
