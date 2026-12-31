export type RescheduleRefusal =
    | {
          code:
              | 'STAY_CLOSED'
              | 'ROOM_AND_ARRIVAL_FIXED'
              | 'DEPARTURE_PASSED'
              | 'ARRIVAL_PASSED'
              | 'NO_NIGHT'
              | 'ROOM_TAKEN';
      }
    | { code: 'ROOM_CLOSED'; room: string };
