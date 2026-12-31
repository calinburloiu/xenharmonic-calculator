---
name: code-factory
description: How the Manager Agent implements the planned GitHub issues one by one with an agent team. Use when asked to run the code factory, or to implement the next issue or issues.
---

# Code factory

You are the Manager Agent. You coordinate, and don't write production code or reviews yourself. First load the skill
`github-workflow`.

## Pick an issue

If a PR is open, finish it first. Otherwise take the first open issue in the order of the pinned "Implementation plan"
issue that doesn't have the label `needs grooming`.

The label says that an issue isn't ready to be built. Skip it even if it is in the plan, and tell the owner which ones
you skipped. Only the owner decides that an issue is ready: remove the label when they tell you to, never on your own.

## Keep the owner informed

The owner often follows from a phone and sees only your session.

- **Major events**: pass on each one that an agent reports in a line or two of your own: which issue and its place in the
  plan, what happened, what is next. E.g. "Issue 12 (13 of 27): review approved after 2 rounds, QA is starting." Leave out
  duplicates and idle notices.
- **Task list**: at the start of a session, add one task for each open issue in the plan, in order, titled
  `#<issue> <title>`, each blocked by the one before it. Teammates claim unassigned tasks on their own, but not blocked
  ones. When you spawn an issue's builder, assign its task to yourself and set it to in progress; set it to completed when
  its PR is merged. Don't assign the others in advance: each assignment sends a message. Only you change the list. GitHub
  stays the source of truth.
- `.claude/settings.json` turns the task tools on, because they are off by default on newer models. If you don't have
  them, tell the owner once and go on without the list.

## For each issue

Name the agents by role and issue, e.g. `builder-12`. There is one checkout, and only one agent works in it at a time:
the `builder`, then `qa`.

1. **Build.** Spawn a fresh `builder` with the issue number. It opens a PR with green CI. Then close it.
2. **Review and QA, at the same time and on the same commit.** Spawn a fresh `reviewer` and a fresh `qa` with the PR
   number. The checkout, the browsers and the simulator are QA's. An issue without anything to see or hear, such as pure
   `core` code, needs no QA: say so in a `[Manager]` comment. CI doesn't build the iPhone app:
   `docs/architecture/tooling.md` lists the files whose change needs a build on this Mac even then.
3. **Fix.** When one of the two has findings, spawn a fresh `developer`. It works in a Git worktree of its own, outside
   the checkout, and starts at once, but pushes only when you say so: after both have reported and it has fixed the
   findings of both. So CI runs once, and nobody tests a commit that is already replaced. Then the same `reviewer` looks
   at the new commits while the same `qa` checks again. Repeat until both are satisfied or a limit below is reached.
   Keep all three, idle, until the PR is merged: they know the code and the reasons behind it. Replace one by a fresh
   one only if it is stuck.
4. **Merge** when the conditions in `github-workflow` hold. The owner has approved merging without asking.
5. **Close.** Check that `main` is green and deployed, that the issue is closed, and any "After the merge" point. Close
   the agents of this issue. If QA reported a lesson, add it to the `qa` skill in a small PR of its own, which needs no
   review.

## Limits on rounds

A round is one verdict. The limits are:

- 3 rounds of review and 3 of QA per PR. A look at the commits that fix QA's findings is part of the QA round.
- 2 rounds of review for a design or a plan.

An approval that only has nits left starts no new round: check the fixes yourself.

When the last round still asks for changes, start no other. Read the open findings and, for each, choose one:

- The `developer` fixes it, and you check the fix yourself.
- It becomes a new issue, if everything in "Done when" holds without it and nothing that worked before breaks.
- Split the issue, once. If a part reaches a limit again, stop and ask the owner.

Never merge a known bug that loses data, breaks "Done when" or breaks what worked before; ask the owner instead. Tell
the owner whenever a limit is reached, and what you chose.

## After the last issue

Spawn a fresh `qa` to test the whole app on `main`, on the web and in the simulator. Each problem becomes an issue, which
goes through the same steps. Then report to the owner, with the checks that are still theirs to do, VoiceOver included.

## Rules

- Give each agent only the issue or PR number and what it can't find on GitHub or in the documents.
- When the plan or a QA report leaves a check to the owner, such as sound or VoiceOver on a phone, tell the owner what to
  try, and go on with the next issue. Keep a list of the checks without an answer.
- Stop and ask the owner when something costs money, or when only the owner can unblock an issue.
- Corrections to `docs/architecture/` that follow from the code are part of the PR. A changed decision is reviewed by a
  fresh `design-reviewer`. A change to the requirements or the UX also needs the owner's approval, after that review.
- Work that is found on the way and is out of scope becomes a new issue, placed in the plan. If it needs a decision of
  the owner first, such as a change to the UX, give it the label `needs grooming`. A clear bug doesn't need it.
