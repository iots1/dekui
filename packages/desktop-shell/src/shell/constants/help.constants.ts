import { t } from '../../i18n/shell.text.ts';
import type { HelpRow } from '../types/help-row.type.ts';

export const FIELD_HELP_ROWS: readonly HelpRow[] = [
    ['Tab / Shift+Tab', t('Next field / previous field')],
    ['Enter', t('Press the green button to finish the step (Ctrl/⌘+Enter in a multi-line field)')],
    [t('Code or letters + Enter'), t('Pick an option in a combobox')],
    ['↓', t('Open the list of options')],
    ['Space', t('Tick a checkbox')],
    [t('Alt+O, then Move or Resize'), t('Arrows move or resize the window, Shift for small steps')],
    ['ddmmyyyy', t('Type a date, such as 01022027')],
    ['Arrows / Shift+arrows', t('Select / move desktop icons')],
    ['Delete', t('Remove a desktop icon or a Dock app')],
    ['Arrows / Shift+←→ / Enter', t('In a calendar: move / select days / open')],
    ['Shift+arrows / Home', t('Move a panel (on its title) / put it back')],
    [`Alt+0 ${t('or')} Ctrl+K`, t('Dock settings: auto-hide, size, magnification')],
    ['Shift+F10', t('Options of an icon or app (as right-click)')],
];
