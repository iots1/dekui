import type { Guard } from '../../utils/types/guard.type.ts';
import type { MockSession } from '../types/mock-session.type.ts';

/** What the handler of an action is told of the request. */
export interface IMockActionRequest {
    /** The row the action was asked of. */
    id: string;
    /** The body, checked: the request is refused when it is not what `isBody` promises. */
    bodyAs: <Body>(isBody: Guard<Body>) => Body;
    /** Who is asking: undefined while nobody is signed in, or without access control. */
    session: MockSession | undefined;
}
