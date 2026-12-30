import { createSegmented, createTimeline, formatCombo, h } from '@dekui/desktop-shell';

import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import type { PageView } from '../../../calendar-bc/calendar/domain/types/page-view.type.ts';
import { t } from '../reservations.text.ts';
import type { ICalendarViewOptions } from './interfaces/calendar-view-options.interface.ts';
import type { ICalendarView } from './interfaces/calendar-view.interface.ts';

export function createCalendarView({
    onOpen,
    onChange,
    onBook,
    onToday,
    views,
    onView,
}: ICalendarViewOptions): ICalendarView {
    const timeline = createTimeline({
        label: t('Room calendar'),
        lengthOf: (nights) =>
            nights === 1 ? t('1 night') : t('{count} nights', { count: nights }),
        onOpen,
        onChange,
    });
    const button = (text: string, keys: string, run: () => void, look: string = ''): HTMLElement =>
        h(
            'button',
            { type: 'button', class: `btn ${look}`, onclick: run },
            text,
            h('kbd', {}, keys),
        );
    const switcher = createSegmented<PageView>({
        label: t('View'),
        segments: views,
        value: 'rooms',
        onPick: onView,
    });
    const back = (): void => {
        timeline.turn(-1);
        timeline.focus();
    };
    const forward = (): void => {
        timeline.turn(1);
        timeline.focus();
    };

    return {
        el: h(
            'div',
            { class: 'list-page', 'data-page': 'calendar' },
            h('h1', { class: 'sr-only' }, t('Room calendar')),
            h(
                'div',
                { class: 'toolbar' },
                button(t('Today'), 'T', onToday),
                button(t('Week before'), formatCombo('PageUp'), back),
                button(t('Week after'), formatCombo('PageDown'), forward),
                button(t('New reservation'), KEYS.add, onBook, 'btn--primary'),
                switcher.el,
            ),
            timeline.el,
        ),
        timeline,
    };
}
