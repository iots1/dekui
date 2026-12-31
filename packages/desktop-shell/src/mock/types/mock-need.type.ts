/** The permissions that let a request through: holding one of them is enough, none means nobody. */
export type MockNeed = string | readonly string[];
