import type { Outcome } from '../../../../../shared/domain/types/outcome.type.ts';
import type { IChanges } from '../../domain/interfaces/changes.interface.ts';
import type { PartlyApplied } from '../../domain/types/partly-applied.type.ts';

export interface IEventWriter {
    apply: (changes: IChanges) => Promise<Outcome<null, PartlyApplied>>;
}
