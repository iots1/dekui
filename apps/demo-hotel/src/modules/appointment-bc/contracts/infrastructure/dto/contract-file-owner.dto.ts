import type { IContractFile } from '../../domain/models/contract-file.model.ts';

/** What a file belongs to. The rest of its record comes from the file itself. */
export interface IContractFileOwnerDto extends Pick<IContractFile, 'contract_id'> {}
