/** /events */
import { addMinutes, atOf, type ApiClient, type IServiceDeps } from '@dekui/desktop-shell';

import type { Outcome } from '../../../../shared/domain/types/outcome.type.ts';
import { isCalendarEvent } from '../domain/event.model.ts';
import type { ICalendarEvent } from '../domain/interfaces/calendar-event.interface.ts';
import type { IChanges } from '../domain/interfaces/changes.interface.ts';
import type { IEventDraft } from '../domain/interfaces/event-draft.interface.ts';
import { longestOf, missingSeriesIds, onceEach } from '../domain/range.usecase.ts';
import type { PartlyApplied } from '../domain/types/partly-applied.type.ts';
import { EVENTS_PATH } from './constants/events-path.constants.ts';
import { SEARCHED_COLUMNS } from './constants/searched-columns.constants.ts';

const pathOf = (id: string): string => `${EVENTS_PATH}/${encodeURIComponent(id)}`;

export class EventService {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    #findWhere(...filter: string[]): Promise<ICalendarEvent[]> {
        return this.#api.findAll(EVENTS_PATH, isCalendarEvent, { filter });
    }

    findAll(): Promise<ICalendarEvent[]> {
        return this.#api.findAll(EVENTS_PATH, isCalendarEvent);
    }

    /** The rows that the occurrences of the days `[from, to)` are worked out from. */
    async findBetween(from: string, to: string): Promise<ICalendarEvent[]> {
        const begin = atOf(from);
        const end = atOf(to);
        const [standing, ruled] = await Promise.all([
            // Events that happen once, and stand-ins of a series, that are on these days.
            this.#findWhere(
                'recurrence_rule||$isnull||',
                `starts_at||$lt||${end}`,
                `ends_at||$gt||${begin}`,
            ),
            // Where a series ends is inside its rule, which the server cannot read, nor whether
            // the rule can be read at all: every one that has begun is asked for.
            this.#findWhere('recurrence_rule||$notnull||', `starts_at||$lt||${end}`),
        ]);
        // A stand-in that was moved away still takes its occurrence of these days out.
        const takenAway =
            ruled.length === 0
                ? []
                : await this.#findWhere(
                      'recurring_event_id||$notnull||',
                      `original_starts_at||$lt||${end}`,
                      `original_starts_at||$gt||${addMinutes(begin, -longestOf(ruled))}`,
                  );
        const rows = onceEach([...standing, ...ruled, ...takenAway]);
        const missing = missingSeriesIds(rows).map((id) => encodeURIComponent(id));
        // A series that begins later, one of whose occurrences was moved to these days.
        const series =
            missing.length === 0 ? [] : await this.#findWhere(`id||$in||${missing.join(',')}`);
        return [...rows, ...series];
    }

    /**
     * Every stand-in of a series, on whichever day: what changing or deleting many of its
     * occurrences rewrites.
     */
    findChangesOf(seriesId: string): Promise<ICalendarEvent[]> {
        return this.#findWhere(`recurring_event_id||$eq||${encodeURIComponent(seriesId)}`);
    }

    /**
     * What can still start on `day` or later, for what is due: the series, the events from that day
     * on, and the changes to a series that stand on it or take an occurrence away from it.
     */
    findUpcoming(day: string): Promise<ICalendarEvent[]> {
        return this.#api.findAll(EVENTS_PATH, isCalendarEvent, {
            or: [
                'recurrence_rule||$notnull||',
                `starts_at||$gte||${day}`,
                `original_starts_at||$gte||${day}`,
            ],
        });
    }

    /** Single events and series that may hold the keyword: `findEvents` decides which do. */
    findMatching(keyword: string): Promise<ICalendarEvent[]> {
        // `findEvents` reads the fields as one line of words, so whatever matches has the first
        // word of the keyword inside one field.
        const [word = ''] = keyword.trim().split(' ');
        return this.#api.findAll(EVENTS_PATH, isCalendarEvent, {
            filter: ['recurring_event_id||$isnull||'],
            or: SEARCHED_COLUMNS.map((column) => `${column}||$cont||${word}`),
        });
    }

    create(draft: IEventDraft): Promise<ICalendarEvent> {
        return this.#api.create(EVENTS_PATH, isCalendarEvent, draft);
    }

    /**
     * One after another. What is new comes first, so that a failure part of the way leaves an
     * event twice rather than not at all. It throws when nothing was written.
     */
    async apply({ create, update, remove }: IChanges): Promise<Outcome<null, PartlyApplied>> {
        const writes: (() => Promise<unknown>)[] = [
            ...create.map((draft) => () => this.create(draft)),
            ...update.map(
                ({ id, draft }) =>
                    () =>
                        this.#api.update(pathOf(id), isCalendarEvent, draft),
            ),
            ...remove.map((id) => () => this.#api.remove(pathOf(id))),
        ];
        // A server does both in one transaction.
        for (const [index, write] of writes.entries()) {
            try {
                await write();
            } catch (error) {
                if (index === 0) throw error;
                return { error: { code: 'PARTLY_APPLIED', cause: error } };
            }
        }
        return { result: null };
    }
}
