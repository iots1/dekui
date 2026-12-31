# Hotel schema

The data design of a hotel / serviced apartment that sells both **daily** and **monthly** stays,
split by business language into seven bounded contexts. It is the target the demo grows towards;
**no API is built from it yet** (the UI components come first). The demo still runs on small
tables of its own, in `apps/demo-hotel/src/modules/<context>-bc/mock/`.

## Contexts

| Context | Owns | Schema |
|---|---|---|
| `appointment-bc` (core) | reservations, room allocation, inventory, contracts | [appointment.sql](schema/appointment.sql) |
| `finance-bc` | invoices, payments, deposits, refunds | [finance.sql](schema/finance.sql) |
| `property-bc` | buildings, floors, room types, rooms, base rates | [property.sql](schema/property.sql) |
| `guest-bc` | guests, identification (KYC), TM.30, stay history, points | [guest.sql](schema/guest.sql) |
| `housekeeping-bc` | cleaning queue and schedules, inspection, damage, maintenance | [housekeeping.sql](schema/housekeeping.sql) |
| `utility-bc` | water and electricity meters of monthly stays | [utility.sql](schema/utility.sql) |
| `calendar-bc` | calendars, events and their series, attendees, reminders | [calendar.sql](schema/calendar.sql) |

Each context has its own database. A reference into another context is a bare `uuid` (marked with
a comment), with no foreign key; what a screen must show is copied at the time (guest name, room
number, price).

## Conventions

- PostgreSQL 18; `id uuid DEFAULT uuidv7()`; every table has the BaseEntity columns and is soft
  deleted.
- `snake_case`, plural tables, `pk_` `fk_` `uq_` `idx_` `chk_` `excl_` prefixes.
- Moments are `timestamptz` only, never `date`. A business day is midnight in `Asia/Bangkok`.
- Money is `numeric(18,4)`. Status is `varchar` with a `CHECK`.
- Two languages are two columns, `_th` and `_en`; the API joins them into `{ th, en }`.

## appointment-bc

```mermaid
erDiagram
    reservations ||--o{ reservation_guests : "who sleeps there"
    reservations ||--o{ room_allocations : "which room, when"
    reservations ||--o| contract_terms : "monthly only"
    reservations ||--o{ contract_renewals : extends
    reservations ||--o{ reservation_status_histories : logs
    cancellation_policies ||--o{ reservations : "copied into"
```

`PENDING_PAYMENT → CONFIRMED → CHECKED_IN → CHECKED_OUT`, or `CANCELLED` / `NO_SHOW`. A pending
booking must say when its hold ends (30 minutes).

Two guards against selling a room twice, both in the database:

1. `room_allocations` has an exclusion constraint on (room, period). It works once a room number
   is chosen.
2. `room_type_inventories` counts each night, with `CHECK (blocked + reserved <= total)`. It covers
   a booking by room type, which has no room to exclude on.

The period is `[starts_at, ends_at)`: the next guest may arrive the instant the last one leaves.

## finance-bc

```mermaid
erDiagram
    invoices ||--|{ invoice_items : has
    invoices ||--o{ payment_allocations : "settled by"
    payments ||--o{ payment_allocations : pays
    deposit_ledgers ||--o{ deposit_transactions : history
    deposit_ledgers ||--o{ refunds : returns
    payments ||--o{ refunds : returns
```

A deposit is money owed back, so it lives in its own ledger and never counts as revenue; only
damage and money owed are taken from it. The database refuses to deduct and refund more than was held, to bill one month twice, to charge one
meter reading or damage twice, and to take one payment request twice (`idempotency_key`).

## calendar-bc

What the staff put on the calendar themselves: a meeting, a visit of the fire inspector, the pool
being cleaned every Monday.

```mermaid
erDiagram
    calendars ||--o{ events : holds
    calendars ||--o{ calendar_preferences : "shown to"
    events ||--o{ events : "occurrence of"
    events ||--o{ event_attendees : invites
    events ||--o{ event_reminders : "reminds with"
    event_reminders ||--o{ reminder_deliveries : sent
```

- A series is **one row** with an RFC 5545 `recurrence_rule`; its occurrences are worked out when
  read. An occurrence changed or cancelled on its own is a second row that names the series and the
  start it takes the place of (`recurring_event_id`, `original_starts_at`).
- "This and following" ends the old series the moment before and starts a new one.
- A whole day is midnight to midnight, `[starts_at, ends_at)`, as everywhere else.
- **Stays are not copied here.** The screen reads them from `appointment-bc` and draws them beside
  the events, read only. The calendar with the code `STAYS` holds no events: it gives them a colour,
  and each user a box to hide them.
- An event never blocks a room: closing a room stays with `housekeeping-bc` and its `RoomBlocked`.

## Events

Each context writes `outbox_events` in the same transaction as its change, and records what it has
handled in `processed_events`, so a second delivery does nothing.

| Event | From | To | Effect |
|---|---|---|---|
| `ReservationCreated` | appointment | finance | issue the `INITIAL` invoice |
| `InvoicePaid` | finance | appointment | `PENDING_PAYMENT` → `CONFIRMED` |
| `ReservationCancelled` | appointment | finance | penalty and refund; void the unpaid invoice |
| `LatePaymentRejected` | appointment | finance | mark the payment `PAYMENT_LATE_REFUND_REQUIRED`, raise a full refund |
| `GuestCheckedIn` | appointment | utility, guest | initial reading; stay history, TM.30 |
| `GuestCheckedOut` | appointment | housekeeping, utility, finance, guest | clean and inspect; final reading; open the settlement |
| `RoomInspected` | housekeeping | finance | damage to deduct |
| `FinalReadingRecorded` | utility | finance | last bill to deduct |
| `UtilityCycleRead` | utility | finance | lines of the monthly invoice |
| `RoomCleaned`, `RoomBlocked` | housekeeping | property, appointment | room status; nights blocked |
| `DepositRefunded` | finance | appointment | the stay is closed financially |

