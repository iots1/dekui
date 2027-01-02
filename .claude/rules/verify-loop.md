# Verify loop

Every code change goes through: change, run the narrow test, fix, repeat; then the full run.

These hooks in `.claude/settings.json` (source: `packages/tooling/src/hooks/`) enforce part of it:

| Hook | Runs | Checks |
|---|---|---|
| `scaffold-guard` | before a Write or Edit creates a file | see `scaffold-first.md` |
| `type-guard` | after each Write or Edit of a `.ts` file | ESLint on that file, and no new unsafe `as`, in a test either |
| `verify` | when a turn ends with changed code | `check` and `test` of every package, as CI runs them, for up to 3 rounds of fixes |

What the hooks cannot see is yours to do:

- **A missing test.** New or changed logic in `domain/` comes with a unit test in the same change. A bug
  fix starts with a test that fails without the fix.
- **A reported vulnerability** is a claim, from a scanner, a person or an AI. Reproduce it on the present code before
  changing anything, run the same attack after the fix, and put both results in the report. What cannot be reproduced
  is not fixed as a vulnerability, and the report says so.
- **How bad it is** is a claim too, and "low risk" the one that nobody checks again. Feed the code the worst input that
  can reach it, then say what happened. Not tried: write "not tried", not a level.
- **A way out that a message names.** "Cancel that stay, then sign again" is a promise. Bring about the failure, do what
  the message says, word for word and as the role that reads it, and see that it ends well. A test does it with the
  mock and one request that fails.
- **A presenter that decides something.** Tests run in Node, without a DOM, so `create<Page>Presenter`, which builds
  its view, is not tested. What it decides is: the rows it makes, the words for a code, which writes happen and what
  follows a refusal. Put that in a function of its own, as `narrowingOf` and `mayDelete` stand beside their pages. It
  builds no view, and takes the services and callbacks it uses, not the whole `ctx`: a test can then make them without
  `as`. The test stands in the `tests/` of the context.
- **A view.** `pnpm test` runs without a browser. `pnpm smoke` drives the built demo by keyboard in a real one, through
  the flows of `apps/demo-hotel/tests/smoke/`: the desktop, every page the desktop offers, a guest searched, added,
  edited and deleted, a booking with a lookup field, workspaces and the two languages. An error in the console, one
  that nothing caught or a request answered 4xx or 5xx fails a flow. No hook runs them; CI does, on every push, before
  the site is published. Add a flow, or a step to one, when a task must not stop working or a key broke unnoticed; a
  page that the desktop gains goes into `PAGES` of `desktop.smoke.ts`. A flow does the work with `page.keyboard` alone,
  and runs on a fixed day. Do not add a DOM library to test a view without asking; say what you tried.
- **Your own diff.** Before calling a change of `.ts` or of a workflow done, use the `self-review` skill.
- **The narrow run.** While working, run only the test that covers the change, from its package:
  `node --test tests/<name>.test.ts`. A context is a package too: its tests are in
  `src/modules/<context>-bc/tests/`. Leave the full run to `verify`.
- **CI is another machine.** Tools print in colour there, folders list in another order, and it is slower. `verify` and
  the pre-commit hook set `CI=true`; a full run by hand is `CI=true pnpm test`. A test that reads what a tool prints
  takes the colours off first (`stripVTControlCharacters`).
- **Files written through Bash**, by `sed` or a generator: `type-guard` does not see them. Run `pnpm check`, and read
  the tests among them for an unsafe `as` yourself: lint lets a test have one.
- **The browser.** Green tests, the browser flows among them, do not replace the keyboard-only flow that AGENTS.md asks
  for, in both languages: they see only what they walk through, and no look of it.
- **The built site.** It is put together otherwise than what `pnpm dev` serves: its scripts and styles stand in a folder
  named for what it holds, and `index.html` is changed to lead there and to name the scripts it starts with. `pnpm build` fails when a file that it
  imports is not in it, and sees nothing else. After a change to `packages/`, to `index.html` or to how a file is
  loaded, run `pnpm smoke`, which runs against it, and open what no flow reaches: `pnpm build`, `pnpm preview`, and
  look at the page and its console.

When something fails:

- Fix the cause. Never edit an assertion, loosen a type or switch off a rule to get to green.
- Instead of `as`, narrow with a type guard (`value is Type`) or type the source. A type guard checks every
  field it promises, because the compiler believes it.
- After the last round, stop and tell the user what still fails, with its output. Never report a red run
  as done.
