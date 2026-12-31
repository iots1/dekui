import type { TermsCode } from './terms-code.type.ts';

export type SigningRefusal =
    | { code: TermsCode | 'ALREADY_SIGNED' | 'NO_TENANT_ADDRESS' | 'START_PASSED' }
    | { code: 'ROOM_CLOSED' | 'ROOM_TAKEN'; room: string };
