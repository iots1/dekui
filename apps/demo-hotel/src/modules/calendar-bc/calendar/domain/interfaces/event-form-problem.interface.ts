import type { EventFormCode } from '../types/event-form-code.type.ts';
import type { IEventForm } from './event-form.interface.ts';

export interface IEventFormProblem {
    field: keyof IEventForm;
    code: EventFormCode;
}
