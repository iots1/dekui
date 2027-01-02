# Developer guide

Rules are in [AGENTS.md](../AGENTS.md). This page says how the parts fit.

## How the pieces load

`index.html` of an app has an import map: `@dekui/desktop-shell` and `@dekui/ui-framework/theme`
point at the built `dist/` of those packages. The application's own `.ts` files are compiled by the
dev server as the browser asks for them, and by `tsc` for `pnpm build`.

An editor reads the types of the packages from `dist/` too, and git does not carry it. So
`.githooks/post-merge` builds the packages after each `git merge` and `git pull`. Git does not run it
after a rebase: when the editor then misses an export that the source has, run
`pnpm exec turbo run build --filter='./packages/*'`.

The dev server and `pnpm preview` answer only requests addressed to `localhost`, `127.0.0.1` or
`[::1]`, so one opened through a tunnel or another host name gets 403: without that check, another
web page could read the files.

`src/main.entry.ts` builds an `ApiClient` and calls
`startDesktop({ root, id, name, user, modules, api })`. The modules are listed in
`src/registry.config.ts`.

## A module manifest

```ts
const housekeepers: IAppModule = {
    id: 'housekeepers',
    services: (deps): IHousekeepersServices => ({ housekeepers: new HousekeeperRepository(deps) }),
    routes: [{ name: HOUSEKEEPERS_ROUTES.list, path: 'housekeepers', title: 'Housekeepers', permission, create }],
    commands: (app) => [{ id: HOUSEKEEPERS_ROUTES.list, title: 'Housekeepers', permission, run }],
    launcher: [{ icon: 'template', mark: 'Ho', title: 'Housekeepers', detail: '', command }],
};
```

`services` is given `api`, and in `services` what the modules before it in the registry have built:
the same objects that `ctx.services` holds. A facade takes its services from there:

```ts
services: ({ services }): IGuestsNeeds => ({
    guestStays: new GuestStaysOperationsService(services.reservations),
}),
```

The application does not start when a module asks for a service that is not built yet, or when two
modules give a service the same name.

`search` adds to the desktop search and the palette, `dashboard` adds numbers and lists to the
desktop, `userMenu` and `init` are the rest; a search or dashboard that fails is reported and leaves
the others in place. A `search` is asked at each letter that is typed, and is handed a `signal` third:
it hands that to the requests it makes, `guests.search(keyword, limit, { signal })`, so that the next
letter, or the palette closing, gives them up. `init` is awaited before the first page. When it fails,
the user is told which module could not start and why, and the others start: the pages of that module
stay closed, and its icons and commands say so. `IAppModule` in
`packages/desktop-shell/src/core/interfaces/app-module.interface.ts` describes each.

## A page

`create(ctx)` returns `{ el, keymap?, focusDefault?, onActivate?, isDirty?, canClose?, onClose? }`.
`onClose` runs once when the page is gone, because its window was closed or another page took its
place: stop there what would go on without the page, such as a timer.
`ctx` has the services, `toast`, `dialog`, `workspace`, the route's `params`, `setTitle` and
`isAllowed`.
Each page opens in its own window; do not rely on global ids.

A promise that fails and that no page caught is still told: the desktop shows a toast, with the
words of an `ApiError` or else one sentence for any error of the code, which itself stays in the
console. It is a net, not a way to report: a page catches what it can say more about.

## A form that saves

`openFormDialog` asks for the fields of a schema. Give it `save`, and the dialog stays open until the
write is answered:

```ts
const saved = await openFormDialog({
    title: t('New guest'),
    schema: GUEST_FORM,
    save: (values) => guests.save(toGuestDraft(values)),
});
if (saved === null) return; // cancelled
```

| What `save` does | What the dialog does |
|---|---|
| resolves with what was saved | closes, and resolves with it |
| resolves with null | stays as it was: nothing was written, such as after "not yet" to a question `save` asked |
| throws an `ApiError` that names a field of the form | stays open, shows the message on that field and puts the cursor there |
| throws anything else | stays open, shows the message at the top, and the cursor stays where it was |

