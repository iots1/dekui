---
name: naming-and-code-style
description: >-
    How dekui names things and writes TypeScript: files, classes, factories, interfaces, type
    aliases, constants, data keys, routes and CSS classes; boolean prefixes, explicit checks,
    booleans that arrive as text, where an interface, a constant or shared code stands, and which
    comments stay. Use when writing, renaming, moving or reviewing `.ts` or `.scss` code here, when
    lint or `pnpm check` refuses a name, a condition or a declaration, and for "what should I call
    this", "naming", "rename", "code style", "clean up comments", "extract a constant", "where does
    this interface go", "move to shared", "ตั้งชื่อ", "ตั้งชื่อไฟล์", "เปลี่ยนชื่อ", "สไตล์โค้ด",
    "ลบคอมเมนต์", "แยก interface", "ค่าคงที่", "ย้ายไป shared". NOT for which layer or bounded
    context a file belongs to (AGENTS.md, `.claude/rules/scaffold-first.md`), nor for branches and
    commits (git-workflow).
---

# Naming and code style

AGENTS.md has the short rules ("Code rules", "Shared values", "Data") and wins over this file. Here is
the detail: the form of each name, why a rule exists, and **what checks it**.

| Mark | Who notices |
|---|---|
| `lint` | ESLint, `eslint.config.mjs`. Part of `pnpm check`; the `type-guard` hook runs it on each file you write |
| `check` | the other steps of `pnpm check`: types, style order, format, file names, declarations, style values |
| `arch` | the application's `tests/architecture.test.ts`, in `pnpm test` |
| `you` | nothing: get it right while writing |

The pre-commit hook, the `verify` hook and CI run both `pnpm check` and `pnpm test`.

## 1. Names

### Files and folders

| What | Form | Example | Checked by |
|---|---|---|---|
| Folder | kebab-case; a bounded context ends in `-bc` | `property-bc/rooms` | `-bc`: `arch`; case: `you` |
| Folder of one type of file | `domain/models/`, `domain/usecases/`, `infrastructure/repositories/`, `infrastructure/dto/` | `domain/usecases/stay.usecase.ts` | `arch` |
| File | `<kebab-case>.<type>.ts`, the types listed in `packages/tooling/src/constants/file-names.constants.ts` | `room-state.usecase.ts` | `check` |
| Page: presenter, view | named for the page, a list in the plural | `guests.presenter.ts` | `you` |
| Record: repository, model, mapper, DTO | named for one record, a DTO also for what it is for | `guest.repository.ts`, `guest-write.dto.ts` | `you` |
| First page of a module | `view/index.view.ts` | `rooms/view/index.view.ts` | `you` |
| Test | named for what it tests, not for a file | `contract-ending.test.ts` | type: `check` |

`check` refuses a type that is not in the list, such as `helper`: a small helper is a `*.util.ts`.

### Code

| What | Form | Example | Checked by |
|---|---|---|---|
| Class | PascalCase. In an app only a repository and a facade are one: `<Record>Repository`, in the singular, and `<Name>OperationsService` | `ReservationRepository` | case: `lint` |
| Private member | `#name`, not the `private` keyword; `readonly #name` when it is never set again | `readonly #api` | `#`: `you`; `readonly`: `lint` |
| Page factory | `create<Page>Presenter`, `create<Page>View` | `createRoomsPresenter` | `you` |
| Part with an `el` | `create<Name>` | `createTimeline` | `you` |
| Dialog that resolves to an answer | a verb: `ask…`, `edit…`; in the kit `open…` | `askBooking`, `editGuest` | `you` |
| Value worked out from another | a noun and `Of` | `nightsOf`, `endDateOf` | `you` |
| Use case | the verb the front desk would say | `checkIn`, `endContract` | `you` |
| What a view reports | `on` and what happened | `onOpen`, `onAddFile` | `you` |
| Interface | `I` + PascalCase | `IReservation`, `IGuestsView` | `check` |
| DTO | `I` + the name of its file + `DTO`; without the `I` when it is a union | `IGuestWriteDTO` | `check` |
| DTO inside any name: type, class, function, variable | `DTO`, never `Dto`. The word alone is `dto`, and a file stays in kebab-case: `guest-write.dto.ts` | `writeDTO`, `isEventWriteDTO` | `lint` |
| Guard of a record or a DTO | `is` + its name without the `I` | `isGuest`, `isEventWriteDTO` | `is`, in `models/`: `check`; the rest: `you` |
| Mapper | `to` + what it makes, `from` + what it reads | `toGuestWriteDTO`, `fromSeriesChangeDTO` | `you` |
| Type alias | PascalCase, no prefix | `RoomStatus`, `StayPlace` | `check` |
| Constant (§5) | UPPER_SNAKE_CASE; a unit goes in the name | `MAX_MONTHS`, `NOTICE_DAYS` | place: `check`; name: `you` |

