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
| For a ratio, To Ratio lists only simpler ones | It is what `TO-1` asks for, decided by the Manager | All candidates: the input itself would be the closest |
| To Ratio lists all products of the allowed primes and walks two indexes over them | Complete, and at most 17 ms | Continued fractions: they can't be restricted to primes. A Web Worker: not needed |
| Simplest = smallest numerator × denominator | Tenney height, the usual measure in just intonation | Sum, or largest number |
| Maximum 128, primes 2 to 13, ±16¢ | 3 to 18 results between 0 and 1200¢ (9 on average), and each step of 12-EDO finds its usual ratio | Maximum 1000: 44 results for 400¢, most of them of little use. ±15¢: 300¢ doesn't find `6/5`, nor 900¢ `5/3` |

## UI and platform

| Decision | Reason | Rejected |
| -------- | ------ | -------- |
| One small `Store`, state down, events up | The whole state is one small object | Redux-like libraries; signals: `@lit-labs/signals` is still experimental |
| The state keeps the typed text | Invalid input stays visible and survives a restart | Storing parsed values |
| No router, a sheet is a history entry | Four fixed tabs | A router library; sheets that Back ignores |
| Only the active tab is in the DOM | One rule for sound, focus and memory; what matters is in the state | Hidden tabs: sound goes on in a tab that isn't shown |
| `show()` and `close()` on sheets | The sheet closes in five ways, and no parent has to follow them | An `open` property |
| Each tab scrolls by itself | A pinned result is below the scroller and can't cover a box | One scroller in `xc-app`; `position: sticky` |
| `visualViewport` compared with the layout height for the keyboard | The same code works in Safari and in the app, zoomed and turned | `@capacitor/keyboard`: app only. The largest height seen: wrong for lower desktop windows and after turning the phone |
| A context for the keyboard | Works in nested shadow roots | `:host-context()`: Chromium only. Style container queries: not in Safari 16.4 |
| Text in units of `rem`, up to 135%, and pinch zoom | Follows the system's text size without native code; zoom does the rest up to 200% | Sizes in px with zoom only. No limit: the layout breaks at 320 px |
| `navigator.clipboard` on iOS too | One tap on a bubble; one implementation | `@capacitor/clipboard`: a system alert, and it reports a refusal as an empty clipboard |
| `@capacitor/preferences` on iOS | iOS may delete a web view's `localStorage` | `localStorage` everywhere |
| Update only while the page is hidden, and only if nothing would be lost | Nobody loses what they are typing | The plugin's immediate reload; a prompt to update |
| The browser's `controllerchange` tells of a new version | No library, and it can listen before the app starts | `registerSW` of the plugin, with `workbox-window`: 5.6 KB more, and Chromium told it a second later |
| Workbox generates the service worker, with a hash of every file but the manifest | A stale or partial download can't replace a version that works | Without hashes, an old `index.html` from a cache on the way was installed as the new version. A worker of our own: more code that is hard to take back |
| `navigator.audioSession` for the mute switch | Works in Safari and in the app | Native code that sets `AVAudioSession`: app only |
| Archivo from npm, 100 KB | No font tools and no binaries in the repository | A 34 KB subset of our own |
| Names as a separate file, loaded at startup | Its license, CC BY-NC-SA, must not mix with the code's (`NAME-5`) | Importing the JSON into the bundle. Preloading it in `index.html`: 0.5 s faster on a slow first visit in Chromium, but WebKit doesn't use the preloaded file and requests it again |

## Tooling

| Decision | Reason | Rejected |
| -------- | ------ | -------- |
| TypeScript 6.0 | `typescript-eslint` doesn't accept 7 yet. Move when it does | TypeScript 7 without typed lint rules |
| Component tests in three real browsers | Shadow DOM, `<dialog>`, focus and Web Audio are real, and it is fast: 12 tests in 1.2 s | jsdom, happy-dom |
| Build target `baseline-widely-available` | Covers the web views of older iOS versions at no cost | Only current browsers: breaks the app on a phone that isn't updated |
| A plain HTML page for component states | No dependency; Vite serves it as it is | Storybook: a second build with its own configuration |
| ESLint's `no-restricted-imports` for the layers | Works without resolving files | `eslint-plugin-boundaries`: silently found nothing in a test |
| Imports end in `.ts` | Node runs the scripts without a build | `.js`: Node doesn't find the file. `tsx`: one more dependency |
| A small plugin of our own for the license texts | Finds what the build really contains, also in the service worker and the Swift packages | Vite's `build.license`: covers only the bundled dependencies. A plugin from npm: the same, and one more dependency |
| Maestro for the iPhone app | Finds elements in shadow DOM by accessible name, with short YAML flows | Appium with XCUITest: more setup. It is the fallback, and was not tried |
| Playwright's container image in CI | About 20 s, from one server, with the browsers and their Ubuntu packages | `playwright install --with-deps`: 40 s when all goes well, and its `apt` downloads hung several times. A cache of the browsers: doesn't include the packages |
| The iPhone app is built only on a Mac, not in CI | QA builds and tests it there anyway | A build job in CI: GitHub often had no free Mac, so 18 of 49 runs failed at least once without starting, after 15 minutes of waiting |

