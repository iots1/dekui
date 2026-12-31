import { createSegmented, createTimeline, formatCombo, h } from '@dekui/desktop-shell';

import type { PageView } from '../../../../shared/domain/types/page-view.type.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { t } from '../reservations.text.ts';
import type { IRoomCalendarViewOptions } from './interfaces/room-calendar-view-options.interface.ts';
import type { IRoomCalendarView } from './interfaces/room-calendar-view.interface.ts';

export function createRoomCalendarView({
    canBook,
    onOpen,
    onChange,
    onRange,
    onBook,
    onToday,
    views,
    onView,
}: IRoomCalendarViewOptions): IRoomCalendarView {
    const timeline = createTimeline({
        label: t('Room calendar'),
        lengthOf: (nights) =>
            nights === 1 ? t('1 night') : t('{count} nights', { count: nights }),
        onOpen,
        onChange,
        onRange,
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
                canBook ? button(t('New reservation'), KEYS.add, onBook, 'btn--primary') : null,
                switcher.el,
            ),
            timeline.el,
        ),
        timeline,
    };
}
