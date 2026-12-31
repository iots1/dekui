/** What the server calls the right to each thing the desk does, told by who does it. */
export interface IRoomDeskPermissions {
    checkIn: string;
    checkOut: string;
    /** To open the page that `linkToStays` leads to. */
    staysPage: string;
}
