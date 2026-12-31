import type { IContractTerms } from './contract-terms.interface.ts';
import type { IParties } from './parties.interface.ts';

/** What the paper of a draft shows: what is agreed, and between whom. */
export interface IContractPaper extends IContractTerms, IParties {}
