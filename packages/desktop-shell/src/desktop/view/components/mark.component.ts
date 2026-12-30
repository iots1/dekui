import { h } from '../../../core/dom.util.ts';
import { glyph } from '../../../widgets/glyph.component.ts';
import type { IMarked } from '../interfaces/marked.interface.ts';

/** The rounded square with an icon (or else a short label) for a program or a record. */
export const mark = ({ icon, mark: label, color = '' }: IMarked): HTMLElement =>
    h(
        'span',
        {
            class: `tile__mark ${color === '' ? '' : `tile__mark--${color}`}`,
            'aria-hidden': 'true',
        },
        icon !== undefined ? glyph(icon) : label,
    );
