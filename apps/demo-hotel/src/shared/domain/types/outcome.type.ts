/** A rule's answer: what comes of it, or why it refuses. The screen chooses the words. */
export type Outcome<Result, Refusal extends { code: string }> =
    { result: Result; error?: undefined } | { result?: undefined; error: Refusal };
