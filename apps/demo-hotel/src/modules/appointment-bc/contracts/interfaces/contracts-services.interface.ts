import type { ContractFileService } from '../api/contract-file.service.ts';
import type { ContractService } from '../api/contract.service.ts';

export interface IContractsServices {
    contracts: ContractService;
    contractFiles: ContractFileService;
}