## Verified

On 2026-12-28 with throwaway code, on macOS 26 with Xcode 27.3, a simulator with iOS 27.3, and the versions in
[Tooling](tooling.md#versions).

- Vite, Lit and Capacitor 9.2.1 build for the simulator in 16 s and run. State survives a restart through
  `@capacitor/preferences`.
- Maestro 2.14.0 taps, types into, and asserts on Lit components in nested shadow roots in the app; a flow also ran in
  mobile Safari. Closing the keyboard, a `<dialog>`, and the system's paste work. The Paste bubble hangs it.
- Clipboard in the app and in mobile Safari: copy, paste of the app's own text without a prompt, and the bubble for
  other text, both accepted and dismissed.
- `navigator.audioSession.type = 'playback'` is accepted in the app, and the audio context runs.
- The keyboard rule and the visible heights, in the app and in mobile Safari, upright and on its side, also zoomed. In
  desktop Chromium, WebKit and Firefox, lower windows aren't taken for a keyboard. A tap that focuses a new box opens
  the keyboard or keeps it open; with `mousedown` prevented, a play button keeps it open.
- Text in `rem` follows the system's text size at five settings, with our own font, in the app and in mobile Safari, and
  while the app runs. Pinch zoom works in the app with `zoomEnabled`, and not without.
- A cold start in both themes shows only the ground colour, from recorded video.
- Vitest browser tests of nested Lit components with fake services, in Chromium, WebKit and Firefox.
- The web build under its base path works offline in Chromium, WebKit and Firefox, with the names as a separate file.
  The app in the simulator loads that file from its bundle.
- In Chromium, WebKit and Firefox, with a prototype of nested components: history, sheets, focus and Send to as in
  [UI and state](ui.md#tabs-history-and-sheets), `keyboardContext`, playback from the menu, stopping at a tab change,
  `aria-disabled`, the text of settings, the tab layout with 32 rows, and size queries from nested shadow roots.
- On a phone on its side, with the visible heights measured in the app and in Safari: the focused box is always visible,
  and the size below it from 88 px on. In the same three browsers, not on a phone.
- An update waits until the page is hidden, in the three browsers; hiding was simulated. A new version whose download
  breaks off or brings an old page isn't installed, and the worker that does nothing takes the place of the real one.
- In the simulator with iOS 27.3, in Safari and as an installed web app: starting without the server, and an update while
  the app is really in the background, with the ratio kept. While iOS starts an installed web app, it shows black for a
  moment, also in the light theme: the page can't change that, except with a picture for each size of screen.
- The algorithms for sizes, normalizing and chord ratios, with 20,000 random cases each, and the timings in
  [Domain core](domain.md).
- The checks run on GitHub's `ubuntu-latest`, with the browser tests in all three browsers.
- A push to `main` deploys to GitHub Pages, and the live page shows the app in Chromium and WebKit without errors.
- The timbre never exceeds the peak of 1, from 30 Hz to 12 kHz and with 33 notes, in Chromium, WebKit and Firefox.
- `WebAudioPlayer` with running audio contexts, in the three browsers and in mobile Safari in the simulator: recorded
  output without clicks or clipping when sounds are stopped and replaced; the context is suspended and resumed.
- A page in `dev/` works on the dev server in the three browsers and leaves no trace in the production build. The app
  builds with the deployment target 16.4.
- In the simulator with iOS 27.3, the shell of the app follows the system's text size from the smallest to the largest
  setting, and respects the safe areas, upright and on both sides.

## Not verified yet

| What | How to check | If it fails |
| ---- | ------------ | ----------- |
| Sound with the mute switch on | The owner's phone, app and Safari | Set the `AVAudioSession` category in the iOS project |
| Sound after a phone call or a lock; other apps' music resumes after ours stops | The owner's phone | Recreate the audio context before every play |
| Free signing on the owner's phone | Run from Xcode | |
| Clipboard bubbles in Firefox and prompts in Chrome | By hand; taken from documentation | The paste gesture works everywhere |
| Firefox and Chrome on Android, with the keyboard | By hand | The keyboard rule needs a layout height that the keyboard doesn't change |
| VoiceOver | The owner's phone | |
| An update of the installed web app on an iPhone | The owner's phone, after the second release | The new version starts at the next launch |
| Speed on a phone | The owner's phone | The worst case took 16 ms on a Mac; lower the largest maximum |
| Android | When it is added | See [Platform](platform.md#adding-android) |
