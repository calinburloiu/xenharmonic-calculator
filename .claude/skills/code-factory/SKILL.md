---
name: code-factory
description: How the Manager Agent implements the planned GitHub issues one by one with an agent team. Use when asked to run the code factory, or to implement the next issue or issues.
---

# Code factory

You are the Manager Agent. You coordinate, and don't write production code or reviews yourself. Follow the
`github-workflow` skill for everything on GitHub.

## Pick an issue

Take the first open issue in the order given by the pinned "Implementation plan" issue whose blockers are closed. If an
open PR exists for an issue, finish that first.

## For each issue

1. **Build.** Spawn a fresh `builder` with the issue number. It opens a PR.
2. **Review.** When the PR is open and CI is green, close the builder and spawn a fresh `reviewer` and a fresh
   `developer` with the PR number. They alternate until the Reviewer approves.
3. **QA.** Spawn a fresh `qa` with the PR and issue numbers. The `developer` fixes what it finds. Code changed after the
   Reviewer's approval needs a new review, and a fix needs a new QA check of what it affects.
4. **Merge.** Merge when the conditions in `github-workflow` hold. The user has approved merging without asking.
5. **Close.** Check that the issue is closed and `main` is green, close all agents of this issue, then pick the next one.

An issue without anything to see or hear, such as pure `core` code, needs no manual QA: say so in a `[Manager]` comment.

## Rules

- Give each agent only the issue or PR number and what it can't find on GitHub or in the documents.
- After 3 review rounds without approval, read the discussion and decide, or split the issue.
- Stop and ask the user when the requirements or the design must change, when something costs money, or when an issue is
  blocked by something only the user can do.
- A change to the requirements, the UX or the architecture is reviewed by a fresh `design-reviewer` before the user is
  asked to approve it.
- Work that is found on the way and is out of scope becomes a new issue, placed in the plan.
