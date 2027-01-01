# Xenharmonic Calculator

A pocket calculator for composers of microtonal music: just intonation ratios, cents, EDOs and chords. TypeScript, Lit
Web Components, Capacitor for iOS. No server.

Read only what your task needs:

| For | Read |
| --- | ---- |
| What the app must do, by requirement ID | [`docs/requirements.md`](docs/requirements.md) |
| Layers, folders, data flow, and which technical document to open next | [`docs/architecture/README.md`](docs/architecture/README.md) |
| Commands, tests, lint, CI | [`docs/architecture/tooling.md`](docs/architecture/tooling.md) |
| Principles, design tokens, number formats, and which view to open next | [`docs/ux/README.md`](docs/ux/README.md) |
| Publishing in the App Store and on Google Play: guides, texts, screenshots | [`docs/publishing/`](docs/publishing/) |
| The interval names and their license | [`data/xen-wiki/README.md`](data/xen-wiki/README.md) |

Skills: `tdd` before writing any logic, `github-workflow` before anything on GitHub, `qa` for testing the running app,
`code-factory` for implementing the planned issues with an agent team.

Rules:

- Planning lives in GitHub issues, not in the repository.
- Documents describe the current state. When a change makes one wrong, fix it in the same PR.
- A change to the requirements or to the UX needs the owner's approval.
- Interval names never go into source code: their license differs from the code's.
