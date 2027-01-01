import { SESSION_END_PAUSE_MS } from './constants/session-end.constants.ts';

/**
 * Whether the message that the session has ended has stood long enough to have been seen. It comes
 * up by itself, under whatever the user is typing: the Enter that was meant for a form would
 * otherwise answer it.
 */
export function wasSeen(shownAtMs: number, nowMs: number): boolean {
    return nowMs - shownAtMs >= SESSION_END_PAUSE_MS;
}
