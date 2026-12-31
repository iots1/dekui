---
name: git-workflow
description: >-
    How a change travels in dekui: one task is one worktree and one branch cut from `origin/main`,
    verified there, then fast-forwarded into `main` and pushed without a pull request, and cleaned
    up. Use before the first edit of any task that changes files, before cutting a branch,
    committing, pushing or merging, when one request holds several tasks, and for "start a task",
    "worktree", "which branch", "commit", "push", "merge", "merge to main", "open a PR", "clean up
    branches", "undo a merge", "แยกงาน", "แตก branch", "เปิด worktree", "คอมมิต", "พุช", "เมิร์จ",
    "รวมเข้า main", "ลบ worktree". NOT for how to write or check the code itself (AGENTS.md and
    `.claude/rules/`).
---

# Git workflow

`main` is the only long-lived branch. Every push to it runs CI and, when CI is green, **publishes the
demo to GitHub Pages**. So `main` receives finished, verified work only, and its history is a
straight line: no merge commits.

```
origin/main ──cut──▶ ../dekui-<topic> (<type>/<topic>) ──verify──▶ rebase ──▶ push to main ──▶ CI ──▶ Pages
                                                                                  └──▶ remove worktree and branch
```

## What Claude may do on its own

The owner decided on 2026-12-30 that finished work goes straight into `main`. For a task they asked
for, that covers all of this without asking again: create the worktree, commit, rebase the task's
own branch, push it to `main`, remove that worktree and branch.

Stop and ask first when:

- `check`, `test` or the browser flow is red, or was not run. Red work is never merged.
- a rebase conflict needs a choice between two behaviours, not only between two texts.
- the owner asked to look first, asked for a pull request, or said not to merge.
- the task is only partly done, or grew beyond what was asked.
- the change publishes something new about the owner or another organisation, or touches
  `LICENSE` or the permissions in `.github/workflows/`.

Never, unless the owner asks for that exact action: force-push `main`, `--no-verify`,
`git worktree remove --force`, `git branch -D`, `git stash` or `git reset --hard` in a checkout that
holds work from someone else.

## 1. Which flow am I in?

| Situation | Cut from | Goes into `main` by |
|---|---|---|
| Feature, fix, docs, chore | `origin/main` | fast-forward push (§3) |
| Several tasks in one request | `origin/main`, one worktree each | each on its own, as soon as it is done (§1a) |
| A task that needs another one that is not merged | merge the other one first, then `origin/main` | fast-forward push |
| Continuing a task that has a worktree | nothing: enter that worktree | fast-forward push |
| The owner wants to review, or someone else's change | `origin/main` | pull request, rebase merge (§4) |
| Dependabot opened a pull request, once a month (`.github/dependabot.yml`) | nothing: it has its branch | the owner's word when CI is green, rebase merge (§4) |
| `main` is broken | `origin/main`, as `fix/<topic>` | fast-forward push, or a revert (§5) |
| A question, a review, reading code | no branch | nothing |

### Names

| Thing | Form | Example |
|---|---|---|
| Branch | `<type>/<topic>` | `feat/room-calendar` |
| Worktree | `../dekui-<topic>`, beside the main checkout | `../dekui-room-calendar` |
| Commit | `<type>: <what it does>`, imperative, English | `feat: add the room calendar to the hotel demo` |

Types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`. A topic is two or three words in
kebab-case that name the result, not the file.

### 1a. One task, one worktree

Two things are two tasks when one could be merged, or reverted, without the other. List them
**before the first edit**, and keep the table in each report until every row is merged:

| Task | Branch | Needs | State |
|---|---|---|---|
| timeline widget in the kit | `feat/timeline-widget` | nothing | merged |
| room calendar page | `feat/room-calendar` | timeline widget | working |

- What another row needs goes first: the kit before the page that uses it.
- A rename or clean-up noticed on the way is its own task. Finish the current one first.
- Independent tasks may run at the same time, each in its own worktree. Two tasks that change the
  same files are done one after the other.

## 2. Start

```sh
git fetch origin
git worktree list                       # is there a worktree for this task already?
git worktree add -b <type>/<topic> ../dekui-<topic> origin/main
cd ../dekui-<topic>
pnpm install --frozen-lockfile          # each worktree has its own node_modules
```

- **Move the session into the worktree**: `EnterWorktree` with `path`, not only `cd`. The `verify`
  hook checks the checkout the session is in; left in the main checkout, it checks the wrong files.
  Do not let `EnterWorktree` create the worktree: it would use another folder and branch name.
- The main checkout may hold work in progress of the owner or another session. Leave its files and
  its branch alone. Changes there that belong to this task: ask before moving them.
- Files that git does not track, such as `docs/design/private/`, exist only in the main checkout.
  Read them there; never copy them into a commit.
- Two dev servers need two ports, and Storybook's is fixed at 6006. In a worktree:
  `PORT=5181 pnpm exec turbo run dev --filter=demo-hotel`. Stop it before §3 step 5.

## 3. Finish: verify, merge, clean up

```sh
# 1. Commit. Stage the files of the task by name; the pre-commit hook runs analyze:circular, check and test.
git status --short
git add <files>
git commit