```mermaid
sequenceDiagram
    participant A as appointment
    participant H as housekeeping
    participant U as utility
    participant F as finance
    A->>H: GuestCheckedOut
    A->>U: GuestCheckedOut
    A->>F: GuestCheckedOut (opens deposit_settlements)
    H->>F: RoomInspected
    U->>F: FinalReadingRecorded
    Note over F: both are in, in either order
    F->>F: deduct from the deposit
    F->>F: refund the rest
```

## Where the schema adds to the first spec

| Added | Why |
|---|---|
| `room_type_inventories` | a booking without a room number cannot be guarded by an exclusion constraint |
| `tstzrange`, not `daterange` | the convention allows no `date` columns |
| `reservation_guests` | TM.30 is per foreign guest, not per booking |
| `deposit_settlements` | finance must wait for two contexts that answer in any order |
| `processed_events` | an outbox delivers at least once |
| `payment_allocations` | one transfer can settle several invoices, or part of one |
| `RoomInspected` and the other events after `GuestCheckedOut` | the flow needs a way back to finance |

## Decisions

### A payment after the hold has ended

A hold ends after 30 minutes: the reservation is `CANCELLED` with `is_hold_expired`, and the room is
free again. If money then arrives:

- the room can still be taken: confirm the reservation (the only way out of `CANCELLED`);
- it cannot: the payment becomes `PAYMENT_LATE_REFUND_REQUIRED` and a full refund is raised
  (`is_automatic`). Another room is never given automatically; staff make a new booking.

A gateway payment goes back by itself. A bank transfer needs the account, so its refund waits for
staff.

### VAT

7%, held in `tax_rates`; whether a charge is taxed is held in `charge_types`, and each invoice line
copies both. A price that must not exceed cost, as water and electricity, already has VAT in it:
the 7% is taken out of the price, never added on top.

| Charge | VAT |
|---|---|
| daily room charge, water, electricity, extra services (cleaning and such) | 7% |
| monthly rent for living in | exempt |
| security deposit | none, and the database refuses otherwise |

### Prorating

Every contract is billed on the 1st, so one job bills everyone. A whole cycle costs the monthly
rent. A first cycle (moved in mid-month) or a last one (notice given as the contract asks) costs
`rent × days ÷ 30`, and never more than the rent. Days are nights, as a stay is
`[starts_at, ends_at)`. With rent 9,000: in on 16 June is 15 days, 4,500; out on 10 June is 9 days,
2,700.

### Rental contracts

A monthly stay for living in has a written contract that follows the standard residential lease of
the Office of the Consumer Protection Board (Contract Committee notification B.E. 2568). What the
database holds to:

| Rule | Where |
|---|---|
| deposit and rent in advance are at most 3 months of rent | `contract_terms` |
| a bill goes out on the 1st and is due on the 4th or later | `contract_terms`, `invoices` |
| water and electricity are charged at cost: the whole bill over its units | `utility_rates` |
| the deposit is returned within 7 days, or 14 when damage is taken from it | `deposit_settlements` |
| the room's condition is recorded and attached | `contract_inspection_items` |

The tenant may leave early after half the term, with 30 days' written notice and nothing owed;
rent paid for later is returned within 7 days. **The deposit is never forfeited**: only damage and
money owed come out of it. (This replaces the earlier rule of keeping all of it.)

This was written from the Board's sample form and summary, not from the full text of the
notification: have a lawyer check it before real use.

### Identity documents (PDPA)

Kept for one year after the guest's last check-out, then the number and the picture are erased;
reservations and accounts stay. `FRONT_DESK` may look only during an active reservation,
`ADMIN` and `MANAGER` at any time. Each look is written to `identification_access_logs`, which
cannot be changed. Events and logs must never carry the number itself.

### A daily guest who stays for months

A new `MONTHLY` reservation with `previous_reservation_id`, in the same room if it is free. The
kind of a reservation never changes (a trigger refuses it): tax, deposit and billing all differ.

## Still to decide

1. **Are the prices with VAT in them, or is it added?** `invoices` holds `sub_total`, `vat_amount`
   and `total` either way.
2. **VAT on a damage fee and a cancellation fee** (both untaxed for now). Ask an accountant about
   these, and about the exemption of monthly rent when the stay comes with hotel services.
3. **The month of rent paid in advance**: which cycle does it settle when the first is prorated?
4. **Does the standard contract bind a licensed hotel** that lets rooms by the month?

## UI still to build

The desktop already has: data grid, record list, forms (text, number, digits, date, time, select,
combobox, lookup, checkbox), dialog, menu, toast, command palette, the calendar (month, week, day
and list) and the timeline behind the room calendar (rooms × nights: availability, moving and extending stays). The screens above also
need:

| Component | For |
|---|---|
| Date range picker | booking, rate periods, billing cycles |
| Status badge | reservation, invoice, payment, task |
| Money field | prices, deposits, deductions |
| Editable grid | meter readings of many rooms, invoice lines |
| Tabs in a window | one reservation: guests, room, invoices, deposit |
| Stepper | check-in (identity, room, payment) and check-out |
| File field with preview | transfer slip, identity card, damage photos |

Each must work from the keyboard alone, in both languages.
