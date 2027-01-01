# Tooling

## Versions

Checked together on 2026-12-28. Node 24.2 or newer (Capacitor 9 requires 24, and `import.meta.main` in
`scripts/licenses.ts` 24.2); npm with a committed lockfile.

| Package | Version | Note |
| ------- | ------- | ---- |
| `typescript` | 6.0.3 | Not 7: `typescript-eslint` 8.77 accepts only versions below 6.1 |
| `vite`, `vitest`, `@vitest/browser-playwright` | 8.4, 5.1, 5.1 | |
| `lit`, `@lit/context` | 3.3, 1.1 | |
| `@playwright/test`, `@axe-core/playwright` | 1.66, 4.14 | |
| `vite-plugin-pwa` | 2.0 | `npm audit` reports moderate problems in its build-time dependencies `glob` and `minimatch`. They aren't shipped |
| `@types/node` | 24 | For `scripts/` and the configuration files |
| `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-lit`, `eslint-plugin-wc`, `eslint-plugin-license-header` | 10.17, 10.0, 8.77, 2.4, 3.1, 0.9 | |
| `prettier` | 3.10 | 120 columns, single quotes. Markdown is excluded, because Prettier would pad the tables; so are `data/`, `docs/`, and `ios/`, which Capacitor and Xcode generate |
| `fast-check` | 5.0 | Import with `import * as fc`. `fc.assert` always returns a promise: await it. A predicate that uses `expect` needs a block body, because a returned assertion is taken for a promise. If a property can fail only for almost equal large numbers, pass `{ endOnFailure: true }`: shrinking them practically never ends, and Vitest's timeout can't stop it |
| `@capacitor/core`, `cli`, `ios`, `preferences` | 9.2, 9.2, 9.2, 9.0 | |
| `@fontsource-variable/archivo` | 6.0 | |

## Commands

