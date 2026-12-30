# Hotel schema

The data design of a hotel / serviced apartment that sells both **daily** and **monthly** stays,
split by business language into six bounded contexts. It is the target the demo grows towards;
**no API is built from it yet** (the UI components come first). The demo still runs on three small
tables of its own, in `apps/demo-hotel/mock/`.

## Contexts

| Context | Owns | Schema |
|---|---|---|
| `appointment-bc` (core) | reservations, room allocation, inventory, contracts | [appointment.sql](schema/appointment.sql) |
| `finance-bc` | invoices, payments, deposits, refunds | [finance.sql](schema/finance.sql) |
| `property-bc` | buildings, floors, room types, rooms, base rates | [property.sql](schema/property.sql) |
| `guest-bc` | guests, identification (KYC), TM.30, stay history, points | [guest.sql](schema/guest.sql) |
| `housekeeping-bc` | cleaning queue and schedules, inspection, damage, maintenance | [housekeeping.sql](schema/housekeeping.sql) |
| `utility-bc` | water and electricity meters of monthly stays | [utility.sql](schema/utility.sql) |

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

A deposit is money owed back, so it lives in its own ledger and never counts as revenue. The
database refuses to deduct and refund more than was held, to bill one month twice, to charge one
meter reading or damage twice, and to take one payment request twice (`idempotency_key`).

## Events

Each context writes `outbox_events` in the same transaction as its change, and records what it has
handled in `processed_events`, so a second delivery does nothing.

| Event | From | To | Effect |
|---|---|---|---|
| `ReservationCreated` | appointment | finance | issue the `INITIAL` invoice |
| `InvoicePaid` | finance | appointment | `PENDING_PAYMENT` → `CONFIRMED` |
| `ReservationCancelled` | appointment | finance | penalty and refund |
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

## To decide before the API

1. **Money that arrives after the 30-minute hold has ended**, when the room is sold again: refund
   automatically, or offer another room?
2. **VAT**: is room rent taxed, are deposits and utilities treated differently? Only a total
   `vat_amount` is kept so far.
3. **Prorating** a monthly stay that starts or ends between billing days.
4. **Early check-out** of a monthly contract before its minimum term: is the deposit forfeited?
5. **Retention** of identity documents under the PDPA: how long, and who may read them?
6. A daily stay longer than a month, or a change from daily to monthly: a new reservation, or a
   change of `stay_type`?

## UI still to build

The desktop already has: data grid, record list, forms (text, number, digits, date, time, select,
combobox, lookup, checkbox), dialog, menu, toast and command palette. The screens above also need:

| Component | For |
|---|---|
| Room calendar (rooms × nights) | availability, moving and extending stays |
| Date range picker | booking, rate periods, billing cycles |
| Status badge | reservation, invoice, payment, task |
| Money field | prices, deposits, deductions |
| Editable grid | meter readings of many rooms, invoice lines |
| Tabs in a window | one reservation: guests, room, invoices, deposit |
| Stepper | check-in (identity, room, payment) and check-out |
| File field with preview | transfer slip, identity card, damage photos |

Each must work from the keyboard alone, in both languages.
