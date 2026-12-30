/** A small month to jump by. Arrows move a day or a week, PageUp and PageDown a month. */
import { h } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import {
    addDays,
    formatDateLong,
    formatMonth,
    formatWeekday,
    todayIso,
} from '../utils/date.util.ts';
import { addMonths, monthWeeks } from './calendar.util.ts';

export interface MiniMonth {
    el: HTMLElement;
    /** Marks `day` and turns to its month. */
    show: (day: string) => void;
}

interface MiniMonthOptions {
    label: string;
    onPick: (day: string) => void;
}

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
const MONTH_STEPS: Record<string, number> = { PageUp: -1, PageDown: 1 };

export function createMiniMonth({ label, onPick }: MiniMonthOptions): MiniMonth {
    const title = h('strong', { 'aria-live': 'polite' });
    const body = h('div', { class: 'mini-month__days', role: 'grid', 'aria-label': label });
    let picked = todayIso();
    /** The day Tab comes to; arrows move it without picking. */
    let cursor = picked;

    const turn = (months: number): void => {
        cursor = addMonths(cursor, months);
        render();
    };
    const arrow = (text: string, name: string, months: number): HTMLElement =>
        h(
            'button',
            {
                type: 'button',
                class: 'btn mini-month__turn',
                'aria-label': name,
                onclick: () => turn(months),
            },
            text,
        );
    const el = h(
        'div',
        { class: 'mini-month' },
        h(
            'div',
            { class: 'mini-month__head' },
            title,
            arrow('‹', t('Previous month'), -1),
            arrow('›', t('Next month'), 1),
        ),
        body,
    );

    function render(): void {
        title.textContent = formatMonth(cursor);
        const weeks = monthWeeks(cursor);
        body.replaceChildren(
            h(
                'div',
                { class: 'mini-month__row', role: 'row' },
                (weeks[0] ?? []).map((day) =>
                    h('span', { role: 'columnheader' }, formatWeekday(day, 'narrow')),
                ),
            ),
            ...weeks.map((week) =>
                h(
                    'div',
                    { class: 'mini-month__row', role: 'row' },
                    week.map((day) => {
                        const classes = [
                            'mini-month__day',
                            day.slice(0, 7) === cursor.slice(0, 7)
                                ? ''
                                : 'mini-month__day--outside',
                            day === todayIso() ? 'mini-month__day--today' : '',
                            day === picked ? 'mini-month__day--picked' : '',
                        ];
                        return h(
                            'button',
                            {
                                type: 'button',
                                role: 'gridcell',
                                class: classes.filter(Boolean).join(' '),
                                tabindex: day === cursor ? 0 : -1,
                                'aria-label': formatDateLong(day),
                                'aria-selected': String(day === picked),
                                dataset: { day },
                                onclick: () => {
                                    picked = day;
                                    cursor = day;
                                    render();
                                    onPick(day);
                                },
                            },
                            String(Number(day.slice(8))),
                        );
                    }),
                ),
            ),
        );
    }

    body.addEventListener('keydown', (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        const days = STEPS[event.key];
        const months = MONTH_STEPS[event.key];
        if (days !== undefined) cursor = addDays(cursor, days);
        else if (months !== undefined) cursor = addMonths(cursor, months);
        else return;
        event.preventDefault();
        render();
        body.querySelector<HTMLElement>(`[data-day="${cursor}"]`)?.focus();
    });

    render();
    return {
        el,
        show(day): void {
            picked = day;
            cursor = day;
            render();
        },
    };
}
