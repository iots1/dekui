/** A file kept with a contract: the scan of the signed paper. */
import { guardOf, isNumber, isText, type Guard } from '@dekui/desktop-shell';

export interface IContractFile {
    id: string;
    contract_id: string;
    file_name: string;
    content_type: string;
    size: number;
}

export const isContractFile: Guard<IContractFile> = guardOf<IContractFile>({
    id: isText,
    contract_id: isText,
    file_name: isText,
    content_type: isText,
    size: isNumber,
});
