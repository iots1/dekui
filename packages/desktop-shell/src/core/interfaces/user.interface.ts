export interface IUser {
    id: string;
    fullname: string;
    /** Role codes, such as `FRONT_DESK`: to show. The kit never decides by one. */
    roles?: string[];
    /**
     * `resource:action` strings the user holds outright, as the server resolved them at sign-in.
     * Without this list there is no access control; an empty one opens nothing that names a permission.
     */
    permissions?: string[];
    /** Held under a condition that the server weighs for each request. */
    conditional_permissions?: string[];
}
