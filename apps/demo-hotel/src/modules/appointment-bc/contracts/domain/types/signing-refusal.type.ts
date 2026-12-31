import type { TermsCode } from './terms-code.type.ts';

export type SigningRefusal =
    | {
          code:
              TermsCode | 'ALREADY_SIGNED' | 'PAPER_CHANGED' | 'NO_TENANT_ADDRESS' | 'START_PASSED';
      }
    | { code: 'ROOM_CLOSED' | 'ROOM_TAKEN'; room: string };
