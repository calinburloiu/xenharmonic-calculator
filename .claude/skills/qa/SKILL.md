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

Use `npm run qa`. It builds and serves the app and the commit of `main` that the PR starts from, and runs the Playwright
tests of `tests/qa/` in parallel, each on 4 sizes × 2 text sizes × light and dark × Chromium, WebKit and Firefox. It
prints its progress and each finding at once.

- `npm run qa -- compare` compares every tab and sheet with `main`, in about a minute and a half, by:
  - pixels, scroll positions and which areas scroll, at rest, and with the on-screen keyboard open and closed again. A
    finding about pixels names an image: `main`, the PR, and what differs, in red. Look at it and decide whether the PR
    wants it.
  - controls that are cut off where nothing scrolls, or at the left or right, at rest, unless they are in `main`, too.
  - only the scroll positions after a tap on a control that can be partly visible in both builds, of a list at most 4
    rows at each edge. `Numerator (2)` is the second control of that name.

  `BASE=<branch>` compares with something else.
- It doesn't check the keyboard focus, how what has to be scrolled to looks, whether a tap does the right thing, motion,
  the on-screen keyboard with the second of two boxes of the same name, or states other than `FULL_STATE` and panels
  that aren't in `AREAS`. Check that yourself.
- A tab or sheet that `main` doesn't have is reported as "new, not compared": the run opens it, looks for errors
  in the console and for controls that are cut off as above, and saves its pictures. The rest is up to you.
- A test that FAILED, for example because the browser crashed twice, hasn't checked everything: run it again.
- `↻` marks a first try that failed, with what it had found. Ignore it if the browser crashed; look into anything else,
  also if the second try passes and the run ends without findings.
- Only one run at a time works on this Mac. If another agent's is going on, wait for its end.
- `npm run qa -- overview` puts each tab and sheet at each size into one image: its sketch, then the app in both text
  sizes and themes. The images are `test-results/qa/overview-*/overview.png`. Every run empties that folder.
- What they cover is in `AREAS` in `tests/qa/screens.ts`. If something is missing there, that is a finding.
- To narrow it down, add `--project=webkit`, or a part of the titles: `-g "320x640, text 135%, light unit sheet"`.
- For your own checks, write tests in `tests/qa/local/`, which git ignores, and run `npm run qa -- local`. Don't write
  the matrix, the taps or the waiting yourself: `tests/qa/screens.ts` has them, and `openKeyboard`, which acts like the
  on-screen keyboard as a smaller window doesn't. The console is checked, too: any error or warning is a finding.

```ts
import { AREAS, expect, forEachScreen, FULL_STATE, openArea, settled, storeState, test } from '../screens.ts';

forEachScreen((screen) => {
  test('unit sheet', async ({ page, press }, testInfo) => {
    await storeState(page, FULL_STATE); // or another part of the state
    await openArea(page, AREAS.find(({ name }) => name === 'unit sheet')!, screen, press);
    await page.screenshot({ path: testInfo.outputPath('open.png') }); // in test-results/qa/
    await press(page.getByRole('button', { name: /^12-EDO/ })); // taps or clicks
    await settled(page); // instead of a fixed time
    await expect(page.getByRole('button', { name: 'Interval size unit: 12-EDO' })).toBeVisible();
  });
});
```

