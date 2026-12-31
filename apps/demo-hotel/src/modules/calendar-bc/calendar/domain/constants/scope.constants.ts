import type { Scope } from '../types/scope.type.ts';

/** Every scope of a change, to know one in a request. */
export const SCOPES: Readonly<Record<Scope, true>> = { this: true, following: true, all: true };
