import { h } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import { answerUnlessGivenUp } from './busy.util.ts';
import { finishDialog, openDialog } from './dialog.component.ts';
import type { IHeldAnswer } from './interfaces/held-answer.interface.ts';

/**
 * Holds the keyboard while something is read before a question, a form or a new tab can be shown:
 * what is typed meanwhile reaches neither the page nor what comes next, and no shortcut runs. Call
 * it in the key's own turn, before anything else is awaited. -> what was read, or null when the user
 * gave up with Esc, and then nothing more is to be opened. It does not stop the work itself, so give
 * it a read, not a write.
 */
export function holdKeyboard<Value>(work: Promise<Value>): Promise<IHeldAnswer<Value> | null> {
    const hint = h('p', { role: 'status' }, t('Esc stops waiting'));
    const ended = openDialog({ title: t('Loading…'), body: hint, className: 'dialog--menu' });
    return answerUnlessGivenUp(work, { ended, release: () => finishDialog(hint, null) });
}
