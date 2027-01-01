/** A failure that no page caught. */
import { ApiError } from '../api/api-client.service.ts';
import { HTTP_UNAUTHORIZED } from '../api/constants/status-code.constants.ts';
import { t } from '../i18n/shell.text.ts';

/**
 * What to tell the user of it, or null when there is nothing to tell. An error of the code speaks
 * to a developer, and stays in the console.
 */
export function unhandledMessageOf(reason: unknown): string | null {
    if (!(reason instanceof ApiError)) {
        return t('Something went wrong. Check your last step before you go on.');
    }
    // The end of the session is said by the desktop, over everything, and once.
    if (reason.isAborted || reason.status === HTTP_UNAUTHORIZED) return null;
    return reason.message;
}
