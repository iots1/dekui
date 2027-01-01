import type { ISeriesChange } from '../../domain/interfaces/series-change.interface.ts';
import type { IEventWriteDTO } from './event-write.dto.ts';

/** A change of a series as the server takes it. */
export interface ISeriesChangeDTO extends Omit<ISeriesChange, 'draft'> {
    draft: IEventWriteDTO;
}
