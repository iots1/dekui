# What comes from outside is checked where it enters

A type describes data; it does not check it. The browser is also not where data is protected: another front desk, or
anybody with the address of the API, does not run our code. So ask these before writing the code, not after.

## Code that reads from outside

| It comes from | It is | So |
|---|---|---|
| the server | JSON of any shape | give `ApiClient` the guard of the record; never name the type alone |
| `localStorage`, `JSON.parse`, `response.json()` | text of an older version, or edited by hand | `unknown`, then a guard; what fails gives the default, and is replaced where it is stored, or every load fails on it |
| the URL: hash, query, route parameter | typed by anybody | compare with what is known; an id that is not found is said on the page |
| drag and drop, the clipboard | from any other page, which can set any drag type | a guard, also when "only our code writes this"; what fails is ignored |
| a file that was picked | any size and type | check both before the upload; the server checks again |

- The guard of a record stands beside it in its module's `domain/models/`, that of a DTO in a mapper, and **checks every field the type promises**: a union against
  its members, `null` only where the type has it. A new field goes into the type and into the guard in one change.
- Test a guard with a good row, one without a field, and one with a status that does not exist.
- A server may leave fields out by right. Then the narrow read has its own interface and guard, such as `IGuestName`
  and `isGuestName`: never make the fields of the whole record optional.
- A number that arrives as text is checked after `Number(…)`, with `Number.isInteger` or `Number.isFinite`: NaN passes
  through `Math.max`, and every comparison with it is false.
- An id in a path goes through `encodeURIComponent`.
- A key from outside is never written into a plain object as it is: `__proto__`, `constructor` and `prototype` are
  refused, or the values go into a `Map`.

## Code that opens a link

A URL from data can be `javascript:`. Check its scheme against the few that are meant before it reaches `window.open`,
`href` or `src`. Look in the kit's `index.ts` for that check before writing one. A new tab gets no `opener`.

## Code that serves a file

Decode the path of a URL first, then resolve it, then compare it with the narrowest folder that may be served, ending in
a separator: `%2f` brings `..` in after the URL was parsed. A server for developers binds to 127.0.0.1 and checks
`Host`, or a web page that points its own domain at this computer reads the files.

## A protection that did not apply fails loudly

`replace()` that finds no match answers the text as it was. Code that adds a protection to a page or a file throws
when it has nowhere to put it, and its test reads the real thing, such as the page of the demo, not a sample written
for the test.

## A rule that protects data is the server's

"The room is free" is decided here from rows that were loaded a while ago; two people can both pass it.

- Write the rule in `domain/` all the same: it answers fast. Its comment and your report do not call it a guarantee.
- The server may still refuse. Show its answer, and read the page again.
- **A use case that writes more than once is one request**: an action of a table of the mock
  (`docs/recipes/add-a-use-case.md`). No real server is built until asked (AGENTS.md, "Data").
  1. The page asks the use case in `domain/` for its fast answer, and the handler in the context's `mock/` asks the
     same one of the rows as they are stored. A refusal is its code, which the page puts into words.
  2. The context that owns the use case owns the action. The handler writes another context's table through the
     tables it is given.
  3. The action names its permission, and no plain `PUT` writes what only the action may write.
  4. Test it: it succeeds once, is refused when the stored rows have changed, is refused without the permission,
     and writes nothing when it stops after its first write.
- The mock decides an action. A single write, such as a booking, it takes as sent: that rule is still the page's.

## Something only some users may do

A server decides what a user may do, and refuses the rest. The session only tells the browser what to leave out:
`permissions` and `conditional_permissions` on `IUser`, strings such as `reservation:check_in`. **Hiding is a courtesy,
the server refuses:** do not call it access control or security, in a comment or in a report.

- **Declare it** as AGENTS.md, "Who may do what", says: `permission` on the route and on its command, and on each key,
  menu item and search result that does it. The string is a constant in `domain/constants/permissions.constants.ts`.
  The mock table names it too, in `permissions`, so that the demo refuses what a server would.
- **What you draw yourself is yours to leave out.** The shell filters what it is handed; a button, a row's action or a
  dialog's action is not. The presenter asks `ctx.isAllowed(…)` and tells the view.
- **Read nothing that would be refused.** A search, a dashboard or an `init` asks `app.isAllowed(…)` before the server,
  or the user gets an error for what they never asked for. An `init` that fails leaves its module
  closed.
- **Do not invent a role or a permission, and never decide by a role.** When a request says "only managers", ask which
  permission the server gives for that. `roles` is there to be shown.
- **The session is from outside:** guard it. A `permissions` list that is missing switches all hiding off, so the guard
  of a session that has access control requires the list, empty when there is nothing.

## One failure stays small

`Promise.all` fails as a whole. Use it when the result needs every part, as a row needs its guest. Parts that are shown
side by side (a dashboard, a search over all modules, start-up) use `Promise.allSettled`, and the one that failed says so.

An `init` awaits only what no page of its module can do without: when it fails, none of them opens. What the module can
do without, such as reminders, is caught where it is read.

## CI

An action is pinned to a full commit hash, its version in a comment behind it: a tag can be moved. A new action, or more
`permissions`, is asked for first.

## What enforces this

| Mistake | Reported by |
|---|---|
| an unsafe `as` outside tests | lint; the few files that need one stand in `CASTING_FILES` of `eslint.config.mjs` |
| a new one in a test or in those files, written with Write or Edit | the `type-guard` hook |
| markup from text, `eval` | lint |
| `fetch`, or another way to a server, in an application, its entry point aside: it passes the guard by | lint |
| `as` directly on `JSON.parse(…)`, or on `.json()` outside tests | lint |
| a runtime dependency of `desktop-shell` or `ui-framework` | `packages/tooling/tests/dependencies.test.ts` |
| the policy missing from the demo's page or a generated one | `packages/tooling/tests/security.test.ts` |
| the dev server answering another `Host`, or a file outside its folder | `packages/tooling/tests/serve-scope.test.ts` |

Nothing notices a guard that skips a field, a cast a step after the parse, an unchecked URL or path, a protection that
did not apply, a second write, a hidden button or an unpinned action. The `self-review` skill has searches for these:
they are yours to see.
