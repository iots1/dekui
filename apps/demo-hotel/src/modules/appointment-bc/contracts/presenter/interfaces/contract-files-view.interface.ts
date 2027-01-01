import type { IContractFile } from '../../domain/models/contract-file.model.ts';

export interface IContractFilesView {
    showFiles: (files: IContractFile[]) => void;
    setUploading: (isUploading: boolean) => void;
    /** False when the browser would not open it. */
    openLink: (url: string) => boolean;
}