While it saves, the fields are held, the confirm button is busy and keeps the keyboard, a second
confirm does nothing, and neither `Esc` nor Cancel closes the dialog. A refusal of the page's own
rules is thrown as an `Error` with its words, so it is read the same way as one of the server.

- A write cannot be given up, so a `fetch` that never answers holds the form until the page is loaded
  again. Give a real `fetch` a time limit.
- A save that writes twice and fails at the second has written something: confirming the same form
  again may write the first part twice. Such a `save` resolves, and the page says what was not done.

Without `save` the dialog resolves with the values as soon as it is confirmed, for a form that does
not write.

## Who may do what

The server decides, and refuses what a user may not do. The kit only leaves it out of the screen, which
is a courtesy and not security. The `user` given to `startDesktop` carries what the server resolved at
sign-in:

```ts
{
    id: 'u1',
    fullname: 'A. Clerk',
    roles: ['FRONT_DESK'],                              // to show; nothing is decided by it
    permissions: ['page:view_reservations', 'reservation:create'],
    conditional_permissions: ['reservation:check_in'],  // offered; the server weighs the condition
}
```

Without `permissions` there is no access control. With it, even an empty one:

| What | Without the permission it names | When it names none |
|---|---|---|
| route | opens no window, by any way in; a toast says so | **the same: a page is closed until it names one** |
| command, user menu item | not listed; a saved desktop icon of it says so | offered |
| launcher, dock and All apps entry | follows its command: not listed | follows its command |
| keymap binding | not in the status bar or F1; the key does nothing | offered |
| search result, dashboard list item | not listed; so is one whose shortcut leads to what is refused | offered |

`workspace.open` answers `null` for a refused route, and `replace` leaves the window as it was. A
refused key of a page does not fall back to the shell's use of it; the browser may still have one of
its own for it.

The kit filters only what it is handed. Buttons, menus and dialogs that a page builds, numbers on the
dashboard and what a module reads are its own: it asks `ctx.isAllowed(permission)` first. The same
check is exported as `isAllowed(user, permission)`. The permissions of a user are read once: a change
takes a reload.

The hotel demo has a session for each of four roles and no login page: "Sign in as…" in the user menu
switches between them and reloads.

| Role | Offered |
|---|---|
| `FRONT_DESK` | the daily work of the desk: stays, guests (not deleting them), marking a room ready, events. A scan of a contract is opened only under a condition |
| `HOUSEKEEPER` | the room plan and the calendar, and the status of a room |
| `MANAGER` | what the front desk has, without conditions, deleting a guest, and writing, signing and ending contracts |
| `ADMIN` | every permission the application declares |

