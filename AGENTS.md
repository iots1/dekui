# AGENTS.md

dekui: a keyboard-first desktop UI kit for the web. Plain HTML, SCSS and TypeScript (ES modules),
no framework, no runtime dependency, no bundler.

**Every task must be doable without the mouse, with few keystrokes.**

## Where to work

| Folder | Holds | Change it when |
|---|---|---|
| `apps/<app>` | an application | building a feature: almost always here |
| `apps/storybook` | a story for each widget and style of the kit; not an application | the kit gains or changes a widget |
| `packages/desktop-shell` | windows, keymap, palette, widgets, storage, list pages | the kit itself lacks something |
| `packages/ui-framework` | CSS framework, themes, icons, fonts | a style or token every app needs |
| `packages/tooling` | check, dev server, build, generator | a convention changes |

A request for a new page or feature is done **inside `apps/`**. Do not edit `packages/` for it; say
so first if the kit really lacks something. `packages/` never imports from `apps/`.

## Commands

Use **pnpm** (Node 22.18 or later): `pnpm install`, `pnpm dev` (http://localhost:5180),
`pnpm storybook` (http://localhost:6006; `pnpm dev` starts it too), `pnpm check` (types, lint,
style order, format, file names, where interfaces, types and constants stand, repeated style values),
`pnpm analyze:circular` (no files and no contexts that need each other in a circle), `pnpm test`,
`pnpm smoke` (builds the demo and drives a few tasks of it by keyboard in a real browser, installed
once with `pnpm --filter demo-hotel exec playwright install chromium`), `pnpm build`, `pnpm lint`
and `pnpm format` (both rewrite files), `pnpm gen` (generator).

## Adding a page

Generate it, never copy one by hand:

```sh
pnpm gen page housekeeping-bc/housekeepers --title "Housekeepers" --title-th "แม่บ้าน"   # --app <name>
```

It writes a working list page in both languages with search, sorting, paging, add, edit and
delete, its model, repository, mock table, sample data and test, and wires them in, its page permission
included ("Who may do what"). A new module says its bounded context; a page of a module that exists
is `<module>/<page>`. Then:

1. Replace the sample fields `code` and `name`, in the module and in `mock/index.ts` of its context. See [docs/recipes/add-a-field.md](docs/recipes/add-a-field.md).
2. Put rules in `domain/` and test them.
3. In an application with sessions, such as `demo-hotel`, give the new `page:view_<page>`, and
   `<record>:create`, `:update` and `:delete`, to the rows of `data/sessions.json` that may use them,
   `ADMIN` at least ("Who may do what"). Then say in `demo-hotel`'s `tests/permissions.test.ts` and
   `tests/mock-access.test.ts` what each role opens and writes of the page.
4. Run `pnpm check && pnpm test`.
5. Run `pnpm dev` and do the whole task in a browser with the keyboard only. Check the console.

## A module

A module stands in the folder of its bounded context: `apps/<app>/src/modules/<context>-bc/<module>/`.
It has four layers (MVP with a passive view) and one manifest, `<module>.module.ts`, which declares
services, routes, commands and dock entries. A route takes its page with `import()`, as the generator
writes it, so the page is fetched when it is first opened: a manifest imports no page at the top.

| Layer | Holds | May import |
|---|---|---|
| `domain/` | the records in `models/`, rules and use cases in `usecases/`; no DOM, no storage | `domain` |
| `infrastructure/` | the only code that asks the server or storage: `repositories/`, `dto/`, mappers | `infrastructure`, `domain` |
| `view/` | builds DOM from what it is given, reports by callback | `view`, types from `domain` |
| `presenter/` | the page: asks `infrastructure` and `domain`, hands results to a view | all of the above |

### Models, use cases, DTOs and repositories

| File | Holds |
|---|---|
| `domain/models/guest.model.ts` | the record, `IGuest`, and the guard that checks it, `isGuest`. Nothing else |
| `domain/usecases/guest-form.usecase.ts` | rules and use cases, pure functions; a small helper of theirs is a `*.util.ts` in `domain/` |
| `infrastructure/dto/guest-write.dto.ts` | one shape as it travels, `IGuestWriteDTO` |
| `infrastructure/guest.mapper.ts` | a DTO into a model, or back; the guard of a DTO that is read |
| `infrastructure/repositories/guest.repository.ts` | `GuestRepository`: asks the server, checks the answer, hands on a model |

- **The model is where a shape starts.** A DTO is made from it: `extends Omit<IGuest, 'id' | 'name'>` and the columns the
  server has instead, or `extends Pick<IRoom, 'status'>` for a write of part of a record. An answer that the server puts
  together for one page (several records, a sum) has no model behind it, and is a DTO of its own.
- **A model never comes from a DTO**, and `domain/` and `view/` import none. A presenter may take the type of one that
  has no model, and turns it into what its view shows.
- **No DTO where it would repeat the model.** An answer with the fields of the record is checked by the guard of the model
  itself. Once the server answers in another shape, it gets a DTO, its guard and a mapper, and the domain stays as it is.
- The body of a write has the type of its DTO, or of a draft that is sent as it is: `ApiClient` takes any object, so a
  wrong key is noticed by nothing else.

What the names mean here:

- **Repository**: asks the server about one kind of record and hands on models. Every request of an application goes
  through one, and it asks through `ApiClient`, which takes the guard: lint refuses `fetch` everywhere but in the entry
  point. It may also send an action of that record, such as `checkOut`. It decides no rule.
- **Operations service**: a facade over what several contexts give, in `src/operations/`. It asks their repositories,
  never the server itself.
- **Store**: what the browser keeps, such as the session that was chosen. It asks no server.
- **`ctx.services`**: what is built once and given to a page, a repository or a facade.

Beside the layers, `<module>.text.ts` holds the module's words; any layer may read it. A use case returns a code
all the same, and the presenter finds the words: [.claude/rules/domain-and-data.md](.claude/rules/domain-and-data.md),
which also says when a list may be read whole.

Those that the files beside the layers use, such as a module's services, stand in
`<module>/interfaces/` and `<module>/types/`. A layer takes only types from there. A constant that both
`domain/` and `view/` read stands in `<module>/constants/`.

`view/` holds the pages: `index.view.ts` is the module's first page, and others stand beside it
(`lease-document.view.ts`). The parts a page is made of, dialogs included, are
`view/components/*.component.ts`.

`src/shared/` holds what more than two places of an application use, in the same layers
(`shared/presenter/`, `shared/view/`, …) but `infrastructure/`. The same import rules hold, and `shared/` knows no
module: no record, no stored status, nothing named for one. A list page takes its keys, delete question and search box from there.

What every application does alike comes with the kit, and is not copied into `shared/`: `createPagedList`,
`createLatest`, `createSingleRead`, `createHeldRead`, `readLookup`, `writeThenReload`, `readAgainOnRefusal` and
`showLoadError` of `@dekui/desktop-shell`.

So a presenter never calls `h()`, and a view never sees `ctx` or `services`. Another module is used
only through its `domain/`; its services arrive in `ctx.services`. Each app's
`tests/architecture.test.ts` enforces this.

### Contexts never need each other in a circle

Arrows between contexts go one way: `calendar-bc` → `appointment-bc` → `property-bc`, `guest-bc`. To
add one that closes a circle, types included, fails `pnpm test` and `pnpm analyze:circular`. When a
context needs something of one that already depends on it, in this order:

1. **Move the code** to the side that owns it, or to `shared/` when both only show the same thing.
2. **Put a facade over both**, in `src/operations/<name>/`. The context says what it needs as an
   interface in its own `<module>/interfaces/` (`IRoomDesk`), and adds it to `Services` in its
   manifest. The facade, `infrastructure/<name>-operations.service.ts`, is given the services of both sides and
   does the work; its manifest `<name>.module.ts` builds it from `deps.services`, never with a
   `new` of another module's service, and stands in `registry.config.ts` after the modules it takes
   from. The shell refuses to start on a service that is not there yet, or a name given twice.

A facade uses the contexts; no context, and not `shared/`, imports from `operations/`. A page of another
context is opened by an `IPageLink` that the facade gives.

### Each context is a workspace

A context, `src/shared/` and `src/operations/` each have a `package.json`, named `@<app>/<name>`, and a context
has its own `tests/` and `mock/`. Turborepo checks and tests again only those that a change reaches, here
and in CI. It knows that from `package.json` alone, so:

- An import of another workspace is relative, and its name stands in `dependencies` (`devDependencies` when only
  the tests need it). `tests/architecture.test.ts` reports one that is missing. Then run `pnpm install`.
- When a context starts to use another, add `../<context>-bc/*/*.module.ts` to `include` in its
  `tsconfig.json`, so that it sees the services of that context.
- A test stands with the context it tests. The application's `tests/` holds only what needs all of them.
  Nothing outside a workspace reads its `tests/`: a change there runs no other workspace again.
- A file that every context uses makes every change a full run. Read
  [.claude/rules/keep-changes-small.md](.claude/rules/keep-changes-small.md) before adding one to `shared/`.

## Code rules

- No `innerHTML`: build DOM with `h()`, so data stays text.
- No `any`, `x!`, `@ts-ignore`, `@ts-expect-error` or `eslint-disable`, and no `as` to a type that nothing
  checked: lint refuses it, tests aside. When a rule fires, the code changes, never the rule.
- Only syntax that can be erased: no `enum`, `namespace` or parameter properties. Types come in
  with `import type`; a relative import is written with its `.ts`.
- Every named function types its inputs and its return.
- `===` only; compare explicitly (`!== null`, `!== ''`), never `!!x` or `Boolean(x)`.
- 4 spaces, single quotes, semicolons, trailing commas, 100 columns.
- Files are `kebab-case.type.ts`; the types are listed in `packages/tooling/src/constants/file-names.constants.ts`.
- In a name of code it is `DTO`, never `Dto`: `IGuestWriteDTO`, `toGuestWriteDTO`. A file stays in kebab-case,
  `guest-write.dto.ts`, and a variable that is the word alone is `dto`.
- Data keys are `snake_case`; dates are ISO in data and formatted only on screen.
- Identifiers, comments, commits and documents are English. A comment says why, not what.
- **Nothing here names or is compared with a third party**: no other product, company or person, in code, class
  names, comments, tests, sample data, commits, rules or documents. Say what the thing does ("a column fills
  before the next one starts"), not what it is like. A name stays only where it is the fact itself: a
  dependency, a browser or system whose keys differ, a font, a licence.

## Interfaces, types and constants

In `src/` of every package and application, an `interface`, a `type` alias or a constant is never
declared in the file that uses it. A record in `models/` and a shape in `dto/` stand in the file named for them (above);
for the rest:

| What | Where | Name |
|---|---|---|
| interface | `interfaces/room-tile.interface.ts`, one each | `IRoomTile` |
| type alias, such as a status union in place of an enum | `types/room-status.type.ts`, one each | `RoomStatus` |
| constant, the values of one idea together | `constants/notice.constants.ts` | `NOTICE_DAYS` |

The folder stands beside the files that use it: in a module, inside the layer; for `components/`, one
level up. `Services` keeps its name, because applications extend it with `declare module`, and that
block stays where it is. `pnpm check` reports what breaks this.

A constant that is an object, an array, a `Map` or a `Set` is readonly in its type: `as const`,
`readonly T[]`, `Readonly<…>`, `ReadonlyMap<…>` or `ReadonlySet<…>`. `pnpm check` reports one that is not.

## Shared values

**What is written in more than two places is written once, and used from there.** One or two copies
stay where they are; the third moves them out. It is about one idea, not a coincidence: two things
that only look alike today stay apart.

- A style value a theme may change is a token in `themes/default-theme.json`.
- A structural value, or declarations that belong together, is a variable or a mixin in
  `packages/ui-framework/styles/_mixins.scss` (an application takes it with
  `@use 'pkg:@dekui/ui-framework/mixins'`). What only one component repeats stays in its file.
- One declaration made of a token, such as `color: var(--color-muted)`, is shared already.
- In a rule, each `@include` comes first, then layout, box and appearance, an empty line between them.
  `pnpm format` sorts them; the order is in `stylelint.config.mjs`.
- In TypeScript, a constant is declared once, in `constants/`. A second inline copy compiles, and
  then drifts. Look for it before writing the value: a route is named in its module's
  `domain/constants/routes.constants.ts`, a key that means the same on every page in
  `shared/view/constants/keys.constants.ts`, and the kit exports its units (`WEEK_DAYS`, `DAY_MINUTES`,
  `LOCALE_TAGS`) and `joinFacts` for facts on one line.

`pnpm check` reports a literal written in more than two rules of a package's styles.

## Data

- A module reads and writes only through `ApiClient`, in `infrastructure/repositories/`. In the demo the answers come from
  a mock, which behaves like the real server: register a table in `mock/index.ts` of its context with its
  `columns`, `required` and `unique`, and put its rows in the application's `data/`. The application's own
  `mock/index.ts` only lists the contexts. A browser keeps the rows: when a change means the stored ones no
  longer pass their guard, raise `MOCK_DATA_VERSION` in the application's `src/constants/`.
- The mock is an entry of its own: `createMockFetch`, `seedFrom`, `IMockResource` and the rest of it come
  from `@dekui/desktop-shell/mock`, never from `@dekui/desktop-shell`, which reaches no file of the mock. Only
  a `mock/`, a test and the entry point import it.
- **The mock refuses, as the server does** (403 `FORBIDDEN`, nothing written), when `createMockFetch` is
  given a `session`. A table says what each request needs in `permissions`: `read`, `create`, `update`,
  `delete`, `download`, each a permission, a list of which one is enough, or a function of the write. To a
  user with a `permissions` list, what names none is closed. A permission held under a condition is weighed by
  the table's `conditions`. A table may also leave columns out of an answer, `withheld: { columns, unless }`:
  they are absent for who holds none of `unless`, and a query that names one is refused, so the narrow read
  has its own type and guard of what is always there. What a page of another context does with a table is added in the application's
  `mock/`, here `other-contexts.util.ts`. A table that nobody edits, such as the sessions, is `isReadOnly`:
  read from its seed every time.
- A use case that writes more than once is one request: a table of the mock declares it in `actions`, what it
  writes is stored as one or not at all, and a repository asks for it with `ApiClient.act`
  ([docs/recipes/add-a-use-case.md](docs/recipes/add-a-use-case.md)).
- Nothing the server answers is typed until it is checked: `findAll`, `findPage`, `findOne`, `create`, `update`,
  `act` and `upload` take the guard of the record, such as `isRoom` in `domain/models/`, built with `guardOf`, which does
  not compile while a field of the interface has no check. An answer of another shape is an `ApiError`.
- A table that grows with time is not read whole: the repository has a method named for the question, which sends the
  `filter`, and `findPage` answers one page with its total.
  [.claude/rules/domain-and-data.md](.claude/rules/domain-and-data.md).
- What comes from outside is checked by a guard, and a rule that protects data is the server's:
  [.claude/rules/trust-boundaries.md](.claude/rules/trust-boundaries.md).
- The wire format is JSON:API: `{ status: { code, message }, data | errors, meta, links }`, with a
  six-digit `status.code` (HTTP × 1000 + serial). Lists take `page`, `limit`, `sort`, `filter`,
  `or`, `s`. Keep the mock and a real server alike.
- Booleans start with `is_`, `has_`, `can_` or `should_`. Status values are `UPPER_SNAKE_CASE`.
- The designed database of the hotel is in [docs/design/hotel-schema.md](docs/design/hotel-schema.md).
  Do not build a real server or its API from it until asked: only the mock has the requests of the use cases.

## Two languages

Every word on screen is in Thai and English.

- Write `t('New guest')`: the English text is the key, its Thai goes in `<module>.text.ts`. A text
  without Thai does not compile.
- A word that more than two modules show is in `shared/shared.text.ts`; a module spreads it in.
- A bilingual value is stored as `name_th` and `name_en` and arrives as `name: { th, en }`. Show it
  with `localized(row.name)`; send the flat columns. Never copy Thai into `_en`.
- Dates go through `formatDate`, which shows the Buddhist year in Thai. Data stays ISO.

## Keyboard rules

- A page's shortcuts are data: `keymap: [{ keys: ['Alt+D'], label: 'Delete', run }]`. The status
  bar and F1 help are generated from it. Do not add `document` or `window` listeners: lint refuses
  them in an application, `beforeprint` and `afterprint` aside.
- Letters and digits are matched by `event.code`, so any keyboard language works. Use
  `comboFromEvent`, never compare `event.key` for a letter.
- A widget that consumes a key calls `preventDefault()`; the global keys then skip it.
- Keys of a word an input method is composing reach no widget: `initComposingGuard` stops them, so a
  widget does not ask. Code that listens in the capture phase, or runs without `startDesktop`, checks
  `event.isComposing` itself.
- Give every page a `focusDefault`, and keep focus visible.
- Whatever the mouse can do, the keyboard must be able to do.
- `Ctrl+N`, `Ctrl+T` and `Ctrl+W` belong to the browser. See [docs/keyboard.md](docs/keyboard.md).

## Who may do what

A server decides. At sign-in it resolves a user's roles and policies into three flat lists on
`IUser`: `roles`, to show and never to decide by; `permissions`, held outright; and
`conditional_permissions`, held under a condition that it weighs for each request, so the control is
offered and the server answers. A permission is `resource:action` in lower snake case, such as
`reservation:check_in`; a page is `page:view_<page>`. The browser sees no policy.

**Hiding in the UI is a courtesy, not security: the server refuses.** A user without a `permissions`
list has no access control, and everything is offered.

- A route, command, keymap binding, user menu item and search result take `permission`. A constant of
  it stands in `<module>/domain/constants/permissions.constants.ts`.
- **A route that names no permission is closed** to a user who has a list. Anything else that names
  none is offered.
- A command that opens a page names what the page names. A launcher, dock or desktop entry follows
  its command, so it names nothing.
- What a module offers by itself (a button, a menu item, a row's action, a dashboard number) and what
  it reads for a search, a dashboard or `init` it first asks `ctx.isAllowed(…)`, `app.isAllowed(…)` in
  a manifest. A view is told by a boolean.
- A route that shows a page narrowed, such as the reservations of one guest, names that page's
  permission. A detail page of its own names its own.
- A link into another context comes with the permission of the page it leads to: the interface that
  asks for the link asks for that too (`IGuestStays.pagePermission`), and the facade gives it.
- Which actions a role is offered is a decision: a function that takes `isAllowed` makes it, such as
  `offeredStayActions`, and a test calls it.

In `demo-hotel` the session is `auth-bc/session`. `main.entry.ts` reads it before the desktop starts,
and the application does not start without it. A real server answers who is signed in; the demo's mock
holds one session for each role in `data/sessions.json`, and "Sign in as…" in the user menu switches.
`tests/permissions.test.ts` fails when the `ADMIN` row lacks a declared permission, and when a row names
one that no module declares. The sessions are read from the file every time, so a change shows after a
reload. `tests/mock-access.test.ts` asks the mock for every write as each role.

## Before calling a change done

`pnpm check`, `pnpm test`, the searches of [the self-review](.claude/skills/self-review/SKILL.md) over your diff,
`pnpm smoke` when the change can reach the screen (a view, a presenter, `packages/`, `index.html`, how a file is
loaded), then the flow in a browser with the keyboard only, in both languages. The browser flows walk through a few
tasks and stand in for none of yours. Never edit an assertion just to make a test pass.
Do not commit with `--no-verify`.
