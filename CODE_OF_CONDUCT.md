# Code of conduct

This is how to take part in dekui. It applies to issues, pull requests, reviews, commits and documents, and
to people and AI agents alike. Whoever directs an AI agent answers for what it changes and writes.

This page is a summary. The rules are in the files it links to, and where the two differ, those files win.

## How we treat each other

- Be kind and patient. People read and write here in Thai and English, and not all of them in their first language.
- Talk about the work, not the person. Give the reason with the objection.
- No harassment, insults, slurs, sexual content or personal attacks.
- Publish nobody's private information, and no code or data that belongs to an employer or a customer.
- Report what happened as it happened: a test that failed, a step that was skipped, what was not tried.

### When something goes wrong

Open an [issue](https://github.com/iots1/dekui/issues/new) that asks the maintainer for a private way to talk,
**without the details**. For abuse, you can also use "Report content" in the menu of the comment, which goes to GitHub.

The maintainer may edit or remove a comment or an issue that breaks this page, refuse a pull request, and block
who keeps doing it.

A vulnerability is reported another way: [SECURITY.md](SECURITY.md).

## How we work

**Every task must be doable without the mouse, with few keystrokes.** The rest follows from
[AGENTS.md](AGENTS.md), the rules for every contributor.

| Subject | We | Rules |
|---|---|---|
| Keyboard | give each page a keymap and a `focusDefault`, keep focus visible, and leave nothing to the mouse alone | [AGENTS.md](AGENTS.md#keyboard-rules), [docs/keyboard.md](docs/keyboard.md) |
| Where to work | build a feature in `apps/`, and say so before changing `packages/` | [AGENTS.md](AGENTS.md#where-to-work) |
| Structure | keep to the four layers of a module, and never let two bounded contexts need each other in a circle | [AGENTS.md](AGENTS.md#a-module) |
| New code | generate an application, module, page or component with `pnpm gen` before writing it | [scaffold-first](.claude/rules/scaffold-first.md) |
| Code | type every input and output, use no `any`, `x!`, `innerHTML` or switched-off rule, and change the code when a rule fires | [AGENTS.md](AGENTS.md#code-rules) |
| Shared values | write once what stands in more than two places, and keep interfaces, types and constants in their own files | [AGENTS.md](AGENTS.md#shared-values) |
| Change size | put code where only its users are run again, and no record or rule of a context in `shared/` | [keep-changes-small](.claude/rules/keep-changes-small.md) |
| Data | answer from `domain/` in codes, not words, ask only for what a page shows, and send a use case that writes more than once as one request | [domain-and-data](.claude/rules/domain-and-data.md) |
| What comes from outside | check it with a guard where it enters, and call nothing secure that only the browser checks | [trust-boundaries](.claude/rules/trust-boundaries.md) |
| Who may do what | name a permission, never decide by a role, and invent neither | [AGENTS.md](AGENTS.md#who-may-do-what) |
| Languages | show every word in Thai and English; write identifiers, comments, commits and documents in English | [AGENTS.md](AGENTS.md#two-languages) |
| Third parties | name and compare with no other product, company or person, except where the name is the fact | [AGENTS.md](AGENTS.md#code-rules) |
| Done | test new rules, start a bug fix with a failing test, and try the flow by keyboard in both languages | [verify-loop](.claude/rules/verify-loop.md) |

## Skills

A skill is the detail for one kind of work. An AI agent loads it when the work comes up; a person reads it as a page.

| Skill | Use it |
|---|---|
| [naming-and-code-style](.claude/skills/naming-and-code-style/SKILL.md) | when writing, naming, moving or reviewing `.ts` or `.scss` |
| [self-review](.claude/skills/self-review/SKILL.md) | before calling a change of `.ts` or of a workflow done |
| [git-workflow](.claude/skills/git-workflow/SKILL.md) | before the first edit, and to commit, merge and clean up |

git-workflow is written for the maintainer and their agents, who push to `main`. Everyone else sends a pull request
from a branch `<type>/<topic>`, with commits `<type>: <what it does>`. Pull requests are rebased, not squashed or
merged.

Recipes for single jobs: [add a page](docs/recipes/add-a-page.md), [a field](docs/recipes/add-a-field.md),
[a use case that writes more than once](docs/recipes/add-a-use-case.md),
[a shortcut](docs/recipes/add-a-shortcut.md), [a theme](docs/recipes/add-a-theme.md).

## What checks it

| When | What runs |
|---|---|
| an agent that runs the hooks writes a file | the hooks of [.claude/settings.json](.claude/settings.json): no file by hand where the generator makes one, lint and no unsafe `as` |
| it ends a turn with changed code | `check` and `test` |
| a commit | `pnpm analyze:circular`, `pnpm check`, `pnpm test` ([.githooks/pre-commit](.githooks/pre-commit); `pnpm install` turns it on) |
| a push or a pull request | the same and `pnpm build` ([ci.yml](.github/workflows/ci.yml)); a green `main` publishes the demo |

Do not go around a check: no `--no-verify`, no assertion edited to make a test pass, no rule switched off.
A check does not see everything. What it misses is still a rule, and review asks about it.
