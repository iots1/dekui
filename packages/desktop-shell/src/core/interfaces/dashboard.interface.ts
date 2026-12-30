import type { IDashboardList } from './dashboard-list.interface.ts';
import type { IStat } from './stat.interface.ts';

export interface IDashboard {
    stats?: IStat[];
    lists?: IDashboardList[];
}
