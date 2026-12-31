# Architecture

How Xenharmonic Calculator is built. What it must do is in [`../requirements.md`](../requirements.md); how it looks and
behaves is in [`../ux/`](../ux/README.md).

A TypeScript web app without a server. The same code runs in browsers, as an offline PWA, and in a
[Capacitor](https://capacitorjs.com/) shell on the iPhone. The UI is made of Web Components with
[Lit](https://lit.dev/).

| Document | Read it when you work on |
| -------- | ------------------------ |
| [Domain core](domain.md) | Ratios, sizes, factorization, the To Ratio search, chords, number formats, limits |
| [UI and state](ui.md) | Components and their API, app state, tabs and history, sheets, keyboard, styles |
| [Platform](platform.md) | Clipboard, storage, links, the iOS project, adding Android |
| [Sound](sound.md) | Playback, timbre, the audio session on iOS |
| [Interval names](interval-names.md) | The names data file, lookup, search |
| [Tooling](tooling.md) | Commands, tests, lint, CI, deployment, testing the iPhone app |
| [Decisions](decisions.md) | Why it is like this, what was rejected, what is not verified yet |

## Layers

One npm package. The folders under `src/` are layers, and lint rules enforce who may import whom.

| Folder | Content | May import |
| ------ | ------- | ---------- |
| `core` | Domain logic, state types and their parsing. Pure TypeScript: no DOM, no packages | Nothing else |
| `platform` | `ports.ts`: interfaces. Everything else: their implementations for web and native | `core` |
| `ui` | Lit components. They get data by properties and services by context | `core`, `platform/ports.ts` |
| `app` | Entry point: creates the services and the store, `xc-app`, navigation | Everything |

`core` is also type-checked on its own without the DOM library, so that `document` or `navigator` don't compile there.

## Folders

```text
data/xen-wiki/        source data and the generated interval-names.json (CC BY-NC-SA)
dev/                  component page, for development only
docs/
ios/                  Xcode project created by Capacitor, committed
public/               icons, and a part of the service worker
scripts/              Node scripts in TypeScript, run directly with `node`: names, icons, screenshots
                      for the App Store; licenses.ts, which the build
                      uses; shell scripts for the iPhone app; pass-through-worker.js, which can take the place of the
                      service worker
src/
  core/               ratio.ts, interval-size.ts, ... with *.test.ts next to each file
    state/            app-state.ts, parse-state.ts
  platform/           ports.ts, local-storage-state.ts, web-clipboard.ts, web-audio-player.ts, ...
  ui/                 one file per component, xc-ratio.ts, with *.browser.test.ts; tokens.css, styles.ts, tabs.ts
  app/                main.ts, page.css, xc-app.ts, store.ts, save-changes.ts, navigation.ts, update.ts, ...
tests/
  e2e/                Playwright, against the built web app
  ios/                Maestro flows, against the app in a simulator
  qa/                 tools for QA: comparison with `main`, helpers for tests that a QA agent writes
  support/            fake services, shared by component tests and the component page; test helpers; site.ts, a server
                      for the tests of the service worker
index.html
capacitor.config.ts
```

## Data flow

```text
 user ──► component ──event──► tab ──xc-change(new slice)──► xc-app ──► Store ──► AppState
              ▲                                                           │          │ 300 ms
              └────────── properties (state slice) ◄──────────────────────┘          ▼
                                                                                StatePort
```

- One immutable `AppState` in one `Store`. It holds what the user typed, as text. Everything that can be computed from
  it is computed while rendering, with functions from `core`; no result is stored.
- Components don't know the store. A tab gets its slice of the state as a property and answers with a new slice.
- Services (clipboard, player, names) and the interval size unit reach nested components through Lit context.

## Targets

| Target | Build | Output | Published |
| ------ | ----- | ------ | --------- |
| Web | `vite build` | `dist/web` | <https://calinburloiu.github.io/xenharmonic-calculator/>, on every push to `main` |
| iPhone | `npm run ios:sync`, Xcode | `dist/native`, `ios/` | Simulator, and the owner's phone from Xcode |
| Android | Later, from the same native build | | |

The web build has the base path `/xenharmonic-calculator/` and a service worker. The native build has relative paths and
no service worker, which a WKWebView doesn't support for local files.