`npm run qa` and `vite preview` serve the app without its service worker. To test offline use and updates, see "By hand"
in [PWA](../../../docs/architecture/tooling.md#pwa).

Find elements by role and accessible name; the names are in `docs/ux/`. Look at the screenshots.

Whatever runs for more than a minute or two, runs in the background, prints its progress, and is split into independent
parts that run in parallel. Wait for its end or for a line of its output, never with a fixed `sleep`.

Components that no tab uses yet are only on the component page, which the build leaves out: run `npm run dev` and open
`/xenharmonic-calculator/dev/components.html`.

Compare each screen with its sketch in `docs/ux/sketches/`: the overviews have the main one, and for another state, open
its sketch in the browser at the same size. Don't read the sketch files as text: they contain a font. If a sketch and a
document disagree, the document is right.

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

- WebKit on the owner's Mac gets mouse clicks and drags in a wrong place: use `press`, or `page.touchscreen.tap` for a
  tap outside a sheet. In its keyboard tests, reach links with Alt+Tab.
- To test a larger text size of the browser, use the CDP call `Page.setFontSizes` in Chromium. In mobile Safari, run
  `xcrun simctl ui xc-qa content_size accessibility-medium`, and set it back to `large` afterwards.
- In a Maestro flow, press Home before `killApp` or `stopApp`. The app saves 300 ms after a change and at once when it is
  hidden, so otherwise the last change is lost, which looks like a bug.
- Run one Maestro command at a time on `xc-qa`. Of two at once, one hangs.
- In mobile Safari on its side, the button that closes a browser tab is also named Close, so Maestro's `tapOn: Close` can
  hit it instead of the sheet's. Tap the sheet's Close by point.
- To test in mobile Safari, open the page with `xcrun simctl openurl xc-qa <localhost URL>`, then use a Maestro flow with
  `appId: com.apple.mobilesafari`. To close all tabs, `longPressOn: "Tabs"`, then `tapOn: "Close (All .*|Both) Tabs"`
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
- For 500 ms after a sheet opens, it ignores clicks where its opener is, against double clicks. Wait before tapping there.
- `vite preview` refuses a second server for the project, unless it gets `--bypass-lock`. To serve a changed copy of the
  build, which is in `dist/web/`, add `--outDir <copy> --port <port>`.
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
- After Maestro types, the on-screen keyboard is away for a moment. When it comes back, a swipe is undone and a tap
  misses. Run `tests/ios/shared/after-typing.yaml` first, which waits 3 s: `waitForAnimationToEnd` ends too early.
- In a Playwright script, drop the focus with `document.activeElement.blur()`. A click on `body` waits 30 s and fails.
- To check that a focus ring is whole, sample the screenshot for its colour just inside its outer edge, on pills and round
  buttons only in the middle of each side. Look at links on two lines by eye. Run the same test with a build that has the
  bug, to see that it catches it.
- Headless Firefox moves the focus on Meta+Tab, which a real Mac never passes to the page. Compare with `main` before you
  report such a thing.
- In mobile Safari with the keyboard open, a tap in the lowest 20 px of the page only closes the keyboard: the page gets
  no event. Tap higher before you call it a bug.
- To see which events a page gets in the simulator, serve a copy of the build with a script that sends them with
  `navigator.sendBeacon` to a small server of your own.
- Maestro's `takeScreenshot` saves under `~/.cache/xenharmonic-calculator/.maestro/tests/<time>/<flow>/takeScreenshot/`.
- In WebKit, `:focus-visible` is false after the arrow keys on radio buttons. Check the focus ring after them too, not only
  after Tab.
- In Firefox, a scrolling area is a Tab stop of its own. Don't count Tab presses: press until the control has the focus.
- If Safari's keyboard gets stuck, for example after `content_size` changed while it was open, run
  `xcrun simctl terminate xc-qa com.apple.mobilesafari`.
- A screenshot right after `launchApp` can be blank, even after `waitForAnimationToEnd`. Use `assertVisible` first.
- Safari refuses some ports, such as 4190, as a "restricted network port". 4180 works.
- Safari keeps the state of each port, also from earlier QA agents. Serve on a port that nobody used, or clear it first.
- To fill the app in `xc-qa` without tapping, terminate it and write its state, a JSON text with `"version":2`:
  `xcrun simctl spawn xc-qa defaults write "$(xcrun simctl get_app_container xc-qa org.calinburloiu.xenharmoniccalculator
  data)/Library/Preferences/org.calinburloiu.xenharmoniccalculator" "CapacitorStorage.xenharmonic-calculator/state"
  -string '<state>'`. For Safari, serve a copy of the build whose `index.html` writes `localStorage` in a script.
- On its side without the keyboard, the two columns of a tab scroll together. To scroll only the results, tap the box
  first, then swipe in the results.
- Maestro's `scrollUntilVisible` and `tapOn` also take a row behind Safari's toolbar, the tab bar or the keyboard as
  visible, and the tap then hits what covers it. Scroll the target to the middle first, also before a tap by coordinates.
- The buttons of the ratio menu are in a slot, so `getByRole('dialog').getByRole(…)` doesn't find them. Search from the
  page.
- In a Playwright test, replace `navigator.clipboard.writeText` with a function of your own. Otherwise Copy doesn't say
  that it copied.
- `npm run qa -- local` runs every file in `tests/qa/local/`, and each run empties `test-results/qa`. Choose your tests
  with `-g`, copy the pictures you need, and remove your files at the end.
- Playwright doesn't click a button with `aria-disabled`, such as the last prime. Use `force: true`.
- For 500 ms, the app ignores a second click where a button was that moved something (`DoubleClickGuard`). Let a script
  wait 700 ms between such taps, or the second one looks lost.
- In mobile Safari on its side, a swipe that starts on the address bar can reload the page. Start below the top 20% of the
  screen.
- Maestro takes only whole numbers for points: `12%,36%`, not `35.5%`.
- To check a list with the keyboard, use 4 or more items, and look at the whole open row, not only at the box in use: once
  after the tap that opens the keyboard, and once with it already open.
- The app saves its state when the page is hidden, so a `localStorage` that you set before a reload is overwritten. Set it
  once with `addInitScript`, and remember that in `sessionStorage`.
- A locator in an open `xc-ratio-row` also finds the controls of the details in its slot, such as a second size button.
  Use `.first()` for the line.
- If Maestro says `iOS driver not ready in time`, set `MAESTRO_DRIVER_STARTUP_TIMEOUT=120000` and run it again.
- A button in the ratio menu closes the sheet, so open it again before you press the next one.
- For a button with `aria-disabled`, use `tap({ force: true })` when the focus matters: in WebKit, a forced `click()` takes
  it from the box in use.
- To check which notes start, wrap `OscillatorNode.prototype.start` in an init script, and log `this.frequency.value` and
  the start time.
- In zsh, a variable with several words isn't split: a command in a string fails silently, so use an array,
  `M=(scripts/maestro.sh --udid <ID> test)` and `"${M[@]}" flow.yaml`. The ID is the simulator's, from
  `xcrun simctl list devices`; the name `xc-qa` doesn't work there. Pass several paths as `${(f)"$(find …)"}`.
- Safari tabs add a tab bar in landscape, which takes height, and each `simctl openurl` can leave another one. Close all
  tabs before every measurement.
- To test an update of the iPhone app over `main`: run `npm run ios:run` in `dist/qa-main`, which `npm run qa -- compare`
  leaves behind, and then in the repository. A copy in the scratchpad doesn't build ("Conflicting identity"). Write
  `main`'s state with `defaults write`, let its app save once, and compare `defaults read` before and after. The file
  itself can lag behind. Wait a few seconds after leaving the app: an installation within a second loses the last edits
  in the simulator, probably because iOS hasn't written them yet.
- Check the low window, Safari on its side with the keyboard, with text at 120% and 135% too.
- To see which version of the web app is there after an update, serve a second build whose script adds a visible badge,
  and correct the script's hash in its `sw.js`.
- To install the web app from Safari: `≡` in the address bar, Share, then tap "View More" and "Add to Home Screen" by
  point, because tapping by text closes the sheet. The installed app is `com.apple.webapp` for Maestro. A question
  left open by iOS covers every app, until `xc-qa` restarts.
- To remove the installed web app: press long on an empty spot of the home screen, then tap the icon's minus, `Delete` by
  text, and the check mark at the top right (`84%,4%`). Wait 20 s, restart `xc-qa`, and check that no folder with an
  `Info.plist` is left in its `data/Library/WebClips`: otherwise do it again. The home page shown first and the
  place of the icon change, so take a screenshot before each tap.
- If Maestro sees nothing inside the web view after many installations, restart `xc-qa`.
- Playwright's WebKit doesn't scroll as iOS does. In the simulator, scroll a tab to its bottom, tap each new control, and
  see that the page stays, upright and on its side.
- Begin Maestro flows with `setOrientation: PORTRAIT`: one that failed on its side leaves `xc-qa` turned.
- For sound, use `test` from `@playwright/test`: the one from `screens.ts` and `fixtures.ts` never lets a note end.
- To measure levels or clicks, record every sample with a `ScriptProcessorNode` in front of `context.destination`: an
  `AnalyserNode` can miss peaks. The first sound of headless Chromium starts about 100 ms late, on `main` too.
- To log what live regions announce, patch `Element.prototype.attachShadow` in an init script, and watch each root with a
  `MutationObserver`.
- To hold a finger on a control: in Chromium, send `Input.dispatchTouchEvent` through CDP, `touchStart`, wait, `touchEnd`.
  For a swipe, send several `touchMove` between them. Two fingers of which only one moves zoom the page.
  In Maestro, a long swipe on one point selects text, so don't use it only to wait: use a busy `evalScript`.
- To leave the iPhone app during a long press, run the flow in the background, wait in its log for the step before, then
  run `xcrun simctl launch xc-qa com.apple.mobilesafari`.
- `filter({ has: … .nth(i) })` doesn't find the box of the i-th stepper. Go from the button:
  `button.evaluate((el) => el.getRootNode().host.shadowRoot.querySelector('input'))`.
- `content_size` works for the iPhone app, too, once it is started again.
- In the installed web app, a link with `target=_blank` to an address of the app itself opens without a way back. Try
  every new link of that kind there.
- To test an update from `main` in the browsers: after `npm run qa -- compare`, run `npx vite build` in `dist/qa-main`,
  where no web build is left, and serve its `dist/web` with `Site` from `tests/support/site.ts` and
  `deploy(builtVersion())`. `Site` crashes on a build with a type of file that it doesn't know. The next `npm run qa`
  deletes `dist/qa-main`, so copy the build first.
- To update the installed web app from an old build, serve both builds from one port with a small server of your own that
  switches on a signal, with `Cache-Control: no-store`.
- Safari may show an old `index.html` after you change a served copy. Serve it on a new port.
- To use a control that is out of view at a scroll position in Safari, add a small fixed button to your copy of the build
  that clicks it, and show the scroll position beside it.
- On a phone on its side, a sheet is as wide as the screen only with the keyboard open. A tap by point can land outside
  and close it: tap `50%,50%` to get into its field, then type without more taps.
- In Safari on its side, with tabs and the keyboard, only 27% to 37% of the height is the page. Start and end a swipe
  there.
- Maestro can't tap `/` and the digits of the keyboard by name. Tap `123` and the keys by point.
- To Ratio has no `Search settings` button while its input is empty or invalid.
- Press `getByRole('radio')` in a segmented control, not the text of its label, which the radio button covers.
- Find a prime's button with `getByRole('button', { name: '37', exact: true })`. `filter({ hasText: /^37$/ })` finds
  nothing.
- `npm run qa` asks for reduced motion. To test what happens during a transition, call
  `page.emulateMedia({ reducedMotion: 'no-preference' })` first.
- To check that a page stays in place on iOS, add a script to `public/index.html` of the installed app that shows
  `scrollTop` and how far the touched button moved. Do the same with the rule turned off, to see that you would notice.
- To delete while the iPhone's keyboard is open, tap its `⌫` by point, `83%,89%` upright. `eraseText` hides the keyboard
  for a moment, and the page then jumps, which looks like a bug.
- iOS scrolls a box that is partly under the top bar into view when you type in it. Scroll until the box is wholly
  visible before you measure how far the page moves.
- To see what moves in the simulator, and for how long, record it with `xcrun simctl io <ID> recordVideo`, stop that with
  SIGINT, and put the frames into one image: `ffmpeg -i <video> -vf "fps=10,scale=110:-1,tile=15x13" -frames:v 1 <png>`.
- For two taps in the simulator within half a second, keep a Maestro flow waiting and post them to its driver: `/touch`
  with `{"x", "y"}`, which takes about 0.4 s, or `/setOrientation` with `{"orientation": "landscapeLeft"}`. Each flow has
  another port. Try a test of fast taps on `main`, too, to see that it can fail.
- When something races with the closing keyboard, try many delays between the two taps, 0.02 s apart, and let the page log
  `visualViewport` and the focus. "At once" and "a bit later" can both miss the bad moment.
- `simctl openurl` often uses Safari's current tab again. For a second tab, press long on "Tabs", tap "New Tab", then open
  the address. The menu of the long press shows how many there are. To stay at one tab, open the address once, close the
  others, then only reload.
- Turning the phone while typing, and tapping a box when it is already on its side, give different layouts: test both.
- `BASE=<commit> npm run qa -- local` runs your own tests also on an earlier commit of the PR. `MAIN_URL` in
  `tests/qa/playwright.config.ts` is its address.
- To look at all overviews, put them on a few contact sheets with a small Playwright script.
- `getByRole('button', { name: 'Menu' })` also finds "Ratio menu": add `exact: true`.
- To compare the simulator with `main`, run the same Maestro flow on both builds and compare the screenshots pixel by
  pixel below the status bar. Only the caret, the end of a swipe and Safari's back button may differ.
- In the name search, the box has the focus as soon as the sheet opens. Don't tap it again: the tap can hit a result.
- Run your scripts with `bash`: with `zsh`, `grep`, `find` and `perl` weren't found.
- A PR that renames or lengthens a text in a sheet can break a flow in `tests/ios`, which CI doesn't run. Search them for
  the old text. `scrollUntilVisible` swipes about once in 3.5 s, so one more line can exceed its time: how long it took is
  in `test-results/ios/<run>/<flow>/commands.json`.
- `scrollUntilVisible` also counts a row under the bottom padding of a sheet as visible, so its screenshot may not show it.
- Look at the four corners of the store screenshots at full size. A small contact sheet hides debris there, such as the
  resize handle of iPadOS.
