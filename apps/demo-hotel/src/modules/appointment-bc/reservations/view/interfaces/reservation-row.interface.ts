/** One line of the list, ready to be drawn. */
export interface IReservationRow {
    id: string;
    guest: string;
    room: string;
    arrival_date: string;
    departure_date: string;
    nights: number;
    status: string;
}
