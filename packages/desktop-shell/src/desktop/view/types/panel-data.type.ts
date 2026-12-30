import type { IFoundRecord } from '../interfaces/found-record.interface.ts';
import type { IPanelStat } from '../interfaces/panel-stat.interface.ts';

/** Shows either numbers or records; `empty` is the text for no records. */
export type PanelData = { id: string; title: string } & (
    { stats: IPanelStat[] } | { stats?: undefined; items: IFoundRecord[]; empty: string }
);
