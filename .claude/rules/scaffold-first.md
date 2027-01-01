# Generate first, then write code

A new application, module, page or component starts with `pnpm gen`, never with a file written by hand.
The generator makes the four MVP layers and wires them in. The order is:

1. **Choose the bounded context** (below). It decides the folder and the module.
2. **Look at the plan**: the command with `--dry-run`.
3. **Run the command**, always with `--title` and `--title-th`.
4. **Change what was generated**: the fields, then `domain/` with its tests, then `infrastructure/`, view, presenter.

| You need | Command |
|---|---|
| a list page with a table of its own | `pnpm gen page <module>/<page>` |
| the first page of a new module | `pnpm gen page <context>-bc/<module>/<page>` |
| a page that shows data the application already has (calendar, board, report) | `pnpm gen page <module>/<page> --blank` |
| a part of a screen, a dialog included | `pnpm gen component <module>/<name>` |
| an application | `pnpm gen app <name>` |

The first page of an application also gets `src/shared/`: the code that pages share. The first page of a context
makes the context a workspace: run `pnpm install` after it.
A new interface, type alias or constant is a file in `interfaces/`, `types/` or `constants/` (AGENTS.md,
"Interfaces, types and constants").

Written by hand, in `shared/` or inside a module that exists: more `domain/` files (`usecases/*.usecase.ts`, `models/*.model.ts`), a repository
for another resource, a DTO and its mapper, a presenter that pages share, and a facade in `src/operations/`. Kit widgets in `packages/` have no generator either.

## A module stands in its bounded context

`src/modules/<context>-bc/<module>/`. The contexts of the hotel are designed in
`docs/design/hotel-schema.md`; `auth-bc` and `iam-bc`, about who may use it, stand beside them. In
`apps/demo-hotel`:

| Context | Modules | Owns |
|---|---|---|
| `appointment-bc` | `reservations`, `contracts` | reservations, room allocation, contracts |
| `property-bc` | `rooms` | buildings, floors, room types, rooms, rates |
| `guest-bc` | `guests` | guests, identification, stay history, points |
| `calendar-bc` | `calendar` | calendars, events, attendees, reminders |
| `finance-bc` | `finance` (not made yet) | invoices, payments, deposits, refunds |
| `housekeeping-bc` | `housekeeping` (not made yet) | cleaning, inspection, damage, maintenance |
| `utility-bc` | `utility` (not made yet) | meters, readings, utility rates |
| `auth-bc` | `session` | credentials, sessions |
| `iam-bc` | `iam` (not made yet) | users, roles, policies, permissions |

- A page goes into a module of the context that **owns** its data: invoices are
  `pnpm gen page finance-bc/finance/invoices`, not a module `invoices` of another context.
- A page that shows data of several contexts belongs to the one whose task the user is doing.
- Another module, of this context or another, is used only through its `domain/` and `ctx.services`,
  and referred to by id.
- Before importing from another context, see which way the arrow goes: a circle is refused. AGENTS.md,
  "Contexts never need each other in a circle", says what to do instead.
- A module name stands in one context only.
- When no context fits, or two do, ask the user before generating. Do not invent a context.

## What enforces this

`scaffold-guard` stops a Write or Edit that would create such a file by hand and answers with the command.
Do not go around it through Bash. Each app's `tests/architecture.test.ts` checks the layer of every file and
what it imports. Nothing checks that the context is the right one: that is step 1.
