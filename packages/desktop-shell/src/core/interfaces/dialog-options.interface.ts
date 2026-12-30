import type { IDialogAction } from './dialog-action.interface.ts';

export interface IDialogOptions<Value = unknown> {
    title: string;
    /** Text becomes a paragraph, so a page can confirm something without building DOM. */
    body?: string | Node;
    actions?: IDialogAction<Value | null>[];
    className?: string;
    /** May refuse a dismissal, to protect typed input. */
    beforeDismiss?: () => boolean | Promise<boolean>;
}
