/**
 * The mock: what stands in for a server while an application has none. It is an entry of its own,
 * `@dekui/desktop-shell/mock`, so that an application with a real server loads none of it.
 */
export { createIdbFiles, createMemoryFiles } from './mock-files.store.ts';
export type { IMockFiles } from './interfaces/mock-files.interface.ts';
export { createMockFetch, seedFrom } from './mock-server.service.ts';
export type { IMockResource } from './interfaces/mock-resource.interface.ts';
export type { IMockAction } from './interfaces/mock-action.interface.ts';
export type { IMockActionRequest } from './interfaces/mock-action-request.interface.ts';
export type { IMockRefusal } from './interfaces/mock-refusal.interface.ts';
export type { IMockTables } from './interfaces/mock-tables.interface.ts';
export type { IMockRow } from './interfaces/mock-row.interface.ts';
export type { IMockPermissions } from './interfaces/mock-permissions.interface.ts';
export type { IMockWithheld } from './interfaces/mock-withheld.interface.ts';
export type { IMockWrite } from './interfaces/mock-write.interface.ts';
export type { MockCondition } from './types/mock-condition.type.ts';
export type { MockNeed } from './types/mock-need.type.ts';
export type { MockRowsOf } from './types/mock-rows-of.type.ts';
export type { MockRule } from './types/mock-rule.type.ts';
export type { MockSession } from './types/mock-session.type.ts';
export type { MockStorage } from './types/mock-storage.type.ts';
export { MOCK_ANYONE } from './constants/access.constants.ts';
export { uuidv7 } from './uuid.util.ts';
