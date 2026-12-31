import type { IMockWrite } from '../interfaces/mock-write.interface.ts';
import type { MockNeed } from './mock-need.type.ts';

/** What an action needs: the same for every request, or worked out from the one that is asked. */
export type MockRule = MockNeed | ((write: IMockWrite) => MockNeed);
