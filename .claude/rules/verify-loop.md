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
