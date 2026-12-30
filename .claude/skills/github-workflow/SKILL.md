---
name: github-workflow
description: Conventions for branches, commits, pull requests, review comments and verdicts on GitHub. Use before pushing, opening a PR, or writing or answering any comment.
---

# GitHub workflow

GitHub is the source of truth for planning (issues) and code discussion (PRs). Messages between agents only carry
control information, such as "PR #12 is ready for review".

## Identity

All agents post from the owner's account. Start every issue comment, PR comment and review with your role:
`[Manager]`, `[Builder]`, `[Reviewer]`, `[Developer]` or `[QA]`; for design work `[Architect]`, `[UX Designer]` or
`[Design Reviewer: <area>]`.

## Reporting to the Manager

The owner sees only the Manager's session, often on a phone. So send the Manager a message when a major event happens,
not only at the end:

- You finished: the PR is open, the verdict is given, the findings are addressed.
- You are blocked, or need a decision.
- You found something that changes the plan, the design or another issue.
- Your approach failed and you are taking another one.

Don't report the rest: starting, single commits, test runs, partial progress. Begin with one sentence that makes sense on
its own, e.g. "Builder, issue 12: PR #34 is open and CI is green."

The Manager gives you your work. Don't claim or change tasks in the shared task list, even if they are unassigned.

## Background commands

- Wait for CI with `gh pr view <number> --json statusCheckRollup,headRefOid`, in a loop with an end.
- Never write a command that reads "the newest" file of the tasks folder: that can be its own output, which then grows
  until the disk is full. Name the file of the task you mean.
- Stop your background commands before you report that you are done.

## Branches and PRs

- Branch: `<issue number>-<short-slug>`, e.g. `12-chord-ratio`, from an up-to-date `main`.
- Stacked PR, only when the Manager says so because the previous PR can't be merged yet: branch from its branch and set
  that branch as the base. After the lower PR is merged by squash, run
  `git rebase --onto origin/main <lower branch> <your branch>` and change the base to `main`. A plain rebase would replay
  the lower PR's commits.
- One issue per PR. The PR body says what changed and how it was tested, and has `Closes #<issue>`.
- A PR that turns out too big to review comfortably goes back to the Manager, who splits the issue.

## Reviews

GitHub doesn't let an account approve or request changes on its own PR. So submit reviews as comments
(`event: COMMENT`), with inline comments on the relevant lines, and end with exactly one verdict line:

- `[Reviewer] Verdict: approved` or `[Reviewer] Verdict: changes requested`
- `[QA] Verdict: passed` or `[QA] Verdict: failed`

A verdict names the commit it was given on. After new commits, the Reviewer looks at those commits only and gives a new
verdict. QA repeats only what they could have affected; if that is nothing, the Manager says so in a comment.

Answer every inline comment in its thread, and every numbered QA problem by its number: with the commit that fixes it, or
with the reason not to change the code. The agent who opened a thread resolves it.

## Merging

Only the Manager merges, by squash, once all of these hold for the latest commit: CI is green, the Reviewer approved,
no thread is unresolved, and QA passed or the Manager's comment says that no QA is needed. If the PR changes a file that
only a build of the iPhone app can check (`docs/architecture/tooling.md`, "CI", lists them), QA or the Manager has also
run `npm run ios:run` on a Mac, and said so on the PR.

Rounds are limited (see `code-factory`). After an approval with only nits left, or once a limit is reached, the Manager
checks the last commits itself, resolves the threads that are left, and says in a `[Manager]` comment what it checked and
which findings became issues. That comment takes the place of the missing verdict.

The Manager's PRs that only add lessons to the `qa` skill need just green CI, and close no issue.
