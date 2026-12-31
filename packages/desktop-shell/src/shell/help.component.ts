import { h } from '../core/dom.util.ts';
import type { IBinding } from '../core/interfaces/binding.interface.ts';
import { t } from '../i18n/shell.text.ts';
import { formatCombo } from '../keymap/keyboard.service.ts';
import { openDialog } from '../widgets/dialog.component.ts';
import { FIELD_HELP_ROWS } from './constants/help.constants.ts';
import type { HelpRow } from './types/help-row.type.ts';

export function openHelp(bindings: IBinding[]): Promise<unknown> {
    const rows: HelpRow[] = [
        ...bindings
            .filter((binding) => binding.isEnabled?.() ?? true)
            .map<HelpRow>((binding) => [binding.keys.map(formatCombo).join(' , '), binding.label]),
        ...FIELD_HELP_ROWS,
    ];
    return openDialog({
        title: t('Keyboard shortcuts'),
        body: h(
            'table',
            { class: 'keys' },
            h(
                'tbody',
                {},
                rows.map(([key, label]) =>
                    h('tr', {}, h('th', {}, h('kbd', {}, key)), h('td', {}, label)),
                ),
            ),
        ),
        actions: [{ label: t('Close'), value: null, isPrimary: true }],
    });
}
