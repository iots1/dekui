# Keep what a change reaches small

A context is checked and tested again when it, or a workspace it uses, has changed. That keeps CI fast only
while few files are used by everyone. A file that every context uses makes every change a full run, however many
workspaces there are. How the workspaces are set up is in AGENTS.md, "Each context is a workspace".

## Before putting a file where everyone uses it

| Place | Runs again after a change | Put here |
|---|---|---|
| `src/modules/<context>-bc/` | the context and those that use it | everything that belongs to one context: this is the default |
| `src/operations/` | the facades and the application | work that needs two contexts |
| `src/shared/` | every context | what more than two contexts show or do alike, and that names none of them |
| `packages/` | everything | what every application needs; say so first |

- **No API code, record, status or rule of a context in `shared/`**, even when two contexts want it. It stays with
  its owner, and the other takes it from the owner's `domain/`, or through a facade.
- **A table of the mock stands in `<context>-bc/mock/`**, not in the application's `mock/index.ts`, which only
  lists the contexts. A test takes the tables of its own context; a facade's test, and the test of an action that
  reads another context's tables, take those of several.
  What a page of another context may do with a table is added beside that list, as a context cannot name it.
- **No new file that every page has to add a line to**, besides the registry and that list. Let each context
  hold its part, and let the application put the parts together.
- A context depends on another only when it has to: each arrow makes the one behind it run again.

## One process never takes in a whole application

At 44 contexts, ESLint over the whole application in one process ran out of memory, and took 25 s before it did.
So `check` leaves out the workspaces inside the one it runs in, and `pnpm dev` checks only the workspace that was
saved, with the types of the application. Keep it so: no script, hook or test that lints, formats or parses every
context in one process. Turborepo runs the workspaces one by one, and skips those that did not change.

## CI

- A workspace gives those that use it a hash without its `tests/` and its `*.md` (`build` in `turbo.json`), so a
  change to a test runs only its own workspace again. A file that others do read stays out of `tests/`.

- Do not use `--affected` or `--filter` in `ci.yml`. The kept cache does the same work, and a context that failed in
  the last push is not in it, so it runs again. `--affected` would pass over it.
- A task that reads a file outside its workspace names it in `inputs` in `turbo.json`, or a stale result is taken
  from the cache.
- To see what a change reaches: `pnpm exec turbo run check test --dry`. What says `Cached (Local) = false` runs again.

## What enforces this

| Mistake | Reported by |
|---|---|
| an import that `package.json` does not name | `tests/architecture.test.ts` |
| `shared/` imports a module, or has an `infrastructure/` | `tests/architecture.test.ts` |
| code of a context in `shared/`: `ApiClient`, a path such as `'/guests'`, a `snake_case` key, a stored value such as `'CHECKED_IN'`, a name taken from a module | `tests/architecture.test.ts` |
| contexts in a circle | `pnpm analyze:circular` |

When it reports code in `shared/`, move the code to its owner. Do not rename it until the test is quiet.

Nothing notices a rule of one context in `shared/` that has none of these marks, nor a file that everyone starts to
use: that is yours to see.
