/** Says so when an event with a reminder is coming, whichever page is open. */
import { dayOf, localized, messageOf, timeOf, todayIso, type IApp } from '@dekui/desktop-shell';

import { t } from '../calendar.text.ts';
import { dueReminders } from '../domain/usecases/reminder.usecase.ts';
import { FIRST_REMINDER_CHECK_MS, REMINDER_CHECK_MS } from './constants/reminders.constants.ts';

const pad = (timePart: number): string => String(timePart).padStart(2, '0');

const nowAt = (now: Date = new Date()): string =>
    `${todayIso(now)}T${pad(now.getHours())}:${pad(now.getMinutes())}`;

export function watchReminders(app: IApp): void {
    const sent = new Set<string>();
    let hasFailed = false;

    async function check(): Promise<void> {
        try {
            const now = nowAt();
            const events = await app.services.calendar.findUpcoming(dayOf(now));
            for (const { key, title, starts_at } of dueReminders(events, now)) {
                if (sent.has(key)) continue;
                sent.add(key);
                const words = { title: localized(title), time: timeOf(starts_at) };
                app.toast(t('{title} starts at {time}', words));
            }
            hasFailed = false;
        } catch (error) {
            // Said once, not every half minute.
            if (!hasFailed) app.toast(messageOf(error), 'error');
            hasFailed = true;
        }
    }

    setTimeout(() => void check(), FIRST_REMINDER_CHECK_MS);
    setInterval(() => void check(), REMINDER_CHECK_MS);
}
