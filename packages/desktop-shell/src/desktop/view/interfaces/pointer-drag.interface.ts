export interface IPointerDrag {
    /** What was pressed. It stays in its place, faded, while its picture moves. */
    source: HTMLElement;
    /** The picture that follows the pointer, made when the press turns into a drag. */
    picture: () => HTMLElement;
    /** Every move, with where the middle of the picture now is. */
    over: (x: number, y: number) => void;
    /** Let go there: where the thing is now, or null when it is gone. */
    drop: (x: number, y: number) => HTMLElement | null;
    /** The drag is over, however it ended. */
    end: () => void;
}
