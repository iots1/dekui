/** The calendar: what the staff plan, shown with the stays of the hotel. */
import {
    dayOf,
    formatDate,
    joinFacts,
    localized,
    todayIso,
    type IAppModule,
} from '@dekui/desktop-shell';

import { t } from './calendar.text.ts';
import { MAX_SEARCH_RESULTS } from './constants/search.constants.ts';
import { CALENDAR_PERMISSIONS } from './domain/constants/permissions.constants.ts';
import { CALENDAR_ROUTES } from './domain/constants/routes.constants.ts';
import { findEvents } from './domain/usecases/search.usecase.ts';
import { CalendarListRepository } from './infrastructure/repositories/calendar-list.repository.ts';
import { EventRepository } from './infrastructure/repositories/event.repository.ts';
import type { ICalendarServices } from './interfaces/calendar-services.interface.ts';
import { watchReminders } from './presenter/reminders.presenter.ts';

declare module '@dekui/desktop-shell' {
    interface Services extends ICalendarServices {}
}

const calendar: IAppModule = {
    id: 'calendar',
    services: (deps): ICalendarServices => ({
        calendar: new EventRepository(deps),
        calendarLists: new CalendarListRepository(deps),
    }),
    init: (app) => {
        // Reminders read the events: not for somebody the server would refuse.
        if (app.isAllowed(CALENDAR_PERMISSIONS.main)) watchReminders(app);
        return Promise.resolve();
    },
    routes: [
        {
            name: CALENDAR_ROUTES.main,
            path: 'calendar',
            title: t('Calendar'),
            permission: CALENDAR_PERMISSIONS.main,
            create: async (ctx) =>
                (await import('./presenter/calendar.presenter.ts')).createCalendarPresenter(ctx),
        },
        {
            name: CALENDAR_ROUTES.day,
            path: 'calendar/day/:day',
            title: t('Calendar'),
            permission: CALENDAR_PERMISSIONS.main,
            create: async (ctx) =>
                (await import('./presenter/calendar.presenter.ts')).createCalendarPresenter(ctx),
        },
    ],
    commands: (app) => [
        {
            id: 'calendar.open',
            title: t('Calendar'),
            permission: CALENDAR_PERMISSIONS.main,
            run: () => app.workspace.open(CALENDAR_ROUTES.main),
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
    search: async (keyword, app, signal) => {
        if (!app.isAllowed(CALENDAR_PERMISSIONS.main)) return [];
        const events = await app.services.calendar.findMatching(keyword, { signal });
        return findEvents(events, keyword, todayIso())
            .slice(0, MAX_SEARCH_RESULTS)
            .map(({ event, starts_at }) => ({
                title: localized(event.title),
                detail: joinFacts([t('Calendar'), formatDate(starts_at)]),
                permission: CALENDAR_PERMISSIONS.main,
                run: () => app.workspace.open(CALENDAR_ROUTES.day, { day: dayOf(starts_at) }),
            }));
    },
};

export default calendar;