`lint` keeps functions in camelCase and types in PascalCase. For a variable or a property it accepts
several cases, so choosing the right one is yours.

### Data, routes and styles

| What | Form | Example | Checked by |
|---|---|---|---|
| Key of a record, draft or form, or of a saved setting | `snake_case` | `arrival_date`, `icon_size` | `you` |
| Key that lives only in code | camelCase | `originalStart`, `canMove` | `you` |
| Stored status or code | UPPER_SNAKE_CASE | `'CHECKED_IN'` | `you` |
| Value only the screen uses | lower case, kebab-case | `'arriving'`, `'in-house'` | `you` |
| Resource on the wire | plural, kebab-case | `/contract-attachments` | `you` |
| Route names | `<MODULE>_ROUTES` in `domain/constants/routes.constants.ts`, each `<module>.<page>` | `RESERVATIONS_ROUTES.room` is `'reservations.room'` | `you` |
| CSS class | `block__element--modifier`, kebab-case | `room__state`, `room--occupied` | `you` |
| Token | `group.name` in the theme, `--group-name` in styles | `color.accent`, `--color-accent` | `you` |

The case of a key tells the reader where it comes from. A presenter that turns a row into something
for the screen changes it there: `isVisible: calendar.is_visible`.

There is no `enum`: it is syntax that cannot be erased, and `check` refuses it. A closed set is a union:

```ts
// domain/types/room-status.type.ts
export type RoomStatus = 'READY' | 'CLEANING' | 'MAINTENANCE';
```

Its words on screen are a `Record<RoomStatus, string>`, and a `switch` over it handles every member: a
new member is then an error in each place that forgot it (`check` for the record, `lint` for the switch).

### One thing keeps one name — `you`

A name is wrong when the reader has to go back to see what it was.

```ts
const [people, places] = await Promise.all([guests.…, rooms.…]);      // ✗ guests and rooms, under other names
function toRow(stay: IReservation, { guests: who, rooms: where }: IStayData)  // ✗ the same, on the way in
rooms.find((r) => r.id === stay.room_id);                             // ✗ which r?

rooms.find((room) => room.id === stay.room_id);                       // ✓
rooms.find(({ id }) => id === stay.room_id);                          // ✓ when one field is all it takes
```

- A parameter of a callback is the record in the singular. One letter is for `(a, b)` in a comparison and `i` for an index.
- A guest is `guest` in the repository, the presenter and the view. Two of a kind differ by what sets them apart, `stay` and
  `otherStay`, not by a synonym. A new name in a destructuring is for a clash, or for the case of a key (above).
- When a repository and its rows want the same name, the rows say more: `const allRooms = await rooms.…`.
- A file name means one thing in the application. Before making a presenter, a view or a use case, look for its name:
  `git ls-files 'apps/*/<name>.*.ts'`. A calendar of rooms is `room-calendar.presenter.ts`, not a second
  `calendar.presenter.ts`. `index.view.ts` and `routes.constants.ts` are the same thing in each module, and stay.
- A presenter of more than about 300 lines does two jobs. What is done to a record moves to `<record>-actions.presenter.ts`,
  as `stay-actions.presenter.ts`; what makes rows for the view becomes a function that a test can call.

## 2. Booleans say what is true — `you`

- `is_` / `is…`: a state or an identity: `is_all_day`, `isRoomFree`.
- `has_` / `has…`: it holds something: `has_magnification`, `hasFiles`.
- `can_` / `can…`: it is able or allowed: `canSign`, `canResize`.
- `should_` / `should…`: something is to be done: `shouldHide`.

A data key always has one of the four. In code, a name that already is a verb needs no prefix:
`holdsRoom(stay)`, `overlaps(a, b)`, `startsBefore`. A name that mirrors an HTML attribute with the same
meaning, such as `required`, keeps it. A bare adjective or participle is not enough: `open` may be a verb, a
state or an event, `isOpen` is only a state.

