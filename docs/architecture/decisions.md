# Decisions

Taken in December 2026. The first group was set by the project owner.

## Set by the owner

| Decision | Reason | Rejected |
| -------- | ------ | -------- |
| TypeScript and Lit | Standard Web Components, small, little to learn | React |
| One package with layers `core`, `platform`, `ui`, `app` | Small app; lint is enough to keep the borders | A monorepo of packages |
| Capacitor 9 for iOS | One code base, Android later with little work | Native apps, Rust |
| `bigint` ratios | Exact at any size | Doubles, a big number library |
| Web Audio with a synthesized timbre | Rich harmonics, nothing to download | Samples |
| GitHub Pages, hash URLs, offline PWA | Free, no server | |

## Domain

| Decision | Reason | Rejected |
| -------- | ------ | -------- |
| Inputs of at most 60 digits, exponent to ±999 | Covers the known commas. The largest result, 59,940 digits, stays under WebKit's `bigint` limit, so no "too large" state is needed and results are always exact | No limit: WebKit throws above about 315,000 digits. 1,000 digits: needs an overflow state |
| Plain functions on `{ numerator, denominator }` | Easy to test and to put in state | A class hierarchy like Microtonalist's: this app computes only with ratios |
| Factorization by trial division up to 1,000,000 | Milliseconds, and always the same answer | Pollard's rho: more code, and unpredictable time for numbers nobody has |
| To Ratio lists all products of the allowed primes and walks two indexes over them | Complete, and at most 16 ms | Continued fractions: they can't be restricted to primes. A Web Worker: not needed |
| Simplest = smallest numerator × denominator | Tenney height, the usual measure in just intonation | Sum, or largest number |
| Maximum 128, primes 2 to 13, ±15¢ | 3 to 16 results between 0 and 1200¢ (8 on average) | Maximum 1000: 42 results for 400¢, most of them of little use |

## UI and platform

| Decision | Reason | Rejected |
| -------- | ------ | -------- |
| One small `Store`, state down, events up | The whole state is one small object | Redux-like libraries; signals: `@lit-labs/signals` is still experimental |
| The state keeps the typed text | Invalid input stays visible and survives a restart | Storing parsed values |
| No router, a sheet is a history entry | Four fixed tabs | A router library; sheets that Back ignores |
| `visualViewport` for the keyboard | The same code works in Safari and in the app | `@capacitor/keyboard`: app only |
| `navigator.clipboard` on iOS too | One tap on a bubble; one implementation | `@capacitor/clipboard`: a system alert, and it reports a refusal as an empty clipboard |
| `@capacitor/preferences` on iOS | iOS may delete a web view's `localStorage` | `localStorage` everywhere |
| `navigator.audioSession` for the mute switch | Works in Safari and in the app | Native code that sets `AVAudioSession`: app only |
| Archivo from npm, 100 KB | No font tools and no binaries in the repository | A 34 KB subset of our own |
| Names as a separate file, loaded at startup | Its license, CC BY-NC-SA, must not mix with the code's (`NAME-5`) | Importing the JSON into the bundle |

## Tooling

| Decision | Reason | Rejected |
| -------- | ------ | -------- |
| TypeScript 6.0 | `typescript-eslint` doesn't accept 7 yet. Move when it does | TypeScript 7 without typed lint rules |
| Component tests in real browsers | Shadow DOM, `<dialog>`, focus and Web Audio are real, and it is fast: 9 tests in 1 s | jsdom, happy-dom |
| ESLint's `no-restricted-imports` for the layers | Works without resolving files | `eslint-plugin-boundaries`: silently found nothing in a test |
| Maestro for the iPhone app | Finds elements in shadow DOM by accessible name, with short YAML flows | Appium with XCUITest: more setup. It is the fallback, and was not tried |
| iOS build in CI, without UI tests | Free for public repositories, and catches broken native builds | Maestro in CI: slow; QA runs it locally |

## Verified

On 2026-12-28 with throwaway code, on macOS 26 with Xcode 27.3, a simulator with iOS 27.3, and the versions in
[Tooling](tooling.md#versions).

- Vite, Lit and Capacitor 9.2.1 build for the simulator in 16 s and run. State survives a restart through
  `@capacitor/preferences`.
- Maestro 2.14.0 taps, types into, and asserts on Lit components in nested shadow roots in the app; a flow also ran in
  mobile Safari. Closing the keyboard, a `<dialog>`, and the system's paste work. The Paste bubble hangs it.
- Clipboard in the app: copy, paste of the app's own text without a prompt, and the bubble for other text, both accepted
  and dismissed.
- `navigator.audioSession.type = 'playback'` is accepted in the app, and the audio context runs.
- The keyboard layout, in the app and in mobile Safari.
- Vitest browser tests of nested Lit components with fake services, in Chromium and WebKit.
- The web build under its base path works offline in Chromium and WebKit, with the names as a separate file. The app in
  the simulator loads that file from its bundle.
- History and sheets as described in [UI and state](ui.md#tabs-history-and-sheets), in Chromium and WebKit.
- The algorithms for sizes, normalizing and chord ratios, with 20,000 random cases each, and the timings in
  [Domain core](domain.md).
- The timbre never exceeds the peak of 1, from 30 Hz to 12 kHz and with 33 notes, in Chromium and WebKit.

## Not verified yet

| What | How to check | If it fails |
| ---- | ------------ | ----------- |
| Sound with the mute switch on | The owner's phone, app and Safari | Set the `AVAudioSession` category in the iOS project |
| Sound after a phone call or a lock; other apps' music resumes after ours stops | The owner's phone | Recreate the audio context before every play |
| Free signing on the owner's phone | Run from Xcode | |
| Clipboard bubbles in Firefox and prompts in Chrome | By hand; taken from documentation | The paste gesture works everywhere |
| The CI and Pages workflows | The first PR | |
| Speed on a phone | The owner's phone | The worst case took 16 ms on a Mac; lower the largest maximum |
| Android | When it is added | See [Platform](platform.md#adding-android) |
