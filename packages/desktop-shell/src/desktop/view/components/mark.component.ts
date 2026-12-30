import { h } from '../../../core/dom.util.ts';
import { glyph } from '../../../widgets/glyph.component.ts';

interface Marked {
    icon?: string;
    /** Shown when there is no icon. */
    mark?: string;
    color?: string;
}

/** The rounded square with an icon (or else a short label) for a program or a record. */
export const mark = ({ icon, mark: label, color = '' }: Marked): HTMLElement =>
    h(
        'span',
        {
            class: `tile__mark ${color === '' ? '' : `tile__mark--${color}`}`,
            'aria-hidden': 'true',
        },
        icon !== undefined ? glyph(icon) : label,
    );
