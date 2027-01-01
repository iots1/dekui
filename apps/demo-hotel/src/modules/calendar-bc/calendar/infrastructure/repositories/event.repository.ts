/** /events */
import {
    addMinutes,
    atOf,
    type ApiClient,
    type IReadOptions,
    type IServiceDeps,
} from '@dekui/desktop-shell';

import { EVENT_ACTIONS } from '../../domain/constants/actions.constants.ts';
import type { IEventDraft } from '../../domain/interfaces/event-draft.interface.ts';
import type { ISeriesChange } from '../../domain/interfaces/series-change.interface.ts';
import type { ISeriesRemoval } from '../../domain/interfaces/series-removal.interface.ts';
import { isCalendarEvent, type ICalendarEvent } from '../../domain/models/calendar-event.model.ts';
import { longestOf, missingSeriesIds, onceEach } from '../../domain/usecases/range.usecase.ts';
import { EVENTS_PATH } from '../constants/events-path.constants.ts';
import { SEARCHED_COLUMNS } from '../constants/searched-columns.constants.ts';
import { toEventWriteDTO, toSeriesChangeDTO } from '../event.mapper.ts';

const pathOf = (id: string): string => `${EVENTS_PATH}/${encodeURIComponent(id)}`;

export class EventRepository {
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
    findMatching(keyword: string, options: IReadOptions = {}): Promise<ICalendarEvent[]> {
        // `findEvents` reads the fields as one line of words, so whatever matches has the first
        // word of the keyword inside one field.
        const [word = ''] = keyword.trim().split(' ');
        const query = {
            filter: ['recurring_event_id||$isnull||'],
            or: SEARCHED_COLUMNS.map((column) => `${column}||$cont||${word}`),
        };
        return this.#api.findAll(EVENTS_PATH, isCalendarEvent, query, options);
    }

    create(draft: IEventDraft): Promise<ICalendarEvent> {
        return this.#api.create(EVENTS_PATH, isCalendarEvent, toEventWriteDTO(draft));
    }

    /**
     * Changes an occurrence, those after it or the whole series: one request, asked of the series.
     * The server works out the rows from what it holds.
     */
    changeOccurrence(seriesId: string, change: ISeriesChange): Promise<ICalendarEvent> {
        const path = `${pathOf(seriesId)}/${EVENT_ACTIONS.change}`;
        return this.#api.act(path, isCalendarEvent, toSeriesChangeDTO(change));
    }

    /** Deletes an occurrence, those after it or the whole series: one request. */
    removeOccurrence(seriesId: string, removal: ISeriesRemoval): Promise<ICalendarEvent> {
        const path = `${pathOf(seriesId)}/${EVENT_ACTIONS.remove}`;
        return this.#api.act(path, isCalendarEvent, removal);
    }
}
