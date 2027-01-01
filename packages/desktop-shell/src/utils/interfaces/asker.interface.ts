/** Asks for a box that is typed in: only the newest question is still wanted. */
export interface IAsker<Question, Answer> {
    /**
     * Gives up the question before this one, then asks. Undefined when the question was given up
     * before it was answered: by a newer one, or by `drop`.
     */
    ask: (question: Question) => Promise<Answer | undefined>;
    /** Gives up the question on its way: nothing is wanted now, or the box is gone. */
    drop: () => void;
}
