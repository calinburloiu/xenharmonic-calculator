# Tooling

## Versions

Checked together on 2026-12-28. Node 24 (Capacitor 9 requires it); npm with a committed lockfile.

| Package | Version | Note |
| ------- | ------- | ---- |
| `typescript` | 6.0.3 | Not 7: `typescript-eslint` 8.77 accepts only versions below 6.1 |
| `vite`, `vitest`, `@vitest/browser-playwright` | 8.4, 5.1, 5.1 | |
| `lit`, `@lit/context` | 3.3, 1.1 | |
| `@playwright/test`, `@axe-core/playwright` | 1.66, 4.14 | |
| `vite-plugin-pwa` | 2.0 | `npm audit` reports a moderate denial of service in its build-time dependency `minimatch`. It isn't shipped |
| `eslint`, `typescript-eslint`, `eslint-plugin-lit`, `eslint-plugin-wc`, `eslint-plugin-license-header` | 10.17, 8.77, 2.4, 3.1, 0.9 | |
| `prettier` | 3.10 | 120 columns, single quotes. Markdown is excluded: Prettier would pad the tables |
| `fast-check` | 5.0 | Import with `import * as fc` |
| `@capacitor/core`, `cli`, `ios`, `preferences` | 9.2, 9.2, 9.2, 9.0 | |
| `@fontsource-variable/archivo` | 6.0 | |

## Commands

| Command | What it does |
| ------- | ------------ |
| `npm run dev` | Dev server |
| `npm run check` | All that CI runs on a PR except the iOS build: lint, format, types, unit, browser, build, e2e |
| `npm run lint`, `npm run format` | ESLint; Prettier (writes) |
| `npm run typecheck` | `tsc` for everything, then for `core` without DOM types |
| `npm test` | Vitest: `core` project in Node, `browser` project in Chromium and WebKit |
| `npm run build`, `npm run e2e` | Web build; Playwright against `vite preview` |
| `npm run names` | Regenerates `interval-names.json` |
| `npm run ios:sync` | Native build and `cap sync ios` |
| `npm run ios:run` | `ios:sync`, `xcodebuild`, then install and launch in the simulator `xc-qa`, which it creates if needed |
| `npm run ios:test` | The Maestro flows on `xc-qa` |

## TypeScript

- Strict, with `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and `verbatimModuleSyntax`.
- Lit decorators need `experimentalDecorators: true` and `useDefineForClassFields: false`.
- Relative imports end in `.js`.
- `tsconfig.core.json` checks `src/core` with `lib: ["ES2023"]` and `types: []`.

## Lint

Layer boundaries use ESLint's own `no-restricted-imports` with one regular expression per folder:

| Folder | Forbidden import specifiers |
| ------ | --------------------------- |
| `core` | `^[^.]` (packages) and `/(ui\|platform\|app)/` |
| `platform` | `/(ui\|app)/` |
| `ui` | `^@capacitor/`, `/app/`, `/platform/(?!ports\.js$)` |

Test files are exempt. Don't replace this with `eslint-plugin-boundaries`: it can't resolve `.js` specifiers to `.ts`
files, and then it silently reports nothing.

Every TypeScript file in `src/`, `scripts/` and `tests/` starts with this header, which ESLint checks and can add.
ESLint ignores `data/`, because the interval names have another license: see
[Interval names](interval-names.md#license-boundary).

```ts
/*
 * Copyright 2026 Calin-Andrei Burloiu
 *
 *    Licensed under the Apache License, Version 2.0 (the "License");
 *    ... the full text, as in Microtonalist
 */
