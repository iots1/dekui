import type { IMockRow } from '../interfaces/mock-row.interface.ts';
import type { MockRowsOf } from './mock-rows-of.type.ts';

/** Whether a permission held under a condition counts for this row. */
export type MockCondition = (row: IMockRow, rowsOf: MockRowsOf) => Promise<boolean>;
