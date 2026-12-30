/** The calendar: what the staff plan, shown with the stays of the hotel. */
import { dayOf, formatDate, localized, todayIso, type AppModule } from '@dekui/desktop-shell';

import { CalendarListService } from './api/calendar-list.service.ts';
import { EventService } from './api/event.service.ts';
import { t } from './calendar.text.ts';
import { findEvents } from './domain/search.usecase.ts';
import { createCalendarPresenter } from './presenter/calendar.presenter.ts';
import { watchReminders } from './presenter/reminders.presenter.ts';

interface CalendarServices {
    calendar: EventService;
    calendarLists: CalendarListService;
}

declare module '@dekui/desktop-shell' {
    interface Services extends CalendarServices {}
}

/** As many as the palette shows of one kind. */
const FOUND = 8;

const calendar: AppModule = {
    id: 'calendar',
    services: (deps): CalendarServices => ({
        calendar: new EventService(deps),
        calendarLists: new CalendarListService(deps),
    }),
    init: (app) => {
        watchReminders(app);
        return Promise.resolve();
    },
    routes: [
        {
            name: 'calendar.main',
            path: 'calendar',
            title: t('Calendar'),
            create: createCalendarPresenter,
        },
        {
            name: 'calendar.day',
            path: 'calendar/day/:day',
            title: t('Calendar'),
            create: createCalendarPresenter,
        },
    ],
    commands: (app) => [
        {
            id: 'calendar.open',
            title: t('Calendar'),
            run: () => app.workspace.open('calendar.main'),
        },
    ],
    launcher: [
        {
            icon: 'calendar',
            mark: 'Ca',
            title: t('Calendar'),
            detail: t('Stays and events'),
            command: 'calendar.open',
        },
    ],
    search: async (keyword, app) => {
        const events = await app.services.calendar.findAll();
        return findEvents(events, keyword, todayIso())
            .slice(0, FOUND)
            .map(({ event, starts_at }) => ({
                title: localized(event.title),
                detail: `${t('Calendar')} · ${formatDate(starts_at)}`,
                run: () => app.workspace.open('calendar.day', { day: dayOf(starts_at) }),
            }));
    },
};

export default calendar;
