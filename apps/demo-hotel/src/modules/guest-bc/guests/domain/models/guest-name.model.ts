import { guardOf, isLocalizedText, isText, type Guard } from '@dekui/desktop-shell';

import type { IGuest } from './guest.model.ts';

/**
 * A guest as another page shows one, and all that every reader of guests is given. The rest is in
 * `IGuest`, which only who may open the Guests page is given.
 */
export interface IGuestName extends Pick<IGuest, 'id' | 'name'> {}

export const isGuestName: Guard<IGuestName> = guardOf<IGuestName>({
    id: isText,
    name: isLocalizedText,
});
