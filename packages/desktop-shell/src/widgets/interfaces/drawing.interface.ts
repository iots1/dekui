export interface IDrawing {
    nodes: HTMLElement[];
    /** The id of the element the cursor is on. */
    activeId: string | null;
}
