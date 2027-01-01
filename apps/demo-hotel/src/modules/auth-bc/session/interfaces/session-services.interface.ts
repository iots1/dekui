import type { SessionRepository } from '../infrastructure/repositories/session.repository.ts';

export interface ISessionServices {
    sessions: SessionRepository;
}
