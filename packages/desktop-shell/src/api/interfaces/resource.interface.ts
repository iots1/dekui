export interface IResource {
    type: string;
    id: string;
    /** snake_case; a bilingual column pair arrives as one { th, en }. */
    attributes: Record<string, unknown>;
}
