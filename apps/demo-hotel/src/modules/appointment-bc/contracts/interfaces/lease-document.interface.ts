export interface ILeaseDocument {
    title: string;
    head: string[];
    preamble: string[];
    clauses: { title: string; paragraphs: string[] }[];
    closing: string;
    signers: { role: string; name: string }[];
    attachment: {
        title: string;
        room: string;
        columns: string[];
        items: [name: string, quantity: number][];
        note: string;
    };
}
