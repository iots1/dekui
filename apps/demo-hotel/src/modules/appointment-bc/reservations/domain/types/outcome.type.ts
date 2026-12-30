export type Outcome<Result> =
    { result: Result; error?: undefined } | { result?: undefined; error: string };
