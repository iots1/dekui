import type { IPagination } from './pagination.interface.ts';

export interface IMeta {
    timestamp: string;
    pagination?: IPagination;
    warnings?: { code: string; detail: string }[];
}
