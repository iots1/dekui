/** Nothing a browser would run as a page: a stored file is opened on the application's origin. */
export const FILE_TYPES: readonly string[] = ['application/pdf', 'image/jpeg', 'image/png'];

export const KB_BYTES = 1024;
export const MB_BYTES: number = 1024 * KB_BYTES;

export const MAX_FILE_BYTES: number = 5 * MB_BYTES;
