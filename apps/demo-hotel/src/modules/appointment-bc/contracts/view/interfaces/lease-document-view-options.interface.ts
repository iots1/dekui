import type { IContractFile } from '../../domain/interfaces/contract-file.interface.ts';

export interface ILeaseDocumentViewOptions {
    onPrint: () => void;
    onSign: () => void;
    onEnd: () => void;
    onAddFile: (file: File) => void;
    onOpenFile: (file: IContractFile) => void;
    onRemoveFile: (file: IContractFile) => void;
}