| Command | What it does |
| ------- | ------------ |
| `npm run dev` | Dev server |
| `npm run dev`, then `/xenharmonic-calculator/dev/components.html` | [Component page](#component-page) |
| `npm run check` | All that CI runs on a PR: lint, format, types, unit, browser, build, e2e |
| `npm run check:static` | The part of `check` that runs nothing: lint, format, types |
| `npm run lint`, `npm run format` | ESLint; Prettier (writes) |
| `npm run typecheck` | `tsc` for everything, then for `core` without DOM types |
| `npm test` | Vitest: `core` project in Node, which has all unit tests, `browser` project in Chromium, WebKit and Firefox |
| `npm run build`, `npm run e2e` | Web build; Playwright against `vite preview`, which serves the last build, so run `build` first |
| `npm run qa` | Compares the app with `main` on many screens, takes overview images, and runs a QA agent's own tests: see the [`qa` skill](../../.claude/skills/qa/SKILL.md#web). Not part of `check` |
| `npm run names` | Regenerates `interval-names.json` |
| `npm run icons` | Regenerates the [icons](#icons) |
| `npm run ios:sync` | Native build, `cap sync ios`, and the check of the [licenses](#licenses-of-the-libraries) of its Swift packages |
| `npm run ios:run` | `ios:sync`, `xcodebuild`, then install and launch in the simulator `xc-qa`, which it creates (an iPhone 17e) and starts if needed. It opens no window: for that, `open -a DeviceHub`, which replaces the Simulator app in Xcode 27. Its sidebar has only simulators that were added there or chosen in Xcode before: if `xc-qa` is missing, choose it once as the run destination in Xcode |
| `npm run ios:test` | The Maestro flows on `xc-qa`, with the app that `ios:run` has installed. For one flow: `npm run ios:test -- <file>`. Results and screenshots are in `test-results/ios/` |
| `npm run ios:screenshots` | `ios:sync`, `xcodebuild`, then takes the [screenshots for the App Store](../publishing/ios.md#screenshots) in simulators that it creates and deletes |

The version in `package.json` is the one that About shows, in the menu. `MARKETING_VERSION` in the Xcode project, which the
App Store shows, has to be the same: `scripts/version.test.ts` checks it.

## TypeScript

- Strict, with `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and `verbatimModuleSyntax`.
- Lit decorators need `experimentalDecorators: true` and `useDefineForClassFields: false`.
- Relative imports end in `.ts`, with `allowImportingTsExtensions` and `noEmit`: Node runs `scripts/` directly, and it
  doesn't find `ratio.ts` for `ratio.js`.
- `include` has `src`, `scripts`, `tests`, `dev` and the configuration files. In a folder that isn't included, Vite
  compiles Lit's decorators in the wrong way, and the page fails to load.
- `tsconfig.core.json` checks `src/core` with `lib: ["ES2023"]` and `types: []`. It leaves out the tests, because Vitest
  brings the types of Node.

## Lint

Layer boundaries use ESLint's own `no-restricted-imports` with one regular expression per folder:

| Folder | Forbidden import specifiers |
| ------ | --------------------------- |
| `core` | `^[^.]` (packages) and `/(ui\|platform\|app\|dev\|tests)(/\|$)` |
| `platform` | `/(ui\|app\|dev\|tests)(/\|$)` |
| `ui` | `^@capacitor/`, `/(app\|dev\|tests)(/\|$)`, `/platform(/(?!ports\.ts$)\|$)` |
| `app` | `/(dev\|tests)(/\|$)` |

Test files are exempt. The rule ignores `import()`, so `no-restricted-syntax` forbids it in `core`, `platform` and `ui`,
also as a type (`import('./x.ts').X`). Only `app` needs it, with a literal specifier that isn't in `dev/` or `tests/`.
Don't replace this with `eslint-plugin-boundaries`: when it can't resolve a specifier, it silently reports nothing.

Every TypeScript file in `src/`, `scripts/`, `tests/` and `dev/` starts with this header, which ESLint checks and can
add. ESLint ignores what `.gitignore` lists; `data/`, because the interval names have another license (see
[Interval names](interval-names.md#license-boundary)); and `ios/`, because Capacitor and Xcode generate it.

```ts
/*
 * Copyright 2026 Călin-Andrei Burloiu
 *
 *    Licensed under the Apache License, Version 2.0 (the "License");
 *    ... the full text, as in Microtonalist
 */
```

## Tests

| Level | Files | Covers |
| ----- | ----- | ------ |
| Unit | `src/{core,platform,app}/**/*.test.ts` and `scripts/**/*.test.ts`, without `*.browser.test.ts` | All logic that doesn't need a browser. Property tests with fast-check for laws: `a × b ÷ b = a`, normalized range, chord terms have gcd 1 |
| Component | `src/**/*.browser.test.ts` | One component in real browsers with fake services. `page.getByRole` finds elements through nested shadow roots |
| End to end | `tests/e2e/*.spec.ts` | One main path per tab, persistence after reload, history, offline, an axe scan of each tab in both themes |
| QA | `tests/qa/` | Not a level of its own: tools for the [`qa` skill](../../.claude/skills/qa/SKILL.md#web), which `check` and CI don't run |
| iPhone | `tests/ios/*.yaml` | What differs in the app: keyboard, paste, storage, safe areas |

- Follow the `tdd` skill. Name the requirement ID in the test title.
- Playwright projects: `chromium-phone`, `webkit-phone`, `chromium-desktop`, `firefox-desktop`. All run the same tests.
  Playwright can't emulate a phone in Firefox. Edge has the engine of Chrome and isn't tested separately.
- End-to-end tests run with reduced motion, because a click can miss its button while a sheet slides in. A test about
  motion sets `reducedMotion: 'no-preference'` itself.
- **Only CI records traces**, of tests that fail. In WebKit on a Mac, a whole run with traces leaves some 20 GB in the
  kernel until the next restart. For a trace here, run one test: `npx playwright test --trace on -g "<title>"`.
- **WebKit's mouse can miss.** On a Mac, Playwright 1.66.1 sent every click in WebKit to a wrong place, also on a page
  with only a link. Touch works. So end-to-end tests use `press` from `tests/e2e/fixtures.ts`, which taps on the phone
  projects and clicks on the others, and component tests call `click()` of the element, not of the locator.
- What is in the slot of `xc-sheet` isn't inside its dialog for a chained locator such as
  `getByRole('dialog').getByRole('button')`. Look for it on the page. In WebKit, a locator of Vitest also finds it while
  the sheet is closed. The same goes for the slot of `xc-result-ratio`: **Normalize** isn't found in the group `Result`.
- `toHaveFocus` of Vitest stops at the outermost shadow root; use `focusedElement()` from `tests/support/focus.ts`.
  Don't call `history.back()` in a component test: if the entry is missing, it closes the page of the test runner.
- A component test that measures text has to load the font of the app and set it, as `xc-ratio.browser.test.ts` does. The
  default fonts of Linux, in CI, are wider than those of a Mac.
- **Where text has little room, a test can pass on a Mac and fail in CI**: Chromium on Linux draws the same font a little
  wider. So check such a layout with `alsoWithWiderText`, from `tests/support/wider-text.ts`. On a Mac it
  measures twice, the second time with each character 0.2 px wider. `xc-ratio-row.browser.test.ts` shows how.
- **A component test that compares positions in a sheet first ends its slide-in**, with `finish()` of its animations, as
  `xc-settings-sheet.browser.test.ts` does. Until then, WebKit moves the sheet on between two calls of
  `getBoundingClientRect()`, so boxes that are in one line seem not to be.
- **In end-to-end tests, a sound goes on until something stops it**, because the `test` of `tests/e2e/fixtures.ts`
  changes Web Audio in the page. Otherwise a slow test could miss the sound, which ends after some seconds, or after 3 s
  in Firefox in CI: there is no audio output there, so its context never runs. To see that on a Mac, set the Firefox
  preference `media.cubeb.force_null_context`. That a sound ends is a matter for the tests of `WebAudioPlayer`.
- **`♯` and `♭` are about twice as wide on Linux as on a Mac.** Our font doesn't have them, so they come from a font of
  the system. Where a note has little room, call `widenAccidentals`, from `tests/support/wide-accidentals.ts`, before
  measuring.
- An end-to-end test that measures text first calls `fontsLoaded`, from `tests/e2e/fixtures.ts`, once the text is there.
  Until the font is loaded, the text has another font, which is wider.
- Headless WebKit always refuses to read the clipboard, so copy and paste is tested in Chromium and Firefox, and the
  refusal in WebKit. Call `grantPermissions` for the clipboard only in Chromium, which needs it: Firefox knows neither
  `clipboard-read` nor `clipboard-write`, WebKit doesn't know `clipboard-write`, and an unknown permission throws.
- The axe scan uses the tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` and `wcag22aa` (`GEN-1`); without the last one
  it skips the size of touch targets. It finds only part of the problems. QA checks by hand: the order and visibility of
  the focus, a focused box hidden behind a pinned result, and text at 200%. To scan another tab or another state of one,
  add a line to `VIEWS` in `tests/e2e/accessibility.spec.ts`, and for a sheet, to `SHEETS`. axe can't match the name of a
  button that shows a fraction, so list such buttons there; only the rule about names leaves them out.
- `npm run qa` covers only what is in `AREAS` in `tests/qa/screens.ts`. An issue that adds a tab or a sheet adds it
  there.

## Browsers

`PLT-2` asks for the current versions of Safari, Chrome, Edge and Firefox. `build.target` is
`baseline-widely-available`, Vite's default, written out in `vite.config.ts`. In Vite 8 that means Chrome and Edge 111,
Firefox 114, and Safari and iOS 16.4. The margin is for the iPhone app, which runs in the web view of the installed iOS:
its deployment target is 16.4, too.

The target only translates syntax. It doesn't add missing browser APIs or CSS, so check that a new one exists in Safari
16.4 and in Firefox. Two that can't be used: `:host-context()` works only in Chromium, and style container queries don't
exist in Safari 16.4.

## Component page

`dev/components.html` shows components in every state of their sketch, before a tab uses them. QA compares it with
`docs/ux/sketches/`.

- One file per component, `dev/xc-ratio.ts`, with a list of states: a title, a width and a Lit template, and where it
  matters the unit or an open keyboard. The widths are those where the layout changes, e.g. 114, 260 and 390 px, because
  components follow their own width and not the window's. `#xc-ratio` in the address shows one component, no hash shows
  all.
- It uses the fake services of the component tests, in `tests/support/`. The theme follows the system, as in the app.
- Its fields can be typed into and stepped: the page gives each component the value that it asks for. The other
  properties of a state, such as its error, stay.
- **It is not in the production build.** Vite builds only what `index.html` reaches, and nothing links from there to
  `dev/`. ESLint forbids importing `dev/` or `tests/` from `src/`. The dev server serves the page without configuration.
- `tsc`, ESLint and Prettier cover `dev/`. It has no tests of its own, but an end-to-end test
  checks that the build leaves it out.
- An issue that adds a component adds its states in the same PR.

## PWA

`vite-plugin-pwa` generates the manifest, whose values are in [App icon](../ux/app-icon.md#manifest), and with Workbox
the service worker `sw.js`. Both are configured in `vite.config.ts`. The native build has neither.

- **At the first visit**, once the app is shown, the worker downloads all files of the build into a cache, some 530 KB.
  From then on, the app starts from there and doesn't ask the network. `json` and `woff2` have to be in `globPatterns`,
  or the names and the font are missing offline.
- `start_url` and `scope` are `.`, and the worker only serves what is under `/xenharmonic-calculator/`. The host is
  shared, so the name of its cache starts with `xenharmonic-calculator`, too.
- **A new version** is found when the app is opened, and is downloaded in the background. It then takes over all open
  windows, but these keep running the old code. `src/app/update.ts` reloads each one only while it is hidden, because a
  reload closes the keyboard and stops the sound. It doesn't reload if something would be lost:
  - a sheet is open, or a component has an element with `data-unsaved`, such as Undo in Chord. **Set `data-unsaved`
    in every component that keeps something the user typed and that isn't in the state.**
  - what is stored isn't what the window shows, because storage is refused or because another window has saved since.

  Such a window gets the new version with its next launch or reload.
- It listens to the browser's own `controllerchange` and not to `registerSW` of the plugin, which needs another library,
  and hears of a new version only after the page has registered the worker.
- **A version is installed as a whole or not at all.** If a file is missing, breaks off, or isn't the one of this build,
  the old version goes on, and the next visit tries again. GitHub Pages lets browsers and its own servers keep files for
  10 minutes. Browsers ask for `sw.js` itself every time, but the page that comes with it may still be the old one, whose
  script no longer exists. So the worker has a hash of every file (`integrity`), except of `manifest.webmanifest`, which
  the plugin adds later. An old one can stay until the manifest changes again: at worst an old name or icon.
- **A page that loads while a new version takes over** has the old `index.html`, but its script is gone. An inline script
  in `index.html` then reloads it:
  - It reacts only to files in `assets/`, and only until the app has started. So neither what a browser extension adds,
    nor anything that fails while the app is in use, reloads the page.
  - It reloads at most once for each file: a mark with the file's address stays in `sessionStorage` until the tab is
    closed, so there can't be a loop. The next version has files with other names, so a later takeover in the same tab
    is no problem.
  - Without a worker, as in the iPhone app, or where storage is refused, it doesn't reload.
  - A content security policy, if the site ever gets one, has to allow this script by its hash.
- **The worker answers `licenses.html` with the app.** Older versions had this page, and a window that still runs one links
  to it, also after the new version has taken over. The installed web app shows it in place of itself, where a 404 would
  have no way back. `navigateFallback` can go once nobody has such a version anymore.
- `public/sw-cache-errors.js` is a part of the worker. Without it, Firefox installs a version whose download broke off.
- `tests/e2e/offline.spec.ts` tests all this with the site as it was built, on a server that can deploy, fail and go away
  (`tests/support/site.ts`). To try it by hand, also in the simulator's Safari: `npm run build`, then
  `node tests/support/site.ts 4185`. To deploy a new version, stop it, and start it again with a name for the version at
  the end. The page then has that name in `data-version` of `<html>`. Without the server, the app is offline.
- **`vite preview` serves another `sw.js`**, `scripts/pass-through-worker.js`, which does nothing. Otherwise a browser that
  keeps its data, such as Safari in the simulator, would show an old build at first. So `npm run e2e` and `npm run qa`
  always test the files on disk. The dev server has no worker at all.

### If a bad version is deployed

Browsers look for a new `sw.js` whenever the app is opened, also if its page doesn't work anymore. So usually it is
enough to fix the bug, or to revert the commit, and to deploy. Users get it with the second launch after that. Two
things to mind:

- **Don't go back to an older version of the [stored data](ui.md#stored-data)**: old code ignores newer data, and then
  saves over it. Keep `parse-state.ts` as it is when you revert.
- **Never delete or rename `sw.js`.** Without it, browsers keep the worker that they have, and the old app with it.

If the worker itself is wrong, or the site shouldn't have one anymore, deploy the one that does nothing in its place:

1. In `package.json`, change `build`:

   ```json
   "build": "vite build && cp scripts/pass-through-worker.js dist/web/sw.js"
   ```

2. Run `npm run build`, then `npm run e2e -- offline.spec.ts`. The tests that need the real worker are skipped, and
   nothing fails.
3. Open a PR and merge it. No test has to change for CI to deploy it.
4. Once the real worker is repaired, restore `build`. The tests then run again by themselves.

It deletes our cache, but nothing of the other sites on this host, and everything comes from the network again. While
the site has the real worker, an end-to-end test checks that this one can take over. Don't use `selfDestroying` of the
plugin: it deletes the caches of the whole host, and reloads windows that are in use.

## Licenses of the libraries

Both apps show the names, the copyrights and the license texts of everything of others that they ship, in the menu under
[Credits and licenses](../ux/toolbar.md#credits-and-licenses). `licensesPlugin` in `vite.config.ts` collects them in each
build, with `scripts/licenses.ts`, from the installed packages. Before them it puts the license of the app itself, from
`LICENSE.txt`.

- **`xc-licenses-sheet` imports them from `virtual:licenses`**, a module that the plugin makes, so they are in the script
  of the app, about 7 kB compressed. Never import a license file of a package, such as `lit/LICENSE?raw`: the check below
  would take the text for the library itself. For the same reason, the name of the module doesn't start with the usual
  `\0`.
- **Each app has only those of what it contains**, the iPhone app also those of its Swift part. They have no dates,
  versions or paths: each change of them is a new version for all users.
- **`LIBRARIES` in `scripts/licenses.ts` lists what is shipped.** The build fails if it ships anything that isn't in the
  list, if something in the list is no longer shipped, or if a library has no license text. What is shipped comes from
  the build itself:

  | Part | Found in |
  | ---- | -------- |
  | Web files of both apps | The modules of the bundle, the source files of its assets, and `@import` of a package in our styles |
  | Service worker | The source map of `sw.js`, which is deleted afterwards |
  | Swift part of the iPhone app | `ios/App/CapApp-SPM/Package.swift` and the packages that it needs, at the end of `npm run ios:sync`: only `cap sync` brings it up to date |

- **Two cases get past the check**, and we have neither today: a style of a package that imports the style of another
  package, and a small file of a package that `url()` in our styles names, because Vite inlines it. Before one is
  added, `licensesPlugin` has to learn to find it: just adding the package to the list fails as no longer shipped.
- **When a build fails because of a new library**, look at its license first. If it allows what we do, add the library
  to the list. The text is what `LICENSE` and `NOTICE` in the folder of the package say. If there is no such file,
  `license` in the list names another one.
- Build tools add code of their own, which counts, too: Vite, and helpers of Oxc. Each helper is listed on its own,
  because their licenses differ: the one for Lit's decorators comes from TypeScript, under the Apache License.
- The npm package of Capacitor for iOS also contains code of Apache Cordova. It isn't in our app, because only a plugin
  that needs the product `Cordova` brings it in. The check would report it.
- CI checks the web files of both apps. Only the Swift part of the iPhone app has to wait for `npm run ios:run`.

## Icons

`npm run icons` draws [`app-icon.svg`](../ux/app-icon.md) with Playwright's Chromium in 180, 192 and 512 px into
`public/` and in 1024 px into the iOS asset catalog, and copies `favicon.svg`. The PNG files have no alpha channel. They
are committed, so a build doesn't need a browser.

## CI

GitHub Actions. The repository is public, so standard runners are free. Never use a label that ends in `-xlarge`:
larger runners are billed.

| Workflow | Trigger | Runner | Steps |
| -------- | ------- | ------ | ----- |
| `ci.yml` | Every PR, push to `main` | `ubuntu-latest` | The jobs below |

The jobs of `ci.yml` do the same as `npm run check`, and build the web files of the iPhone app, in parallel, in about
3 minutes:

| Job | After | What it does |
| --- | ----- | ------------ |
| `build` | | `npm run build`, and uploads `dist/web` with `upload-pages-artifact`. Also `vite build --mode native`, only to see that it works and that its [licenses](#licenses-of-the-libraries) are complete |
| `test` | | `npm run check:static`, `npm test`: the `core` project on the runner, the `browser` project in Playwright's image |
| `e2e`, 6 parts | `build` | `npm run e2e` with the site that `build` has uploaded: one part for each Chromium project, two for WebKit and for Firefox, which are slower. If a test fails, uploads the Playwright report with its traces as `playwright-report-<project>-<part>` |
| `check` | all above | Fails unless every one of them has succeeded, also if one was skipped or cancelled. This is the job to wait for. It appears only when the others have ended, so a missing `check` means: not finished |
| `deploy`, only on `main` | `build`, `check` | `deploy-pages`, which publishes what `build` has uploaded and `e2e` has tested |

- **A command added to `npm run check` has to be added to `ci.yml`, too**, unless it is part of `check:static`.
- When a part gets slow, split its project into more parts: change `parts` in all its lines of the matrix and add lines.
  `fullyParallel` in `playwright.config.ts` lets Playwright split the tests of one file. More than the default of
  2 workers in a part doesn't help: 4 took about as long.
- **The browsers come from Playwright's container image**, which `scripts/playwright-image.sh` downloads and in which it
  runs the `browser` project of `npm test` and `npm run e2e`. It takes the version from the installed
  `@playwright/test`, so the two can't differ. The image has the same Ubuntu as `ubuntu-latest`, 26.04. The download
  takes about 20 s. If it hangs, it is stopped after 1 minute, and a second try, of at most 2 minutes, continues with
  what is there. Don't go back to `playwright install --with-deps`: it takes twice as long, and often hung while it
  fetched Ubuntu packages.
- **The image has its own version of Node**, which can differ from the 24 of `setup-node` and change with an update of
  Playwright. So only what needs a browser runs in it. A new project in `vite.config.ts` needs its own line in `ci.yml`,
  because `test` names each project.
- **After a failure**, on `main` too, use "Re-run failed jobs". It takes the site from the attempt that built it, whose
  artifact expires after 1 day; after that, use "Re-run all jobs", which deletes the old artifact. Re-running only
  `build` keeps it, and `deploy-pages` refuses two of the same name, so the name has the number of the attempt.
- `deploy` needs `permissions: { pages: write, id-token: write }`, the environment `github-pages`, and once, in the
  repository settings, Pages with the source "GitHub Actions".
- Every job has `timeout-minutes`, far above its usual time, so that a hanging test fails.
- **CI doesn't build the iPhone app**, only its web files. The rest happens on a Mac, with `npm run ios:run`: during QA,
  and before the merge of any PR that changes `ios/`, `capacitor.config.ts`, `package.json`, `package-lock.json`,
  `scripts/ios.sh`, `scripts/licenses.ts`, `src/app/main.ts`, `src/platform/` or `vite.config.ts`, also if it needs no
  QA.

## Testing the iPhone app

A QA agent uses [Maestro](https://docs.maestro.dev/) (Apache 2.0). It taps, types, asserts and takes screenshots.
`xcrun simctl` can't tap, but does the rest: create and boot a simulator, install, launch, screenshot, `pbcopy`.

- `scripts/maestro.sh` downloads Maestro 2.14.0 (334 MB) into `~/.cache/xenharmonic-calculator/`, checks its SHA-256
  (`8ec4d45b57d8fe1cabac5063fba93fe8badd1b0768a01918be2c192b28b96500`), and runs it. It sets
  `MAESTRO_CLI_NO_ANALYTICS=true`, and points `HOME` and Java's `user.home` to that folder, so that nothing lands
  outside it. It needs Java 17 or newer.
- Use only the simulator `xc-qa`, and shut it down at the end: `xcrun simctl shutdown xc-qa`.
- For other Maestro commands: `scripts/maestro.sh --device <id> hierarchy`, for example, which prints what selectors can
  match. The ID is in `xcrun simctl list devices`.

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
- The heading and the link to a tab have the same name. To tell them apart, use `childOf: { text: "banner" }` or
  `childOf: { text: "Tabs, navigation" }`. On a phone on its side, the tabs are in the banner, too.
- Maestro's typing hides the on-screen keyboard for a moment, so a tap right after it can miss. In the flows in
  `tests/ios/`, put `- runFlow: shared/after-typing.yaml` between them, which waits.
- `setOrientation` turns the phone, and it stays so for the next flow: turn it back at the end. For the text size and
  the theme: `xcrun simctl ui xc-qa content_size <size>` and `appearance dark`.
- **The Paste bubble hangs Maestro**, coordinates included. It appears when the menu's Paste reads text from outside the
  app. So test the menu's Paste with text copied in the app, where there is no bubble. Test text from outside with
  `xcrun simctl pbcopy xc-qa`, a long press on a box, and the system's **Paste**.
- If `pbcopy` changes nothing (`xcrun simctl pbpaste xc-qa` shows the old text), copy the text in mobile Safari, on a
  small page of your own with a button that calls `navigator.clipboard.writeText`.
- **To tap the bubble or beside it**: let the flow end, after the tap on Paste, with an `evalScript` that runs for some
  seconds. Meanwhile, send the tap to Maestro's driver, whose port is in `lsof -nP -iTCP -sTCP:LISTEN` under `maestro-d`:
  `curl -m 3 localhost:<port>/touch -H 'Content-Type: application/json' -d '{"x":199,"y":516}'`, in points. Take
  screenshots with `xcrun simctl io xc-qa screenshot <file>`.
- Give every run a time limit. After a hang, end the Maestro process that you started, its `xcodebuild` child, and the
  app (`simctl terminate`); an open bubble also blocks the next run.
- Look at the screenshots. An assertion passes on text that is present but badly laid out.
- Not testable here: the mute switch, real sound, phone calls, performance on a phone.