A guest's phone, e-mail and address are given only with `page:view_guests`
([what the mock leaves out](#what-the-mock-leaves-out)): the housekeeper, whose pages only show who is
staying, reads names.

## Data

A module asks the server through `ApiClient`: `findAll`, `findPage`, `findOne`, `create`, `update`,
`remove`, and `act` for [an action](#actions-writes-that-belong-together). It unwraps the envelope and throws
`ApiError`, whose `field` names the input a refusal points at. `remove` also takes a success with no body, such
as `204 No Content`, as done.

`findAll` reads every row that matches, which suits a table the business bounds, such as rooms. For one
that grows with time, a repository has a method named for the question and sends a `filter`, such as
`reservations.findInHouse()`. `findPage` answers one page of the matches with the total of all of them.

The three reads take `{ signal }` last, so that a page can give up what it asked, as when it closes:
the read rejects with an `ApiError` whose `isAborted` is true, which is not for the user. A write is
never given up half-way. Every request but the bytes of an upload is waited for 30 seconds, or what
`timeoutMs` of the `ApiClient` says; after that it is an `ApiError` that says so, and a write may
still have been done.

A list page of such a table asks the server for the page it shows: `page`, `limit`, `sort`, and the search as
`or` filters. The data grid takes the answer's `pagination` as `meta` and reports `onPage` and `onSort`;
`createPagedList` of `@dekui/desktop-shell` asks after typing pauses, shows only the answer to the latest
question, and holds `Enter` until the rows it was meant for are there. It hands its `read` a `signal`, which
gives the read up when a newer question is asked or the page is gone: the page hands it to every request of
the read, `guests.findListPage(query, { signal })`, and returns `onClose: list.close`. A column of another table is read by
the ids of the rows shown, and is not sortable. Besides `$eq`, `$in`, `$cont` and the like, the mock has
`$digits`, which matches a phone number by its digits; a real server has to provide it too.

Every call that returns a record takes its guard, `findOne(path, isRoom)`, built with `guardOf` in the module's
`domain/`. An envelope or a record of another shape is an `ApiError` too, so a type is never taken on trust.

```json
{
    "status": { "code": 200000, "message": "Request Succeeded" },
    "data": [{ "type": "rooms", "id": "…", "attributes": { "number": "101", "type": { "th": "…", "en": "Single" } } }],
    "meta": { "timestamp": "…", "pagination": { "page": 1, "page_size": 10, "total": 18, "total_records": 18, "total_pages": 2 } },
    "links": { "self": "/api/rooms?page=1&limit=10" }
}
```

The mock is an entry of its own, `@dekui/desktop-shell/mock`, with its line in the import map of
`index.html`: `createMockFetch`, `seedFrom`, `IMockResource` and the rest of it are imported from there,
and the main entry loads no file of it.

`createMockFetch` answers in that shape from `localStorage`, with soft delete,
validation (`400001`), unique clashes (`409000`), unknown parameters (`400002`) and pagination.
Tables are declared in `mock/index.ts` of the context that owns them, which `apps/<app>/mock/index.ts` lists. A seed file is read only while nothing is stored,
so to see a changed seed remove the `<app>.mock.v<version>.<type>` entry from the browser's storage. A table with
`isReadOnly: true` is not stored: its seed is read on every request, and it takes no write.

An application gives `createMockFetch` a `version`, its `MOCK_DATA_VERSION`. Raise it when stored rows would no
longer pass their guard: the tables of every other version under `prefix` are then removed. A stored text that is
not a table is copied to `<key>.broken` and seeded again.

### What the mock refuses

Give `createMockFetch` a `session` function and it refuses what a real server would, with `403` and the
code `FORBIDDEN`, which `ApiError` turns into "You have no permission to do this". Nothing is written.
While the function gives nobody, the answer is `401` and `UNAUTHORIZED` instead, but for what a table
opens to `MOCK_ANYONE`.

```ts
createMockFetch({ resources, storage, prefix, basePath: '/api', session: () => signedInUser });

const rooms: IMockResource = {
    type: 'rooms',
    columns: ['number', 'status'],
    permissions: {
        read: ROOMS_PERMISSIONS.plan,
        // One PUT can be several actions: a rule is told `values`, `changed` and the stored `row`.
        update: ({ values }) =>
            values['status'] === 'MAINTENANCE' ? ROOMS_PERMISSIONS.closeForMaintenance : [],
    },
};
```

| Who is asking | What is let through |
|---|---|
| no `session` option, or a user without a `permissions` list | everything |
| `session` answers `undefined`: nobody is signed in | only what names `MOCK_ANYONE`, such as reading the sessions |
| a user with a `permissions` list | only what names a permission the user holds: what names none is closed |

A rule is a permission, a list of which one is enough, or a function of the write. For a user who holds
a permission only in `conditional_permissions`, `conditions[permission]` of the table says whether it
counts for a row, and may read other tables; without a condition it counts.

The bytes of a file are taken as a signed URL takes them: once, for a ticket that was handed out, within
five minutes; anything else is a bare `403`. A record names an upload that no record has named yet, so
nobody can read a file by putting its key in a record of their own.

A table of a context names the permissions of its own pages and actions. What a page of another context
reads or writes of it is added in the application's `mock/`, which may import them all.

### What the mock leaves out

A reader of a row need not be given all of it: a page that only shows a name has no use for the address
behind it. `withheld` names the columns that are given only with one of the permissions in `unless`:

```ts
withheld: { columns: ['phone', 'email', 'address'], unless: GUESTS_PERMISSIONS.list },
```

To anybody else who may read the table, those columns are not there:

- They are absent from a list, from one row and from the answer to a write. Absent, not `null`: `null`
  says that the row holds nothing, and a form filled from it would save that.
- A query that names one in `filter`, `or`, `s`, `sort` or `fields` is refused as an unknown field
  (`400002`), so that no value can be guessed from what comes back.
- A permission held under a condition gives the columns of the rows that the condition allows, and no query.

So the type says what is always there. Give the narrow read its own interface and guard, such as
`IGuestName` and `isGuestName`, and keep the whole record for the pages that hold the permission: its
guard refuses a row that lacks a column. Name both sides of a two-language column. Without a `session`,
or for a user without a `permissions` list, nothing is left out. A `unique` column is still compared
with every row on a write, so it tells a writer that a value is taken.

### Actions: writes that belong together

A use case that writes more than once is one request, so that a failure leaves nothing half done and the rule is
asked of the rows as they are now. A table declares it in `actions`, by name, and the mock takes it as
`POST /<type>/:id/<name>`:

```ts
actions: {
    'check-in': { permission: RESERVATIONS_PERMISSIONS.checkIn, run: checkInStay },
    'check-out': { permission: RESERVATIONS_PERMISSIONS.checkOut, run: checkOutStay },
},
```

A single write is an action too when the server is to ask its rule again: the check-in writes the stay alone, but
another desk may have checked the guest in, or the room may no longer be ready. Any other write is taken as sent.

| What `run` is given | Holds |
|---|---|
| `request` | `id` of the row, `bodyAs(isBody)`, which refuses a body of another shape, and the `session` |
| `tables` | `findAll`, `findOne`, `create`, `update`, `remove`: nothing is stored until `run` is done |

- `run` answers `null` when it is done. A refusal, such as `{ code: 'ROOM_TAKEN', room: '101' }`, is answered as
  `409` with that `code`, the rest beside it in `meta`; `refusalIn(error, isRefusal)` reads it back, checked.
- A refusal or a throw stores nothing. Otherwise every table written is stored, or none is.
- A write of the mock waits for the one before it, within one tab of the browser.
- The answer is the row of the path as it is after, without what is [withheld](#what-the-mock-leaves-out).
- `permission` is a rule, as in `permissions`; an action that names none is closed. The writes of `run` are not
  asked about one by one, unless the action says `shouldPermitEachWrite`.

See [add a use case that writes more than once](recipes/add-a-use-case.md).

For a real server, give `ApiClient` its `baseUrl`, the browser's `fetch` and a `headers` function,
and delete each `mock/` and the line of `@dekui/desktop-shell/mock` in `index.html`: the browser then
loads nothing of the mock. The server then has a route for each action.

A server that no longer knows who asks answers 401. Give `ApiClient` a `renewSession` that gets the
session going again or rejects: the request is then sent once more, which is sound only when the
server refuses such a request before it does anything. Requests refused together share one renewal,
and it is waited for no longer than an answer. When it fails, or there is no `renewSession`, the
session has ended: the desktop says so over whatever is open, and its one button leads to `signIn`
of `startDesktop`, or loads the application again. The button works after a moment, so that an
Enter meant for a form does not press it.

## Two languages

The language is chosen from the top bar or the palette ("Language") and kept in the browser;
changing it reloads the page, so words can be read in constants. `createTranslator` makes the `t` of
a module from its Thai dictionary, `localized` picks a side of `{ th, en }`, and `formatDate` shows
the Buddhist year in Thai.

## Themes and styles

Every colour, size and space is in `packages/ui-framework/themes/*.json`, used as
`var(--<group>-<name>)`. An application's own styles are in its `styles/index.scss` and use the
same variables. See the [framework's README](../packages/ui-framework/README.md).

## Publishing

`pnpm build` writes `apps/<app>/dist/site`: plain files with relative paths, so it also works under
a sub-folder such as GitHub Pages. The scripts, the styles and the kit's files stand in a folder named
for what it holds, such as `dist/site/3687b17b145a5845/`, and `index.html` leads there. Change one of
them and the folder has another name, so a browser never runs the files of two builds together, and a
web server of your own may let the folder be kept for as long as it likes, while `index.html` is
asked for anew. Beside the page stays what has an address of its own: `manifest.webmanifest`,
`assets/` and the `data/` that the mock starts with.

A browser learns what a script imports only when the script has arrived, so it would ask for the
scripts of the page one level of imports after the other. The built page therefore names, each in a
`<link rel="modulepreload">`, every script that it loads before it runs, and the browser asks for
all of them at once. A page that a route takes with `import()` is not among them: it is fetched
when it is opened.

A tab that was open while a newer build took the place of its own still asks for the older folder.
Once that is gone, a page the tab has not opened yet cannot be loaded, and its window says to reload
the application. A server that keeps the folders of earlier builds for a while spares its users that.

`.github/workflows/ci.yml` checks, tests and publishes it from
`main`, after the [browser flows](#browser-flows) have passed on it, with Storybook
(`apps/storybook/dist`) under `storybook/` and
[developer-guideline.html](developer-guideline.html) under `docs/`. The published guideline holds the files its
texts refer to, and shows them in place, and it comes with the fonts it is shown in; to see it so, run
`node packages/tooling/src/site/guideline.command.ts <folder>` and open the page in that folder. In a fork, set **Settings → Pages → Source** to *GitHub Actions*.

The pages carry a Content-Security-Policy. A web server of your own should also send the headers in
`packages/tooling/src/site/constants/security.constants.ts`.

## Browser flows

`pnpm test` runs in Node, without a DOM. `pnpm smoke` builds the demo and drives it by keyboard in a
headless Chromium, served as `pnpm preview` serves it, Content-Security-Policy included: the desktop,
every page the desktop offers, a guest searched, added, edited and deleted, a booking with a lookup
field, workspaces and the two languages. A flow fails on an error in the console, an error that
nothing caught, or a request that answers 4xx or 5xx.

The browser is installed once, and again after an update of `@playwright/test`:

```sh
pnpm --filter demo-hotel exec playwright install chromium
```

The flows are in `apps/demo-hotel/tests/smoke/`, in `*.smoke.ts` files, and `desk.util.ts` holds what
they share. They are served on port 5191; `PORT` gives another. `pnpm test` does not run them, and no
hook does.

- A flow does the work with `page.keyboard` alone: no `click`, and no `fill` or `press` of a locator,
  which would put the keyboard where a user could not. Locators are for looking, by role and name.
- Each starts with an empty browser, so with the rows of `data/`, and needs no other flow.
- The clock of the page stands at one fixed moment, so that a flow does not depend on the day it runs.
- After a failure, `apps/demo-hotel/test-results/` holds a trace of the run:
  `pnpm --filter demo-hotel exec playwright show-trace test-results/<flow>/trace.zip`. CI keeps
  only its log, which names what the page reported and what was on screen.

## Recipes

- [Add a page](recipes/add-a-page.md)
- [Add a field](recipes/add-a-field.md)
- [Add a use case that writes more than once](recipes/add-a-use-case.md)
- [Add a shortcut](recipes/add-a-shortcut.md)
- [Add a theme](recipes/add-a-theme.md)

The database design of the hotel, not built yet: [design/hotel-schema.md](design/hotel-schema.md).
