import type { IGuestName } from './guest-name.interface.ts';

export interface IGuest extends IGuestName {
    phone: string;
    email: string | null;
    /** Where they live, as a rental contract states it. */
    address: string | null;
}
