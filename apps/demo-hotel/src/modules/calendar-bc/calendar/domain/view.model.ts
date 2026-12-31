import type { CalendarViewName } from '@dekui/desktop-shell';

import { VIEWS } from '../../../../shared/domain/constants/views.constants.ts';

export const isCalendarView = (value: string | undefined): value is CalendarViewName =>
    VIEWS.some((view) => view.value === value && view.value !== 'rooms');
