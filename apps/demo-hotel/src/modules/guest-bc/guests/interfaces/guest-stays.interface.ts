import type { IPageLink } from '../../../../shared/domain/interfaces/page-link.interface.ts';

/** What the guests need from the stays. This module does not know who gives it. */
export interface IGuestStays {
    hasAny: (guestId: string) => Promise<boolean>;
    linkTo: (guestId: string) => IPageLink;
}