```

## Tests

| Level | Files | Covers |
| ----- | ----- | ------ |
| Unit | `src/core/**/*.test.ts`, `src/platform/**/*.test.ts` | All logic. Property tests with fast-check for laws: `a × b ÷ b = a`, normalized range, chord terms have gcd 1 |
| Component | `src/**/*.browser.test.ts` | One component in real browsers with fake services. `page.getByRole` finds elements through nested shadow roots |
| End to end | `tests/e2e/*.spec.ts` | One main path per tab, persistence after reload, history, offline, an axe scan of each tab in both themes |
| iPhone | `tests/ios/*.yaml` | What differs in the app: keyboard, paste, storage, safe areas |

- Follow the `tdd` skill. Name the requirement ID in the test title.
- Playwright projects: `chromium-phone`, `webkit-phone`, `chromium-desktop`. Headless WebKit always refuses the
  clipboard, so successful copy and paste is tested in Chromium, and the refusal in WebKit.

## PWA

`vite-plugin-pwa` with `generateSW`, `registerType: 'autoUpdate'` and `scope` and `start_url` set to `.`. The precache
includes `js, css, html, woff2, json, svg, png`; without `json` and `woff2` the app would be broken offline. A new
version installs in the background and reloads the page. Nothing is lost, because the state is saved. The plugin is
disabled in native mode, where `virtual:pwa-register` does nothing.

## CI

GitHub Actions. The repository is public, so standard runners are free, macOS included. Never use a label that ends in
`-xlarge`: larger runners are billed.

| Workflow | Trigger | Runner | Steps |
| -------- | ------- | ------ | ----- |
| `ci.yml`, job `check` | Every PR, push to `main` | `ubuntu-latest` | `npm ci`, `npx playwright install --with-deps chromium webkit`, `npm run check`; uploads the Playwright report on failure |
| `ci.yml`, job `deploy` | Push to `main`, after `check` | `ubuntu-latest` | Uploads `dist/web` with `upload-pages-artifact`, then `deploy-pages` |
| `ios.yml` | Push to `main`; PRs that change `ios/`, `capacitor.config.ts`, `package-lock.json`, `src/platform/` or the workflow; by hand | `xcode-27` | `npm ci`, `npm run ios:sync`, `xcodebuild` for the simulator with `CODE_SIGNING_ALLOWED=NO` |

- `deploy` needs `permissions: { pages: write, id-token: write }`, the environment `github-pages`, and once, in the
  repository settings, Pages with the source "GitHub Actions".
- The iOS job only builds. Maestro flows run on a Mac during QA.
- The default Xcode on `xcode-27` is 27.1. Any 27.x works; don't select a version.

## Testing the iPhone app

A QA agent uses [Maestro](https://docs.maestro.dev/) (Apache 2.0). It taps, types, asserts and takes screenshots.
`xcrun simctl` can't tap, but does the rest: create and boot a simulator, install, launch, screenshot, `pbcopy`.

- `scripts/maestro.sh` downloads Maestro 2.14.0 (334 MB) into `~/.cache/xenharmonic-calculator/`, checks its SHA-256
  (`8ec4d45b57d8fe1cabac5063fba93fe8badd1b0768a01918be2c192b28b96500`), and runs it. It sets
  `MAESTRO_CLI_NO_ANALYTICS=true`, and points `HOME` and Java's `user.home` to that folder, so that nothing lands
  outside it. It needs Java 17 or newer.
- Use only the simulator `xc-qa`, and shut it down at the end.

```yaml
appId: org.calinburloiu.xenharmoniccalculator
---
- launchApp
- assertVisible: "Numerator" # launchApp returns before the page is drawn
- tapOn: "Numerator"
- eraseText: 60
- inputText: "5"
- tapOn: "Done" # the bar above the keyboard
- tapOn: "Ratio menu"
- tapOn: "Invert"
- takeScreenshot: inverted
```

What to know:

- Selectors match accessible names, also inside shadow roots. They are regular expressions that must match the whole
  name: `Numerator` doesn't match `Increase numerator`; escape `\`, `+`, `(`, `.` and `^`.
- The minus sign in the app is `−` (U+2212).
- **The Paste bubble hangs Maestro**, coordinates included. It appears when the menu's Paste reads text from outside the
  app. So test the menu's Paste with text copied in the app, where there is no bubble. Test text from outside with
  `xcrun simctl pbcopy xc-qa`, a long press on a box, and the system's **Paste**.
- Give every run a time limit. After a hang, end the Maestro process that you started, its `xcodebuild` child, and the
  app (`simctl terminate`); an open bubble also blocks the next run.
- Look at the screenshots. An assertion passes on text that is present but badly laid out.
- Not testable here: the mute switch, real sound, phone calls, performance on a phone.
