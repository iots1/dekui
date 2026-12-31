import { t } from '../../shared.text.ts';
import type { PageView } from '../types/page-view.type.ts';

/** The views of the calendar. The rooms are a page of another context, which shows the same row. */
export const VIEWS: readonly { value: PageView; title: string; keys: string }[] = [
    { value: 'day', title: t('Day'), keys: 'D' },
    { value: 'week', title: t('Week'), keys: 'W' },
    { value: 'month', title: t('Month'), keys: 'M' },
    { value: 'agenda', title: t('Schedule'), keys: 'A' },
    { value: 'rooms', title: t('Rooms'), keys: 'R' },
];
