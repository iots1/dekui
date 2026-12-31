import type { IPageLink } from '../../../../shared/domain/interfaces/page-link.interface.ts';

/** What the guests need from the stays. This module does not know who gives it. */
export interface IGuestStays {
    /** Who may open the page that `linkTo` leads to. */
    pagePermission: string;
    hasAny: (guestId: string) => Promise<boolean>;
    linkTo: (guestId: string) => IPageLink;
}
