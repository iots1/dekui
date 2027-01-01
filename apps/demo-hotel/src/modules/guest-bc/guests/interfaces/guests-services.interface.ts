import type { GuestRepository } from '../infrastructure/repositories/guest.repository.ts';

export interface IGuestsServices {
    guests: GuestRepository;
}
