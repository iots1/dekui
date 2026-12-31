import type { ILocalizedText } from '@dekui/desktop-shell';

/**
 * A guest as another page shows one, and all that every reader of guests is given. The rest is in
 * `IGuest`, which only who may open the Guests page is given.
 */
export interface IGuestName {
    id: string;
    name: ILocalizedText;
}
