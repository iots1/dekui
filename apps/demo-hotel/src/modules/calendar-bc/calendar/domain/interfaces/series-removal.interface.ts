import type { Scope } from '../types/scope.type.ts';
import type { IShownOccurrence } from './shown-occurrence.interface.ts';

/** Which occurrences are deleted. */
export interface ISeriesRemoval {
    scope: Scope;
    shown: IShownOccurrence;
}
