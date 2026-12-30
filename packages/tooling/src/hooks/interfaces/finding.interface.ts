export interface IFinding {
    rule: string | null;
    line: number;
    column: number;
    message: string;
}