After renaming a key, search for the old one as text too: in an object built by `.map` or a spread, a key that
no longer exists compiles and passes the tests, and is ignored.

```ts
let pending = false;       // ✗ who is pending?
let isLoading = false;     // ✓
```

## 3. Compare with what you mean — `lint`

`===` and `!==` only; `eqeqeq` makes no exception for `null`. A condition takes a real boolean: text,
numbers, objects that may be missing and `boolean | undefined` are all refused as a truth test.

```ts
// ✗
if (stay) { … }
if (keyword) { … }
if (!form.is_all_day) { … }            // boolean | undefined: is "not said" the same as "no"?

// ✓
if (stay !== undefined) { … }
if (keyword !== '') { … }
if (form.is_all_day !== true) { … }    // not said counts as no
if (form.is_all_day === false) { … }   // only when somebody said no
```

- To mean "null or undefined", write both, and only when the type allows both. `!== null` in the place of
  `!= null` is not the same: it lets `undefined` through. A check the type rules out is an error too
  (`@typescript-eslint/no-unnecessary-condition`).
- On a plain `boolean`, `!isOpen` is right.

**A boolean that arrives as text.** A query parameter, a route parameter, `dataset` and `localStorage`
give strings, and every string but the empty one is true, `'false'` included. That is why `Boolean(x)`
and `!!x` are refused. Compare with the text where the value comes in, and pass on a real boolean:

```ts
const isWhole = Boolean(query.get('ignore_limit'));   // ✗ true for 'false'
const isWhole = query.get('ignore_limit') === 'true'; // ✓
```

An answer of `ApiClient` is JSON, so its booleans are booleans already: do not parse them again.
`.filter(Boolean)` is not a call of `Boolean`, and stays allowed.

**When a rule fires, the code is wrong, not the rule.** `eslint-disable` has no effect here
and is reported itself (`noInlineConfig`); `@ts-ignore`, `@ts-expect-error`, `any` and `x!` are errors.

| It says | It usually wants |
|---|---|
| `no-unsafe-assignment`, `no-unsafe-member-access` | a type at the edge where the value comes in: `unknown` and a type guard such as `isEndedBy` |
| `no-unsafe-type-assertion` (in tests only on new lines, from the `type-guard` hook) | the same: a guard in the place of `as` |
| `no-floating-promises` | `await`, or `void` when nobody waits on purpose |

## 4. An interface or a type has a file of its own — `check`, `arch`

`interfaces/<name>.interface.ts` holds one interface, `I<Name>`; `types/<name>.type.ts` holds one alias,
`<Name>`. The folder stands in the layer that owns the shape, or in the module for what the files beside
the layers use (`rooms/interfaces/rooms-services.interface.ts`).

The record in a `models/*.model.ts` and the shape in a `dto/*.dto.ts` stand in that file instead, the record with its guard
(AGENTS.md, "Models, use cases, DTOs and repositories").

This holds for a small shape that one file uses and does not export, too: the second user looks in
`interfaces/`, and what they do not find there they declare again.

```ts
interface RoomTile { … }           // ✗ inline in rooms/view/index.view.ts
export interface IRoomTile { … }   // ✓ rooms/view/interfaces/room-tile.interface.ts
```

- An interface describes an object. A union, a tuple, a function or a type made from another is an alias.
- `Services` has no `I`: modules add to it by that name through `declare module` in `<module>.module.ts`.
- `check` looks in `src/` only, the `mock/` of a context included; a test may declare the shape it
  needs inside itself.

## 5. A constant has a file of its own — `check`, `arch`

A number or a text that stands for a rule gets a name, even when it is used once: `MAX_MONTHS` says what
`36` does not. It stands in `constants/<idea>.constants.ts`, never in the file that uses it, however small it
is and whether or not another file needs it. The reason is sharper than for an interface: a second inline
copy is a **value**, so it compiles, passes the tests and then drifts. The second copy is always written by
someone who did not find the first, and `constants/` is where they look.

One file holds the values of one idea: the terms of a lease together, not a file for each number and not one
`app.constants.ts` for everything.

