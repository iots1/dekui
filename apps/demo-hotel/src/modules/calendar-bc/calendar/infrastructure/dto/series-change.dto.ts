import type { ISeriesChange } from '../../domain/interfaces/series-change.interface.ts';
import type { IEventWriteDto } from './event-write.dto.ts';

/** A change of a series as the server takes it. */
export interface ISeriesChangeDto extends Omit<ISeriesChange, 'draft'> {
    draft: IEventWriteDto;
}
