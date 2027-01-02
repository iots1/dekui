/** -> the answer, or undefined while an earlier read is still on its way. */
export type SingleRead = <Answer>(read: () => Promise<Answer>) => Promise<Answer | undefined>;
