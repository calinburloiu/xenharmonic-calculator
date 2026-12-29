---
name: qa
description: How to test the app by hand, on the web with Playwright and on iOS in the simulator. Use for the QA of a PR, or to check a change in the running app. Improve it whenever you learn something.
---

# QA

Automated tests already check the logic. QA looks for what they miss: layout, flow, wording, and odd input.

## Where to test

| The PR changes | Test |
| -------------- | ---- |
| Anything visible | Web, at 390×844, 320×640, 844×390 (a phone on its side) and 1280×800, light and dark |
| Keyboard, clipboard, storage, sound, safe areas, sheets, `ios/`, `src/platform/` | Also the iPhone app |
| Only `src/core/`, documents or CI | Nothing by hand |

Test the web with Chromium and WebKit: iPhones use WebKit.

## Web

Run `npm run build` and `npx vite preview`, and drive the page with a Playwright script in a temporary folder outside the
repository. Find elements by role and accessible name; the names are in `docs/ux/`. Take screenshots and look at them.

Components that no tab uses yet are only on the component page, which the build leaves out: run `npm run dev` and open
`/xenharmonic-calculator/dev/components.html`.

Compare each screen with its sketch in `docs/ux/sketches/`, opened in the browser at the same size. Don't read the sketch
files as text: they contain a font. If a sketch and a document disagree, the document is right.

## iPhone

Follow "Testing the iPhone app" in [`docs/architecture/tooling.md`](../../../docs/architecture/tooling.md#testing-the-iphone-app):
`npm run ios:run`, then Maestro flows. Mind the known hang with the Paste bubble. Shut the simulator down at the end.

## What to try

- The main path of the issue, then each state in the UX document: empty, invalid, very large, playing.
- Ratios: `1/1`, `2/1`, `4/5` (goes down), `6/4` (not reduced), `531441/524288` (tiny), a number of 60 digits, and of 61.
- Units: cents, 12-EDO, 72-EDO, 1-EDO, 9999-EDO.
- The keyboard open, upright and on its side: is the box in use visible, not hidden behind the pinned result, and is the
  result visible as far as `docs/ux/README.md` promises?
- Large text: the largest size that the app follows (135%), and zoom to 200%. Is anything cut off or out of reach?
- Reload or restart: is everything still there?
- Keyboard only: can everything be reached, and is the focus visible?
- Playwright's `ariaSnapshot()`: do roles, names and live regions match the Accessibility section of the UX document?
- The console: no errors or warnings.

Check numbers against a calculation of your own, not against the app.

## Can't be tested by an agent

A real screen reader, how it sounds, the mute switch, phone calls, speed on a real phone. List them in the report for the
owner if the PR affects them; they don't affect the verdict.

## Lessons learned

What cost earlier QA agents time, in a line or two each. The Manager keeps this list and removes what is no longer true.

- WebKit on the owner's Mac gets mouse clicks in a wrong place. Use a context with `hasTouch` and `tap()`, and in keyboard
  tests reach links with Alt+Tab.
- To test a larger text size of the browser, use the CDP call `Page.setFontSizes` in Chromium. In mobile Safari, run
  `xcrun simctl ui xc-qa content_size accessibility-medium`, and set it back to `large` afterwards.
- To compare with a sketch, take screenshots of the app and the sketch at the same size, put them side by side in one
  page, and look at that one image.
- In a Maestro flow, press Home before `killApp` or `stopApp`. The app saves 300 ms after a change and at once when it is
  hidden, so otherwise the last change is lost, which looks like a bug.
- Run one Maestro command at a time on `xc-qa`. Of two at once, one hangs.
- In mobile Safari on its side, the button that closes a browser tab is also named Close, so Maestro's `tapOn: Close` can
  hit it instead of the sheet's. Tap the sheet's Close by point.
- To test in mobile Safari, open the page with `xcrun simctl openurl xc-qa <localhost URL>`, then use a Maestro flow with
  `appId: com.apple.mobilesafari`. To close all tabs, `longPressOn: "Tabs"`, then `tapOn: "Close All .* Tabs"`
  twice: the second one confirms. To leave a tab that a link opened, `tapOn: "Back"` once its page has loaded.
- Before a screenshot with the keyboard, use `waitForAnimationToEnd`. Screenshots of a phone on its side
  carry their orientation and are shown upright: don't turn them.
- `launchApp` with `clearState` installs the app again under a new path, so change installed files only after it.
- To test zoom in Safari without a pinch, serve a copy of the build with `initial-scale=2` in its viewport tag.
- If `xc-qa` shows only a low bar instead of the on-screen keyboard, it thinks that a hardware keyboard is attached, and
  `AutomaticMinimizationEnabled` in `com.apple.keyboard.preferences` is true. Set it to false inside `xc-qa` and restart
  it. Typing with Maestro shows the low bar for about half a second: wait, or tap the box again.
- Maestro's `scrollUntilVisible` counts a row behind the keyboard as visible, and `tapOn` then presses a key. Swipe inside
  the sheet instead.
- On the web, a smaller window doesn't act like a keyboard. Override `visualViewport.height`, as `openKeyboard` in
  `tests/e2e/fixtures.ts` does.
- For 500 ms after a sheet opens, it ignores clicks where its opener is, against double clicks. Wait before tapping there.
- `vite preview` refuses a second server for the project. Serve a copy of the build with `python3 -I -m http.server`, in a
  folder named `xenharmonic-calculator/`. The web build is in `dist/web/`.
- `forcedColors` in Playwright changes the colors only in Chromium, although WebKit matches the media query.
- On the component page, Maestro's `tapOn` by name takes the first match. Tap by point to reach a particular state.
- In a Maestro flow, tapping a box that already has the focus doesn't select its content, so `inputText` appends.
- In Playwright, `getByRole('dialog').getByRole(…)` doesn't find the rows of the unit sheet, because they are slotted.
  Search from the page.
- To check that there is sound, add an init script that also connects whatever goes to `context.destination` to an
  `AnalyserNode`, and read its level.
- This Mac has no `timeout` command. Use `perl -e 'alarm shift; exec @ARGV' 300 <command>`.
- Don't run the Maestro flows and the end-to-end tests at the same time: taps then land in the wrong place.
- To paste text from another app while a sheet is open, copy it in the other app and come back with `xcrun simctl launch`,
  which keeps the sheet. For the app, mobile Safari is another app, and the other way round.
- A Maestro flow that waits in `evalScript` still counts as running. Start the next one only when its process has ended.
- Taps sent straight to Maestro's driver use the points of the screen as it is turned, 844×390 on its side. For a double
  tap, send one after the other: of two at once, the second is refused.
- After Maestro types, the on-screen keyboard is away for a moment, and a swipe is undone when it comes back. Tap the box
  again and wait before you swipe.
- In a Playwright script, drop the focus with `document.activeElement.blur()`. A click on `body` waits 30 s and fails.
- In mobile Safari with the keyboard open, a tap in the lowest 20 px of the page only closes the keyboard: the page gets
  no event. Tap higher before you call it a bug.
- To see which events a page gets in the simulator, serve a copy of the build with a script that sends them with
  `navigator.sendBeacon` to a small server of your own.
- Maestro's `takeScreenshot` saves under `~/.cache/xenharmonic-calculator/.maestro/tests/<time>/<flow>/takeScreenshot/`.
