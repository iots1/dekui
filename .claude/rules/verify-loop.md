# Verify loop

Every code change goes through: change, run the narrow test, fix, repeat; then the full run.

These hooks in `.claude/settings.json` (source: `packages/tooling/src/hooks/`) enforce part of it:

| Hook | Runs | Checks |
|---|---|---|
| `scaffold-guard` | before a Write or Edit creates a file | see `scaffold-first.md` |
| `type-guard` | after each Write or Edit of a `.ts` file | ESLint on that file, and no new unsafe `as` |
| `verify` | when a turn ends with changed code | `check` and `test` of every package, for up to 3 rounds of fixes |

What the hooks cannot see is yours to do:

- **A missing test.** New or changed logic in `domain/` comes with a unit test in the same change. A bug
  fix starts with a test that fails without the fix.
- **A reported vulnerability** is a claim, from a scanner, a person or an AI. Reproduce it on the present code before
  changing anything, run the same attack after the fix, and put both results in the report. What cannot be reproduced
  is not fixed as a vulnerability, and the report says so.
- **A presenter that decides something.** Tests run in Node, without a DOM, so `create<Page>Presenter`, which builds
  its view, is not tested. What it decides is: the rows it makes, the words for a code, which writes happen and what
  follows a refusal. Put that in a function of its own, as `createStayActions` stands beside its pages. It builds no view,
  and takes the services and callbacks it uses, not the whole `ctx`: a test can then make them without `as`. The test
  stands in the `tests/` of the context.
- **A view.** Nothing here tests one but the browser. Do not add a DOM library for it without asking; say what you tried.
- **Your own diff.** Before calling a change of `.ts` or of a workflow done, use the `self-review` skill.
- **The narrow run.** While working, run only the test that covers the change, from its package:
  `node --test tests/<name>.test.ts`. A context is a package too: its tests are in
  `src/modules/<context>-bc/tests/`. Leave the full run to `verify`.
- **Files written through Bash**, by `sed` or a generator: `type-guard` does not see them. Read them for
  an unsafe `as` yourself.
- **The browser.** Green tests do not replace the keyboard-only flow that AGENTS.md asks for.

When something fails:

- Fix the cause. Never edit an assertion, loosen a type or switch off a rule to get to green.
- Instead of `as`, narrow with a type guard (`value is Type`) or type the source. A type guard checks every
  field it promises, because the compiler believes it.
- After the last round, stop and tell the user what still fails, with its output. Never report a red run
  as done.