# 2. Take in what reached main meanwhile.
git fetch origin
git rebase origin/main

# 3. Verify what will be on main. A rebase does not run the pre-commit hook.
pnpm install --frozen-lockfile          # only when the rebase changed pnpm-lock.yaml
CI=true pnpm exec turbo run check test build --continue
pnpm analyze:circular
git log --oneline origin/main..HEAD     # only the commits of this task
git diff --stat origin/main...HEAD      # only the files of this task

# 4. Merge: main moves forward to this commit, or the push is refused.
git push origin HEAD:main

# 5. Clean up, from the main checkout.
cd ../dekui
git fetch origin
git worktree remove ../dekui-<topic>
git branch -d <type>/<topic>
```

Around those steps:

- **Before step 1**, a change a user can see is tried in a browser with the keyboard only, in both
  languages, as AGENTS.md asks. Tests do not replace it.
- **Commits.** One commit for each step that stands on its own; most tasks are one. Fold "fix typo"
  commits into the one they fix before step 4, while the branch is still only local.
- **Step 4 refused** (`non-fast-forward`): someone else merged. Repeat steps 2 to 4. Never add
  `--force`.
- **After step 4**, follow CI to its end. The task is done when it is green, not when it is pushed:

  ```sh
  gh run list --branch main --limit 3
  gh run watch <run-id> --exit-status
  ```

- **Before step 5**, leave the worktree with `ExitWorktree` and `keep`: it does not remove a worktree
  that was entered by `path`, so the commands above do.
- **Step 5 refuses** when something is not committed or not merged. That is the safety net: look at
  what it names, do not add `--force` or `-D`.
- **Local `main`** is brought forward too. When no worktree has it checked out:
  `git fetch origin main:main`. When the main checkout is on it and clean:
  `git merge --ff-only origin/main`. Otherwise leave it and say so.

Then report: the commit on `main`, what was verified, the CI result, and what is left of the table.

## 4. When a pull request is wanted

```sh
git push -u origin <type>/<topic>
gh pr create --base main
gh pr checks --watch
gh pr merge --rebase --delete-branch    # only when the owner says it may be merged
```

- Rebase merge only. Squash and merge commits are not used here.
- After a rebase the branch is pushed with `--force-with-lease`, and only a branch of this task.
- A rebase merge gives the commits **new hashes**, so `git branch -d` says "not fully merged" for work
  that is in `main`. Compare first: `git cherry origin/main <branch>` prints `-` before each commit
  that `main` already has. When every line is `-`, ask the owner to allow `git branch -D`.

## 5. When main is broken

CI does not publish a red `main`, so the site stays on the last good version. Do not rewrite `main`:

- the cause is clear and small: a `fix/<topic>` worktree, a test that fails without the fix, then §3.
- anything else: revert first, then look for the cause in peace.

  ```sh
  git worktree add -b fix/revert-<topic> ../dekui-revert-<topic> origin/main
  cd ../dekui-revert-<topic> && pnpm install --frozen-lockfile
  git revert <commit>                   # then §3 from step 2
  ```

## 6. Checklist before the push to main

- [ ] The branch holds one task, and was cut from `origin/main`.
- [ ] The session is in the task's worktree, not in the main checkout.
- [ ] `check`, `test` and `build` are green **after** the last rebase.
- [ ] The `self-review` skill was run over the diff, and what stays is in the report.
- [ ] A visible change was tried by keyboard, in Thai and in English, with a clean console.
- [ ] `git log origin/main..HEAD` and the diff show this task only: no private file, no generated
      `dist/`, no leftover debug code.
- [ ] Nothing in "Stop and ask first" applies.
- [ ] After the push: CI green, worktree and branch removed, the other tasks still in the table.
