import type { ILocalizedText } from '@dekui/desktop-shell';

/** Who is signed in, with what the server resolved of their roles and policies. */
export interface ISession {
    id: string;
    user_id: string;
    username: string;
    fullname: ILocalizedText;
    /** To show. Nothing is decided by a role. */
    roles: string[];
    /** `resource:action` strings held outright. */
    permissions: string[];
    /** Held under a condition that the server weighs for each request. */
    conditional_permissions: string[];
}
