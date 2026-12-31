import { FILE_TYPES, MAX_FILE_BYTES } from '../../utils/constants/file.constants.ts';
import type { FileProblem } from '../../utils/types/file-problem.type.ts';

export const FILE_STORE = 'files';

/** The path under `basePath` that stands for the object storage. */
export const STORAGE_PATH = '_storage';

/** How long a signed URL takes bytes. */
export const TICKET_LIFETIME_MS: number = 5 * 60 * 1000;

export const REFUSAL_DETAILS: Readonly<Record<FileProblem, string>> = {
    TYPE: `content_type must be one of ${FILE_TYPES.join(', ')}`,
    EMPTY: 'the file is empty',
    SIZE: `size must not be greater than ${MAX_FILE_BYTES}`,
};
