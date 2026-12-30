import { h, uid } from '../../../core/dom.util.ts';
import { t } from '../../../i18n/shell.text.ts';
import { finishDialog, openDialog } from '../../../widgets/dialog.component.ts';
import {
    DOCK_DEFAULTS,
    DOCK_SIZES,
    type DockSettings,
    type DockSize,
} from '../../domain/dock.model.ts';

interface DockSettingsOptions {
    settings: DockSettings;
    onChange: (settings: DockSettings) => void;
}

interface Choice {
    input: HTMLInputElement;
    el: HTMLElement;
}

interface Slider {
    el: HTMLElement;
    /** Moves it to the current setting. */
    show: () => void;
}

/**
 * The dock's settings. Every change shows at once; Tab moves between them, the arrows change
 * a value, Enter closes.
 */
export function openDockSettings({ settings, onChange }: DockSettingsOptions): Promise<unknown> {
    let current = settings;
    const change = (patch: Partial<DockSettings>): void => {
        current = { ...current, ...patch };
        onChange(current);
    };

    const name = uid('dock-show');
    const choice = (label: string, isHidden: boolean): Choice => {
        const input = h('input', {
            type: 'radio',
            name,
            onchange: () => change({ is_auto_hidden: isHidden }),
        });
        input.checked = current.is_auto_hidden === isHidden;
        return { input, el: h('label', { class: 'settings__choice' }, input, label) };
    };
    const shown = choice(t('Always visible'), false);
    const hidden = choice(t('Hide automatically'), true);

    function slider(key: DockSize, label: string): Slider {
        const id = uid(key);
        const output = h('output', { for: id });
        const input = h('input', {
            id,
            type: 'range',
            ...DOCK_SIZES[key],
            oninput: () => {
                output.textContent = input.value;
                change({ [key]: Number(input.value) });
            },
        });
        const show = (): void => {
            input.value = String(current[key]);
            output.textContent = input.value;
        };
        show();
        return {
            show,
            el: h('div', { class: 'settings__row' }, h('label', { for: id }, label), input, output),
        };
    }
    const sliders = [slider('icon_size', t('Icon size')), slider('dock_size', t('Dock size'))];

    const magnify = h('input', {
        type: 'checkbox',
        onchange: () => change({ has_magnification: magnify.checked }),
    });
    magnify.checked = current.has_magnification;

    const body = h(
        'div',
        {
            class: 'settings',
            onkeydown: (event) => {
                if (event.key !== 'Enter' || event.ctrlKey || event.metaKey) return;
                event.preventDefault();
                finishDialog(body, true);
            },
        },
        h(
            'fieldset',
            { class: 'settings__group' },
            h('legend', {}, t('Visibility')),
            shown.el,
            hidden.el,
        ),
        sliders.map((s) => s.el),
        h('label', { class: 'settings__choice' }, magnify, t('Magnify icons on hover')),
    );

    function reset(): void {
        change(DOCK_DEFAULTS);
        shown.input.checked = true;
        magnify.checked = false;
        for (const s of sliders) s.show();
    }

    const closed = openDialog({
        title: t('Dock settings'),
        body,
        actions: [
            { label: t('Done'), value: true, primary: true },
            {
                label: t('Restore defaults'),
                value: null,
                // Refusing to "validate" keeps the dialog open.
                validate: (): boolean => {
                    reset();
                    return false;
                },
            },
        ],
    });
    (current.is_auto_hidden ? hidden : shown).input.focus();
    return closed;
}
