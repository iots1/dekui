/** A bilingual field as the API sends it: always both keys, null for a side never written. */
export interface ILocalizedText {
    th: string | null;
    en: string | null;
}
