# Generate first, then write code

A new application, module, page or component starts with `pnpm gen`, never with a file written by hand.
The generator makes the four MVP layers and wires them in. The order is:

1. **Choose the bounded context** (below). It decides the module.
2. **Look at the plan**: the command with `--dry-run`.
3. **Run the command**, always with `--title` and `--title-th`.
4. **Change what was generated**: the fields, then `domain/` with its tests, then `api/`, view, presenter.

| You need | Command |
|---|---|
| a list page with a table of its own | `pnpm gen page <module>/<page>` |
| a page that shows data the application already has (calendar, board, report) | `pnpm gen page <module>/<page> --blank` |
| a part of a screen, a dialog included | `pnpm gen component <module>/<name>` |
| an application | `pnpm gen app <name>` |

Written by hand, inside a module that exists: more `domain/` files (`*.usecase.ts`, `*.model.ts`), a service
for another resource, and a presenter that pages share. Kit widgets in `packages/` have no generator either.

## One module is one bounded context

The contexts of the hotel are designed in `docs/design/hotel-schema.md`. In `apps/demo-hotel`:

| Context | Module | Owns |
|---|---|---|
| `appointment-bc` | `reservations` | reservations, room allocation, contracts |
| `property-bc` | `rooms` | buildings, floors, room types, rooms, rates |
| `guest-bc` | `guests` | guests, identification, stay history, points |
| `finance-bc` | `finance` (not made yet) | invoices, payments, deposits, refunds |
| `housekeeping-bc` | `housekeeping` (not made yet) | cleaning, inspection, damage, maintenance |
| `utility-bc` | `utility` (not made yet) | meters, readings, utility rates |
| `calendar-bc` | `calendar` (not made yet) | calendars, events, attendees, reminders |

- A page goes into the module of the context that **owns** its data: invoices are
  `pnpm gen page finance/invoices`, not a module `invoices`.
- A page that shows data of several contexts belongs to the one whose task the user is doing.
- Another context is used only through its `domain/` and `ctx.services`, and referred to by id.
- When no context fits, or two do, ask the user before generating. Do not invent a context.

## What enforces this

`scaffold-guard` stops a Write or Edit that would create such a file by hand and answers with the command.
Do not go around it through Bash. Each app's `tests/architecture.test.ts` checks the layer of every file and
what it imports. Nothing checks that the context is the right one: that is step 1.