| The constant is read by | It stands in |
|---|---|
| one layer | `<layer>/constants/`; for `view/components/`, in `view/constants/` |
| `domain/` and `view/` of a module | `<module>/constants/`: a view may not import a value from `domain/` (`arch`) |
| other modules too | `<module>/domain/constants/`, such as the routes |
| more than two modules, and it belongs to none | `src/shared/<layer>/constants/` |

A constant is **plain data known while writing**. These are not constants. They have a camelCase name and
stay where they are used:

- what is worked out when the program starts: a path, a port, a measured size;
- a table whose values are functions: it is behaviour;
- a value inside a function.

The words of a module, `THAI` in `<module>.text.ts`, already have a file of their own.

```ts
const NOTICE_DAYS = 30;                        // ✗ at the top of domain/usecases/ending.usecase.ts
export const NOTICE_DAYS = 30;                 // ✓ domain/constants/ending.constants.ts
const root = join(process.cwd(), 'src');       // ✓ not a constant: it depends on where it runs
```

The name has to hold outside its file: `GUESTS_PATH`, not `PATH`; `REMINDER_CHECK_MS`, not `EVERY_MS`.

A constant that is an object, an array, a `Map` or a `Set` is readonly in its type, so no user of it can
change it for the others (`check`): `as const`, `readonly T[]`, `Readonly<…>`, `ReadonlyMap<…>` or
`ReadonlySet<…>`. It is shallow: what stands inside is not looked at.

```ts
export const PAGE_SIZES: number[] = [10, 20];              // ✗ anybody can push to it
export const PAGE_SIZES: readonly number[] = [10, 20];     // ✓
```

## 6. Where shared code goes

Look before writing: `packages/desktop-shell/src/index.ts` lists what the kit gives (`addDays`,
`formatDate`, `messageOf`, `createPagedList`, …), and `src/shared/` what the application has.

| Used in | It stands in |
|---|---|
| one or two places | where it is; two copies of a few lines are cheaper than a wrong abstraction |
| more than two places of one module | that module, in the layer that owns it |
| more than two places across modules | `src/shared/<layer>/`, which knows no module (`arch`) |
| every application | the kit; say so before editing `packages/` |

Count the places that share **one idea**: three lines that only look alike stay apart. Name the shared piece
for that idea, `writeThenReload`, not for its shape or its first user. For style values see "Shared values" in
AGENTS.md: `check` counts those, nothing counts TypeScript.

## 7. Names first, then comments — `you`

When a comment says **what** the code does, the name is what is wrong: rename, or move the lines into a
function whose name says it. Then delete the comment.

```ts
/** Does the stay still keep its room? */
const check = (stay: IReservation): boolean => …      // ✗ the comment does the work of the name
const holdsRoom = (stay: IReservation): boolean => …  // ✓
```

| Stays | Example of what it says |
|---|---|
| why: a rule from outside the code | a lease over three years has to be registered, which this form does not cover |
| what the browser, a library or a reader forces on us | with the list open, Enter picks a row and must not also submit the form |
| what a type cannot say: a unit, what `null` means, when it is false | `/** Per night. */` above `rate` |
| the contract of something the kit exports | what it accepts, what it gives back; not how it works |
| one line at the top of a file that says what the file is for | `/** Rooms: the plan of the house. */` |

What goes: a comment that repeats the name or the next line; alternatives weighed, how a bug was found and
who asked (the commit message has them); a rule of AGENTS.md told again; an id the reader cannot look up;
code commented out; section banners and emoji in TypeScript.

- A comment stands directly above what it describes, with no import in between.
- When you change code, rewrite its comment to fit; never add a second one below it. A path or a name in a
  comment moves when the file does: search for the old one after a rename.
- Clean the comments of the code you are changing; a sweep over other files is a task of its own.

## 8. Checklist

- [ ] Every new name follows a row of §1, and no name needs a comment to explain it.
- [ ] No callback parameter is one letter, no value changed its name on the way, and no file name is taken.
- [ ] Each boolean has a prefix or is a verb; data keys are `snake_case`.
- [ ] No condition leans on truthiness; text such as `'true'` became a boolean where it came in.
- [ ] No rule was silenced, and no new `as` stands where a type guard belongs.
- [ ] Each interface and alias has its own file, and each constant stands in `constants/`.
- [ ] Nothing new exists already in the kit or in `src/shared/`.
- [ ] Every comment left says why, stands above its code and names things that still exist.
- [ ] `pnpm check && pnpm test` is green.
