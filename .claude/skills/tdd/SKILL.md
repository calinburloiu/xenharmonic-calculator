---
name: tdd
description: The strict red/green/refactor cycle that all logic in this repository follows. Use before writing or changing any logic, including bug fixes and review fixes.
---

# Test Driven Development

Work in small cycles, one behavior at a time:

1. **Red.** Write failing tests first. If the compiler requires it, create the thinnest possible stub to get them to
   compile. A stub may leave constructor parameters unused; that warning is allowed until green. Everything else must
   compile. Then run the tests and confirm they fail for the right reason. A compile error is not the right reason:
   iterate until the code compiles.
2. **Green.** Write only enough production code to make the tests pass, no more.
3. **Refactor.** Once green, refactor the structure and naming freely, keeping the suite green throughout.

Never:

- write logic without a preceding failing test,
- commit red production code,
- mix refactoring with behavioral changes.

Configuration, styles, static markup and generated files aren't logic. Don't write tests that only repeat them: their
check is the "Done when" of the issue, automated where that makes sense, for example with an end-to-end test.

A bug fix starts with a test that reproduces the bug. Name the requirement ID in the test when it checks one, e.g.
`describe('chord ratio (CHD-4)')`.
