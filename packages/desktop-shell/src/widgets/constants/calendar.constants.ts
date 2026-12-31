import { DAY_MINUTES, HOUR_MINUTES, SLOT_MINUTES } from '../../utils/constants/time.constants.ts';

/** How far the list looks ahead. */
export const AGENDA_DAYS = 30;
/** Where the cursor starts on the hours, and where they are scrolled to. */
export const MORNING_MINUTES: number = 9 * HOUR_MINUTES;
export const FIRST_SHOWN_MINUTES: number = 7 * HOUR_MINUTES;
/** How many entries the status line names. */
export const NAMED_ENTRIES = 3;
/** How long a new entry is when only one slot is picked. */
export const NEW_ENTRY_MINUTES: number = HOUR_MINUTES;
/** Entries shown in a day before "+n more". */
export const MONTH_LANES = 3;
/** The hours a block needs for all of its words: a title, its hours and its place. */
export const WORDS_MINUTES: number = HOUR_MINUTES;
export const DAY_SLOTS: number = DAY_MINUTES / SLOT_MINUTES;
