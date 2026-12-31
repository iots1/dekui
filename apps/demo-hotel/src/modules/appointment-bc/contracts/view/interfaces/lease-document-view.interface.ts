import type { IContractFile } from '../../domain/interfaces/contract-file.interface.ts';
import type { ILeaseData } from '../../interfaces/lease-data.interface.ts';
import type { ILeaseState } from './lease-state.interface.ts';

export interface ILeaseDocumentView {
    el: HTMLElement;
    /** `message` says where the contract stands; the buttons follow what may be done. */
    show: (data: ILeaseData, state: ILeaseState) => void;
    showFiles: (files: IContractFile[]) => void;
    /** Asks for a scan. Only from a key press or a click. */
    pickFile: () => void;
    setUploading: (isUploading: boolean) => void;
    /** Opens a file in a new tab. False when the browser would not, or the link is not safe. */
    openLink: (url: string) => boolean;
    focus: () => void;
    /** Prints the paper alone, without the desktop around it. */
    print: () => void;
}
