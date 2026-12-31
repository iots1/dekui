/** What is coming, day by day, as a list. */
import { h } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import { formatDateLong, formatWeekday, todayIso } from '../utils/date.util.ts';
import { hoursOf, wordsOf } from './calendar-entry.component.ts';
import { inOrder, touches } from './calendar.util.ts';
import type { IAgendaRow } from './interfaces/agenda-row.interface.ts';
import type { ICalendarEntry } from './interfaces/calendar-entry.interface.ts';
import type { IDrawState } from './interfaces/draw-state.interface.ts';
import type { IDrawing } from './interfaces/drawing.interface.ts';

/** A row for each day an entry is on, so one that lasts is found on every day of it. */
export const agendaRows = (days: string[], entries: ICalendarEntry[]): IAgendaRow[] =>
    days.flatMap((day) =>
        inOrder(entries.filter((entry) => touches(entry, day))).map((entry) => ({ day, entry })),
    );

export function drawAgenda(state: IDrawState): IDrawing {
    const shown = state.entries.map((entry) =>
        entry.id === state.preview?.id ? state.preview : entry,
    );
    const rows = agendaRows(state.days, shown);
    let activeId: string | null = null;
    const items = rows.map(({ day, entry }, index) => {
        const id = `${state.id}-row-${index}`;
        const isFirst = rows[index - 1]?.day !== day;
        const isCursor = day === state.day && entry.id === state.pickedId;
        if (isCursor) activeId = id;
        return h(
            'div',
            { class: `calendar__item${isFirst ? ' calendar__item--first' : ''}`, role: 'row' },
            h(
                'div',
                {
                    class: `calendar__when${day === todayIso() ? ' calendar__when--today' : ''}`,
                    'aria-hidden': 'true', // each line says its own day
                },
                isFirst ? `${formatWeekday(day)} ${formatDateLong(day)}` : '',
            ),
            h(
                'div',
                {
                    id,
                    role: 'gridcell',
                    class: `calendar__line${isCursor ? ' calendar__line--cursor' : ''}`,
                    'aria-selected': String(isCursor),
                    'aria-label': `${formatDateLong(day)} ${hoursOf(entry)}, ${wordsOf(entry)}`,
                    onmousedown: (event) => state.onPress(event, entry, 'move'),
                    dataset: { day },
                },
                h('span', { class: `calendar__dot calendar__entry--${entry.color}` }),
                h('span', { class: 'calendar__time' }, hoursOf(entry)),
                ' ', // not seen: it keeps the two words apart for who reads them as text
                h('span', { class: 'calendar__name' }, wordsOf(entry)),
            ),
        );
    });
    return {
        nodes: [
            h(
                'div',
                { class: 'calendar__list', role: 'rowgroup', tabindex: -1 },
                items.length > 0
                    ? items
                    : h(
                          'div',
                          { role: 'row' },
                          h(
                              'p',
                              { class: 'calendar__empty', role: 'gridcell' },
                              t('Nothing to show'),
                          ),
                      ),
            ),
        ],
        activeId,
    };
}
