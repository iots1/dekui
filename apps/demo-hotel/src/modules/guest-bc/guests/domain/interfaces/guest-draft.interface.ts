/** What is sent to the server: flat columns, one per language. */
export interface IGuestDraft {
    name_th: string;
    name_en: string | null;
    phone: string;
    email: string | null;
    address: string | null;
}
