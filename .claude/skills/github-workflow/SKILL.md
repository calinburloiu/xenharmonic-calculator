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

## Branches and PRs

- Branch: `<issue number>-<short-slug>`, e.g. `12-chord-ratio`, from an up-to-date `main`.
- If the previous PR is not merged yet, branch from its branch and set that branch as the base of the PR (a stacked PR).
  When the lower PR is merged, rebase onto `main` and change the base to `main`.
- One issue per PR. The PR body says what changed and how it was tested, and has `Closes #<issue>`.
- A PR that turns out too big to review comfortably goes back to the Manager, who splits the issue.

## Reviews

GitHub doesn't let an account approve or request changes on its own PR. So submit reviews as comments
(`event: COMMENT`), with inline comments on the relevant lines, and end with exactly one verdict line:

- `[Reviewer] Verdict: approved` or `[Reviewer] Verdict: changes requested`
- `[QA] Verdict: passed` or `[QA] Verdict: failed`

A verdict is valid only for the commit it was given on, so name that commit in the review.

Answer every inline comment in its thread: with the commit that fixes it, or with the reason not to change the code. The
agent who opened a thread resolves it.

## Merging

Only the Manager merges, by squash, once all of these hold for the latest commit: CI is green, the Reviewer approved,
QA passed, and no thread is unresolved.
