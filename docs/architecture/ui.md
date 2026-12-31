# UI and state

`src/ui/` (components) and `src/app/` (shell). The look, texts, labels and behaviour are in [`../ux/`](../ux/README.md);
this document covers what the code needs on top of them.

## Components

Lit 3 with decorators, shadow DOM, one element per file, file name = tag name, class name in PascalCase (`XcRatio`).
Every event bubbles and is composed. Its detail type is exported next to the component.

| Tag | What it is | Properties | Events |
| --- | ---------- | ---------- | ------ |
| `xc-app` | Shell: owns the store, contexts, tabs, sheets' history, visible area | | |
| `xc-toolbar` | Tab name, unit button, menu button, and a slot for the tabs. Method `focusHeading()` | `heading` | `xc-open-unit`, `xc-open-menu` |
| `xc-tab-bar` | Links to the four tabs: at the bottom, or in the toolbar where the app is wide | `current: TabId` | none, they are links |
| `xc-unit-sheet` | Interval size unit. Methods `show(opener)`, `close()` | `settings` | `xc-change` `{ value: Settings }` |
| `xc-menu-sheet` | The menu of the app. Methods `show(opener)`, `close()` | | `xc-choose` `{ value: MenuItem }` |
| `xc-settings-sheet` | Base note, play mode. Methods `show(opener, place?)`, `close()` | `settings` | `xc-change` `{ value: Settings }` |
| `xc-help-sheet`, `xc-about-sheet`, `xc-licenses-sheet` | Texts and links. Methods as above | | |
| `xc-from-tab`, `xc-to-tab`, `xc-operations-tab`, `xc-chord-tab` | The tabs. `xc-chord-tab` has the method `showLast()`, for a ratio that was sent to it | `value`: the tab's state slice | `xc-change` `{ value }`: the new slice |
| `xc-ratio` | Editable ratio, with a slot `lead` at the lower left for a button of 44 px. `focus()` goes to the numerator, `isTyping` tells whether the focus is in a number | `value: RatioText`, `label`, `targets: TabId[]`, `quiet` | `xc-change` `{ value: RatioText }` |
| `xc-result-ratio` | Read-only ratio after an equals sign; one line while the keyboard is open. A slot `lead` for a button at the left of the size, hidden in that line | `ratio?: Ratio`, `moved?: Move`: how it was brought inside the octave, `missing`: the text without one, `label`, `targets: TabId[]`, `quiet` | |
| `xc-ratio-sheet` | The ratio menu | `value: RatioText` or `ratio: Ratio` (read-only), `targets` | `xc-change` `{ value: RatioText }`, `xc-send` `{ ratio: Ratio, target: TabId }`, `xc-play` `{ mode }` |
| `xc-ratio-row` | One line of a list, with a slot for its details: a candidate, or without `error` a ratio of a chord, which may be unfinished. Methods `play(mode)`, `show()`; `focus()` goes to its first control | `value: RatioText`, `error?`, `tolerance?`, `open`, `removable`: its line can be swiped | `xc-toggle`, and `xc-remove` once it was swiped out |
| `xc-candidate-details` | What an open candidate shows below its line: factors, names, Copy, More… and its menu | `ratio`, `targets: TabId[]` | `xc-send` and `xc-play` of its menu |
| `xc-fraction` | Small static fraction | `value: RatioText`, `stressed?: bigint`: this number is bolder, and another one lighter | |
| `xc-ruler` | The fraction bar | `cents?`, `error?`, `tolerance?` | |
| `xc-size-button` | The size, which plays the interval. Method `play(mode)` | `cents`, `name`: the ratio, from `speakRatio`, or empty for a size that doesn't come from one | |
| `xc-stepper-field` | Integer box with `−` and `+`; also the exponent, with `±`. `focus()` goes to the box | `value: string`, `label`, `min`, `max?`, `signed`, `steppersBelow`, `error?` | `xc-change` `{ value: string }`, `xc-separator` |
| `xc-number-field` | Large box for a number without steppers, with its unit inside | `value: string`, `label`, `mode: 'numeric' \| 'decimal'`, `unit`, `error?` | `xc-change` `{ value: string }` |
| `xc-text-field` | Plain field with label, unit and error, and a slot for what stands beside the box, such as a button. `select()` goes to the box and selects its text. The CSS part `error` lets the parent place its error | `value: string`, `label`, `label-hidden`, `label-optional`: in a very low app its error takes the place of the label, `mode: 'numeric' \| 'decimal' \| 'text'`, `placeholder`, `error?` | `xc-change` `{ value: string }` |
| `xc-segmented` | Radio group that looks like buttons, one below the other or beside each other | `options: SegmentedOption[]`: what each shows and its name, `value`, `label`, `horizontal` | `xc-change` `{ value: string }` |
| `xc-factorization` | Prime factors of a ratio | `ratio: Ratio`, `factors?: RatioFactorization`: if they are known already, as for a power, `level`: of its heading, 2 or 3 | |
| `xc-interval-names` | Names, with the wiki link | `ratio`, `level` as above | |
| `xc-name-search-sheet` | Find an interval by its name, its ratio, a number or a prime factor. Methods `show(opener)`, `close()` | `query` | `xc-select` `{ ratio: Ratio }`, `xc-change` `{ value: string }` |
| `xc-search-settings` | To Ratio settings panel | `value: SearchSettings` | `xc-change` `{ value: SearchSettings }`, `xc-restore` when Restore defaults is pressed, also if nothing changes |
| `xc-chord-ratio` | Chord ratio pane; while the keyboard is open, and on a small phone on its side, one line that also has `+` (Add ratio) | `ratios: RatioText[]`, which may be unfinished | `xc-add` |
| `xc-sheet` | Modal sheet over a native `<dialog>`. Methods `show(opener, place?)`, `close()` | `heading`, `tall` | `xc-sheet-open`, `xc-sheet-close` |
| `xc-icon` | Inline SVG | `name` | |

Rules:

- **Controlled.** A component shows its properties and asks for changes with `xc-change`. It keeps internal state only
  for what nobody else needs: which row is open, the typed text of a setting, the ratio that Undo restores, a running
  hold-to-repeat timer.
- **Settings keep their text.** `Settings` and `SearchSettings` hold numbers, so `xc-settings-sheet` and
  `xc-search-settings` keep the text of each field as typed, valid or not. They replace it only when the number changes
  from outside to another value than the text has, when the sheet is shown again, and on Restore defaults. Showing
  `String(number)` for a valid text would turn `15.05` into `155` while it is typed.
- `xc-open-unit` and `xc-open-menu` are fired by the button itself, so `event.composedPath()[0]` is the `opener` of the
  sheet. `xc-choose` is fired by the row of the menu, because the next sheet needs its place. `xc-toggle`, `xc-restore`
  and `xc-add` are, too, because the tab needs the place of the button.
- A listener must read `event.detail` where it is attached. Because the events are composed, a component that handles a
  child's `xc-change` calls `stopPropagation()` and dispatches its own.
- `xc-send` is not stopped by anyone: `xc-app` handles it, and closes the sheet, because the history depends on the
  target. The tab sets `targets`, the tabs that the menu offers: `targetsFrom(tab)` from `src/ui/tabs.ts` for all others,
  and `SEND_TARGETS` for the result in Operations, which has Operations itself, too. A tab that takes a ratio is added to
  `SEND_TARGETS`, and nowhere else.
- `xc-result-ratio` takes a `Ratio` and not text, because results may be longer than what the parsers accept. For the
  same reason `xc-ratio-sheet` doesn't parse a read-only ratio; it asks `canBeInput` whether to offer Send to.
- `xc-result-ratio` keeps the same size button and menu when it becomes one line and back, so the sound goes on and the
  focus stays.
- What a polite live region says comes from a `SpokenText`, in `src/ui/spoken-text.ts`: it waits for 500 ms without a
  change.
- **A change that the parent announces itself**, such as a swap in `xc-operations-tab`: it sets `quiet` on `xc-ratio`
  and `xc-result-ratio` together with the new value. They then empty their live regions, and an error that comes with
  the value is no alert. The region of the parent, with `role="status"`, is always in the page and only its content is
  new each time: a region that is added together with its text is often not announced.
- `xc-operations-tab` remembers the value that a swap has asked for, and compares it with `value` by identity to know
  whether the swap is the last change. So the parent has to give back the same object.
- `xc-stepper-field` and `xc-number-field` don't show their `error`, only mark the box: whoever uses the field shows the
  text. Where `xc-stepper-field` is narrow, `steppersBelow` puts the steppers under the box, as the denominator has
  them. For fields that stand together, the parent sets `--xc-digits` to the digits of the longest number; without it,
  each counts its own.
- `xc-ruler` is 26 px high. Whoever uses it sets another height, and leaves 9 px free at both sides for the arrowhead.
- `xc-fraction` shows `?` for a number that is missing or wrong. One over 60 digits isn't: results can be that long.
- `xc-stepper-field` fires `xc-separator` when `/` is typed, and leaves the character out. `xc-ratio` then moves the
  focus from the numerator to the denominator, and ignores it in the denominator.
- `xc-chord-ratio`, `xc-size-button` and `xc-ratio-sheet` find out themselves whether their notes are audible, from
  their properties and `settingsContext`.
- `xc-chord-ratio` renders the same elements for the pane and for the line, and only its styles choose between them: the
  keyboard, or the size of the app in `ONE_LINE`. So the sound goes on when the keyboard opens or closes. It scrolls the
  number of the changed ratio to the middle also when its size changes, because the line appears only after the change.
- `xc-chord-ratio` compares the items of `ratios` by identity to find the one that was changed: keep the others as they
  are.
- The names of the two ways to play, Harmonic and Melodic, are in `src/ui/play-modes.ts`.
- `xc-ratio-sheet` has `Copied` beside the button and not in it: a status inside a button isn't announced.
- **Playback from the menu**: the component that opened `xc-ratio-sheet` handles `xc-play` by calling `play(mode)` on
  the `xc-size-button` of the ratio that the menu is about. So the sheet can close, and that button shows the playing
  state and stops the sound. For an open candidate in To Ratio, that is not the button of the input:
  `xc-candidate-details` leaves `xc-play` to `xc-to-tab`, which calls `play(mode)` on the `xc-ratio-row` around it, and
  the row passes it on to its size button.
- A control that can become unavailable while it has the focus (`−` at 1, a size that a stepper makes inaudible, Add
  ratio, the last selected prime) gets `aria-disabled="true"` and ignores the press. With `disabled`, the browser drops
  the focus to `<body>`.
- `xc-size-button` stops its sound when `cents` or `name` changes. In a container named `ratio` under 260 px, which
  `xc-ratio` has, it gets the smaller text and the two lines of the narrow variant. In one named `row`, which
  `xc-ratio-row` has around its line but not around its details, it follows the width of the list. How much room the
  other parts of the row need is written there in px: change it with them. In `ratio`, that room is 62 px, or what
  `--xc-beside-size` says: `xc-result-ratio` sets it, because its container has no menu button.
- A component that keeps a state beside its `value`, as `xc-chord-tab` does, fires `xc-change` first and then changes
  that state. So the parent renders first, and the next update of the component has both. The other way round, it would
  render once with the new state and the old value.
- **A paragraph that is replaced can scroll the page on an iPhone.** If another text changes in the same update, WebKit
  on iOS lays out the page while the old nodes are gone and the new ones aren't drawn yet, probably for the container
  queries. A page scrolled to its end is then too short for a moment, and moves up by what was missing. The same element
  with new children isn't enough. So the line above the result in `xc-operations-tab` keeps all its nodes, and only
  their texts change. Neither Playwright's WebKit nor a component test shows the scrolling, only a simulator or a phone.
- **The rows of `xc-chord-tab` have stable keys**, which the tab keeps itself, one for each ratio. By position, a box
  would lose the focus when a ratio above it is removed, and a swipe could go on with another ratio. The ratios can't be
  the keys: they can be equal, and typing replaces them. While a row slides out, taps still change the list, so the tab
  finds the ratio of `xc-remove` by its key. That event also comes when the user has left the tab in the meantime.
- **The swipe of a row** is in `SwipeToRemove`, from `src/ui/swipe.ts`. The line has `touch-action: pan-y pinch-zoom`,
  but not while the page is zoomed in. The swipe ends without removing on whatever could mean that the end of the touch
  gets lost, including a new touch and a change of the visible area.
- `xc-to-tab` searches only when its value changes, and makes rows only for the candidates that it shows.
- A click that puts something else under the pointer needs a `DoubleClickGuard`, from `src/ui/double-click.ts`: for
  500 ms, it ignores clicks in the place where the button was, and only there. The second click of a double click would
  press what is there by then. `xc-sheet` has one for its opener, `xc-to-tab` for the rows, **Search settings**,
  **Restore defaults** and **Show 50 more**, and `xc-chord-tab` for the rows, **Add ratio**, **Remove from chord** and
  **Undo**.
- A tap on a stepper counts when it ends (`click`), so scrolling with a finger on it changes nothing. A finger is
  captured by the innermost element that it touches, and then `pointerleave` comes only when it is lifted. So the icon in
  a stepper has `pointer-events: none`, and the stepper calls `releasePointerCapture` on itself.
- **iOS doesn't report the end of some touches.** The number of the box in use is selected on focus, and iOS shows a handle
  at each end of it. It takes the touches up to 45 px from the number for itself, until the box loses the focus, also
  after typing or a step. The page gets `pointerdown`, then at most the `click` of a short touch, and nothing at all of a
  longer one: no `pointerup`, `pointercancel` or `touchend`. Nothing tells such a touch from another one. These don't
  help: `preventDefault`, `touch-action`, changing the selection, and moving the focus away and back. So a finger or a
  pen held on a stepper steps only once where `mayLoseEnd()`, from `src/ui/lost-touch.ts`, says so. It calculates where
  the number is drawn from the styles of its box: change it with them.
  The next touch, wherever it is, then has a wrong `isPrimary: false`, so ask `isOnlyFinger()` from there.
- Whatever repeats or waits while something is pressed must also end without `pointerup`. A held stepper stops on its
  `click`, on a press anywhere, when the window loses the focus or is hidden, and when the on-screen keyboard opens or
  closes. `pressEnd()` takes a `click` as the end, too.
- Play buttons, steppers, the swap button, Normalize, the button that opens a row, Copy in an open candidate, Add ratio,
  Remove from chord, Undo, Search settings, and the primes, Sort and Restore defaults in there prevent the default of
  `mousedown`. Otherwise tapping one while typing takes the focus from the box, and the keyboard closes. The app then
  scrolls to the box, away from what was tapped. Sort does so only while the focus is outside it. `xc-segmented` doesn't
  do it by itself: its other users can replace the box that has the focus. Sort, and Play ratios in the settings, use
  `keepFocusInBox` from `src/ui/keep-focus.ts`. `xc-chord-ratio` does it for all of its line, because the chord ratio in
  there can have the focus, too: it scrolls with the arrow keys.

## Context

`src/ui/contexts.ts`:

```ts
export interface Services {
  readonly clipboard: ClipboardPort;
  readonly player: PlayerPort;
  readonly names: NameIndex | undefined; // undefined if the file couldn't be loaded
}
export const servicesContext = createContext<Services>('xc-services');
export const settingsContext = createContext<Settings>('xc-settings'); // unit, base note, play mode
export const chordFullContext = createContext<boolean>('xc-chord-full'); // 32 ratios: nothing can be sent to Chord
export const keyboardContext = createContext<boolean>('xc-keyboard'); // the on-screen keyboard is open
```

All but the first are consumed with `subscribe: true`. Tests provide fakes with a `ContextProvider` on a parent element.

## State

`src/core/state/app-state.ts`:

```ts
export type TabId = 'from' | 'to' | 'operations' | 'chord';
export type SizeUnit = { readonly kind: 'cents' } | { readonly kind: 'edo'; readonly edo: number };

export interface Settings {
  readonly unit: SizeUnit;
  readonly recentEdos: readonly number[]; // at most 10, latest first, an EDO unit included; shown ascending
  readonly baseNote: BaseNote;
  readonly playMode: 'together' | 'oneAtATime'; // Harmonic or Melodic
}
export interface AppState {
  readonly version: 2;
  readonly tab: TabId;
  readonly settings: Settings;
  readonly from: { readonly ratio: RatioText; readonly nameSearch: string };
  readonly to: {
    readonly kind: 'cents' | 'edo' | 'ratio';
    readonly cents: string;
    readonly steps: string;
    readonly edo: string;
    readonly ratio: RatioText;
    readonly search: SearchSettings; // always valid
  };
  readonly operations: {
    readonly first: RatioText;
    readonly operation: 'multiply' | 'divide' | 'power';
    readonly second: RatioText;
    readonly exponent: string;
    readonly normalize: boolean; // the result
  };
  readonly chord: { readonly ratios: readonly RatioText[] };
}
export const INITIAL_STATE: AppState; // the first-launch values of the UX documents
/** Also switches the tab. Throws RangeError if canBeInput(ratio) is false, or if the chord is full. */
export function sendTo(state: AppState, target: TabId, ratio: Ratio): AppState;
export function useEdo(settings: Settings, edo: number): Settings; // unit and recentEdos
```

`src/app/store.ts`:

```ts
export class Store {
  constructor(initial: AppState);
  readonly state: AppState;
  update(change: (state: AppState) => AppState): void; // notifies if the result is another object
  subscribe(listener: (state: AppState) => void): () => void; // returns the unsubscribe function
}
```

### Stored data

- One JSON string, through [`StatePort`](platform.md#ports). It is the whole `AppState`. It has no `bigint`: ratios are
  text.
- `src/app/save-changes.ts` saves 300 ms after the last change, and at once when the page is hidden (`visibilitychange`,
  `pagehide`).
- `parseState(json: string | null): AppState` in `core/state/parse-state.ts` never throws. It checks every field; a
  missing or wrong one gets its initial value, and the others are kept. In a list, only the wrong items are left out; if
  no recent EDO or no prime remains, the list gets its initial value.
- **Changing the shape**: adding a field needs nothing else, because it gets its initial value. When a field changes its
  meaning or name, increase `version` and add a function from the old version to the next one, with a test that has a
  stored example of the old version. Data of a version newer than the app's is ignored.
- **Version 1** always had the play mode `together`, although nobody could choose it. So it counts as missing there, and
  gets its initial value.

### Startup

`main.ts` loads the stored state and the names file at the same time, then creates `xc-app`. If the URL has no valid
tab, the stored tab opens. Last comes the [service worker](tooling.md#pwa).

## Tabs, history and sheets

| Tab | URL |
| --- | --- |
| From Ratio | `#/from` |
| To Ratio | `#/to` |
| Operations | `#/operations` |
| Chord | `#/chord` |

`src/app/navigation.ts` is the only code that touches `history` and `location`. No router library.

- Tabs are links, so changing tab adds a history entry. An unknown hash is replaced by the current tab.
- `xc-app` handles a plain tap on a tab link itself, with `Navigation.open`. So every `hashchange` comes from something
  else, such as Back. A tap with a modifier key is left to the browser, which opens a new window, for example.
- `xc-app` has two `xc-tab-bar` elements, one in the toolbar and one at the bottom, and hides one with `display: none`.
  So the order of the focus is right in both layouts.
- **Only the active tab is in the DOM.** Leaving a tab stops its sound and forgets what isn't in the state: the scroll
  position, the open row, Undo, whether the search settings are open.
- When the tab changes without a tap on a tab link (Send to, browser Back), focus the heading in the toolbar, which has
  `tabindex="-1"`. Otherwise the focus is lost with the old tab. Don't focus a box: that opens the keyboard. Where the
  focus is doesn't tell a tap from Back, because WebKit doesn't focus a link when it is tapped.
- **A sheet is a history entry** with the same URL, so browser Back closes it. Only one sheet is open at a time, and
  `Navigation` remembers it. `xc-app` calls `sheetOpened` and `sheetClosed` for the events of `xc-sheet`:

  | Event | What happens |
  | ----- | ------------------ |
  | `xc-sheet-open` | Remembers `event.composedPath()[0]`, the `xc-sheet`; pushes the entry |
  | `popstate` | Forgets the sheet, then calls its `close()` |
  | `xc-sheet-close` | If a sheet is still remembered: forgets it and calls `history.back()`, so that no dead entry stays |
  | `xc-choose` | `Navigation.replaceSheet` closes the menu and shows the next sheet in one step. That one takes over the entry, so Back leads to the calculator, and an update finds no moment without a sheet |
  | `xc-send` | Forgets the sheet and calls its `close()`; replaces the entry with the target tab, so Back returns to the source tab. `replaceState` fires no event, so it sets the tab in the same step |
  | `xc-send` to the current tab (Operations) | Only closes the sheet |

- On a reload with a sheet entry on top, the sheet stays closed. A new version doesn't reload the page while a sheet is
  open: see [PWA](tooling.md#pwa).

## Sheets

`xc-sheet` uses `<dialog>` with `showModal()`, which brings the focus trap, Escape and the backdrop. Sheets sit in the
browser's top layer, so they work inside any component.

- `show(opener)` and `close()`, and no `open` property: with one, every parent would have to hear of each way to close,
  or the next tap would open nothing. Sheets that wrap `xc-sheet` pass both methods on.
- The `<dialog>` is as large as the window and has the colour of the scrim; the sheet is a `<section>` in it.
  `::backdrop` can't read our tokens in the older browsers of the build target.
- So a tap outside has the dialog itself as its target. Check `pointerdown` as well as `click`: when text is selected
  with the mouse and the button is released outside, the target of the `click` is also the dialog.
- The `<dialog>` has `tabindex="-1"`. Without it, the Tab key also stops at the dialog itself in WebKit and Firefox, and
  its focus ring is outside the window. The HTML standard doesn't allow `tabindex` on a dialog, but all three
  engines follow it, and a listener that moves the focus on would have to guess the direction.
- The second click of a double click on `opener` lands where the sheet is now, so `xc-sheet` has a `DoubleClickGuard`
  (see [Components](#components)). A tap outside works at once. A sheet that the menu opens gets the menu button as its
  `opener`, for the focus, and the place of the pressed row as `place`, for the guard.
- On closing, focus `opener`. The dialog's own return of the focus isn't enough: WebKit doesn't focus a button when it
  is tapped.
- `close()` returns the focus and fires `xc-sheet-close` before it returns, and doesn't wait for the `close` event of the
  dialog. That one may come after `hashchange`, and would take the focus away from the heading of the new tab.
- WebKit shows the focus ring whenever a dialog moves the focus, also after a tap, and its other guesses differ between
  Linux and Safari. So `xc-sheet` moves the focus itself, with `focusVisible: isKeyboardInUse()` from
  `src/ui/last-input.ts`.
- So a `keydown` listener that closes the sheet prevents the default. Otherwise the same Enter presses `opener`, which
  has the focus again, and the sheet reopens.
- While Enter is held, browsers press the focused button again and again. `xc-sheet` ignores the repeated keys, and
  every button that opens a sheet has to do it too: `@keydown=${ignoreHeldEnter}`, from `src/ui/held-enter.ts`. Play
  buttons do it as well, or the sound starts and stops all the time, and so do the buttons of `xc-operations-tab`,
  **Swap the ratios** and **Normalize**.
- A sheet always opens at the top. Browsers bring back the old scroll position of a dialog, so `show` resets it, after
  `showModal()`: a closed dialog can't be scrolled.
- With `tall`, the sheet is as tall as the screen allows, whatever is in it, so that it doesn't jump while the user
  types. Its content then fills it and scrolls in parts: in `xc-name-search-sheet`, only the list. While the keyboard is
  open on a phone on its side, it is also as wide as the app.
- In `xc-name-search-sheet`, an Enter in the field closes the sheet only for a valid ratio. It ignores a repeated key:
  that Enter is still held from opening the sheet, and a kept ratio would be used at once.
- `xc-name-search-sheet` moves the focus on from Close to its field in the same step, still inside the tap. Otherwise
  iOS doesn't open the keyboard. It has rows only while it is open, because an empty field lists every interval.
  `content-visibility: auto` would draw them faster, but their heights then change while the list scrolls.
- The dialog also covers the part of the window behind the keyboard. Only its grid row, in which the sheet stands, is
  `--xc-visible-height` high, so the sheet ends above the keyboard. The row is at least 56 px high, for a box with the
  space around it.

## Layout and scrolling

- `xc-app` is `position: fixed` at the top, as high as the visible area, and doesn't scroll. It is a flex column of
  toolbar, active tab and tab bar. Components can ask for its size, also from nested shadow roots:
  `@container app (max-height: 299px)`.
- **Name a container on an element inside the shadow root, never in a `:host` rule.** Safari on iOS 27.3 doesn't find a
  container that is named on the host from nested shadow roots. Playwright's WebKit 27.2 does, so the tests of the
  layout don't notice; one in `tests/e2e/layout.spec.ts` looks for such names. That is why `xc-app` has a
  `<div class="app">` with `container: app / size`.
- **Each tab has its own scroller**: the tab is a flex column that fills its height, with a scrolling part (`min-height:
  0; overflow: auto`) and after it what must stay visible, such as the result in Operations or the chord ratio. In
  Operations, that is so only while the keyboard is open; otherwise the result scrolls with the rest. In Chord, the list
  is `flex: 0 1 auto`, followed by Add ratio; the pane is in a row of its own at the bottom, or in the second column.
  Where the app is low, the chord ratio in the pane gets lower and scrolls earlier: with one column so that the list
  keeps some room, down to one line; with two so that the pane fits.
- The search bar of From Ratio is always the first in the DOM, and only `grid-template-areas` in `xc-from-tab` put it
  above the ratio, below it or in the other column. So the order of the focus stays, and nothing is rendered anew when
  the phone is turned or the keyboard opens.
- While the keyboard is open on a phone on its side, From Ratio and To Ratio have two columns that scroll separately,
  each as high as the visible area. `xc-ratio` is a flex column: its numbers shrink and scroll
  (`flex: 0 1 auto; min-height: 44px; overflow: auto`), and the line with the size stays below them. The other column has
  `overflow: auto`. In To Ratio, it starts at the top again for another input, but not for another search setting: those
  are in that column.
- **Opening a row** closes the one that was open, maybe above it. `OpenRow`, from `src/ui/open-row.ts`, scrolls by as
  much as that moved the tapped line, so that it stays under the finger. Then it scrolls to the row as far as there is
  room, its line first.
- In Chord, the focus may be in the row that closes. If it is in a number and another row opens, it goes to the numerator
  there, so that the keyboard stays open. Otherwise it goes to the line that was tapped.
- **Opening the search settings** scrolls to them as far as there is room, their button first. Without a valid input they
  are only hidden, so that they keep a text that is wrong. When they close while the focus is in them, it goes to their
  button.
- **A changed search setting stays under the finger.** The line above the settings may then break in another way, and
  the list below them may get too short for the scroll position. `xc-to-tab` scrolls by as much as they moved, and where
  that isn't enough, it makes the header higher or lets the end be scrolled further, until the next change.
- **The page keeps its height while it is scrolled**, in From Ratio and Operations, so that it doesn't move when the prime
  factors and the names get shorter. `keepPlace`, from `src/ui/keep-place.ts`, runs in `willUpdate`: before the update,
  because correcting the scroll position afterwards would be too late for an iPhone. It gives an invisible `::before` of
  the scroller the height that reaches the bottom of what is visible, and at most the one that the page has. At the top,
  and in the update in which the on-screen keyboard opens or closes, that is 0. It then reads the height back, which lays
  out the page at once: without that, iOS scrolls all the same, because it lays out the shorter content before the new
  height. Only `tests/ios/keep-place.yaml` notices that. Where the results scroll in a column of their own, with the
  keyboard open on a phone on its side, nothing is kept: the steppers are in the other column.
- Don't use `position: sticky` inside a scroller: it covers the focused box, unless `scroll-padding-bottom` is set to
  its height.
- `xc-stepper-field`, `xc-number-field` and `xc-text-field` call `showBox`, from `src/ui/show-box.ts`, on their box when
  it gets the focus. It scrolls to the box, with its label and its error as far as there is room. WebKit leaves a box
  partly cut off when the focus comes with the Tab key. A listener further up isn't enough: `focusin` doesn't leave a
  shadow root when the focus moves within it.
- A box that gets an error calls `showNewError`, which scrolls to it; `xc-stepper-field` and `xc-number-field` not for
  an error that they have from the start, as after a restart. If another box has the focus, it scrolls to that one
  instead, because the line of the error may have pushed it out of view.
- **A scroller cuts off the focus rings of its controls**, which reach 5 px outside them:
  - At rest, the scroller needs a padding of at least 5 px, or 6 px as in `xc-sheet`. Where the layout has no room for
    it, a negative margin of the same size makes up for it.
  - After scrolling, nothing is needed: `baseStyles` gives the control that shows its ring a `scroll-margin`, so browsers
    scroll to the ring, too. A tap shows no ring, so it doesn't scroll. A control whose ring is inside, such as the box
    of `xc-stepper-field`, sets the margin to 0.
  - Firefox doesn't scroll to a focused control that is partly visible. `src/app/show-focus.ts` does it after the Tab key.
  - WebKit doesn't either when an arrow key moves the focus to a native radio button, which doesn't even match
    `:focus-visible` then. So after an arrow key, `xc-segmented` shows the ring and scrolls to the button itself.
  - Firefox lets the keyboard focus the scroller itself, too. If something around it would cut off its ring, put the ring
    inside, as in `tabStyles`.
- All four safe areas matter, because the orientation isn't locked: an iPhone on its side has 47 px left and right.

## On-screen keyboard

`src/app/visible-area.ts` listens to `resize` and `scroll` of `visualViewport`, and to `resize` of the window:

- `--xc-visible-height` on `xc-app` is `visualViewport.height × scale`. With the scale, pinch zoom doesn't change it. It
  is at least 50 px, enough for one box: Safari can report 9 px where 52 can be seen. With the keyboard for text, only 42
  can be seen, but the box of the name search ends at 50.
- The keyboard is open if `document.documentElement.clientHeight` is more than 150 px larger than that. The keyboard
  covers the page without changing its layout height, while a lower browser window changes both. So this needs no
  history, and it holds after turning the phone.
- Components get it from `keyboardContext`. The attribute `data-keyboard` on `xc-app` is only for its own styles:
  selectors in a nested shadow root can't see it, and `:host-context()` works only in Chromium.
- **A sheet that opens while the user types** takes the focus from the box, but Safari reports for 0.45 s more that the
  keyboard is open. The sheet would stand above the keyboard for that time and then drop under the finger. So `xc-app`
  calls `keyboardCloses()`, and all of the page counts as visible until the next change. It doesn't if the sheet has
  moved the focus to its own box, as the name search does. If a box is tapped before the keyboard is gone, Safari
  reports no change at all. So when a box gets the focus, `xc-app` calls `keyboardStays()`, and Safari's old answer counts
  again. It also does after a second without a change. The iPhone app reports the change within a frame or two.
- Every box fires `xc-box-focus` through `showBox`. `focusin` isn't enough: it doesn't leave a shadow root if the focus
  moves within it, as from the list of a sheet to its box.
- If the browser has scrolled the window, scroll it back to 0, but only while `scale` is 1: when zoomed, `scrollY` moves
  with the part of the page that is seen.
- When the keyboard opens, closes or changes its height, `xc-app` calls `showLastBox`, which shows the last box that had
  the focus. The browser scrolls before the height changes, so without this the box can end up hidden. The focused
  element isn't enough: when the keyboard closes, the box has already lost the focus. If the box is in an open row of a
  list, as in Chord, it shows the whole row, or as much as there is room for, but always the box.
- When something else changes the visible height, such as the low bar that iOS shows with a hardware keyboard, `xc-app`
  calls `showFocusedBox`: a box that has the focus stays visible, and otherwise nothing scrolls.
- While the keyboard is open, `--xc-safe-bottom` is 0, because the keyboard covers that edge of the screen.
- Where the UX hides the toolbar, hide it only from the eye, as with the heading, and not with `display: none`. A sheet
  that closes while the keyboard is open returns the focus to a button there. The same goes for other openers.

A tap can open the keyboard by focusing a box that it has just added (Add ratio), if nothing slower than Lit's
`updateComplete` is awaited before `focus()`. If the keyboard is open already, it stays open.

Visible height in px on an iPhone 17e simulator (iOS 27.3), status bar included:

| | App | Safari |
| - | --- | ------ |
| Portrait, 390×844 | 844, with the keyboard 474 | 699, with the keyboard 395 |
| On its side, 844×390 | 390, with the keyboard 151 to 155 | 326, with the keyboard 87 to 91 |
| On its side, several browser tabs open | | 280, with the keyboard 9 to 45 |

When the phone is turned while the keyboard is open, Safari may report 9 to 55 px, also with one tab.

## Input on iOS

- `inputmode="numeric"` has no minus sign and no `/`, and neither keyboard has a Return key. `decimal` has the separator
  of the system's language.
- The bar above the keyboard has previous, next and Done, which blurs the box. Nothing may depend on Enter.
- Boxes need a font of at least 16 px, or Safari zooms the page. Use `max(16px, …)`.
- A radio button with `appearance: none` keeps the size of the system's own one, also with `inset: 0`, until it gets a
  `width` and a `height`. Playwright's WebKit doesn't show this.
- Never use `type="number"`: it drops invalid text, which we must show.

## Pasting

- **Into a box**: handle the `paste` event. If `parsePastedRatio` accepts the text, prevent the default and set both
  numbers. Otherwise let the browser paste the text; the box then says what is wrong with it.
- **From the menu**: call `clipboard.readText()` directly in the click handler, before any `await`, or the browser
  refuses.
- **A refusal comes in the middle of a tap.** On iOS, a tap beside the [Paste bubble](platform.md#clipboard) refuses when
  the finger comes down, and the same tap then also presses what is under it. The error makes the sheet higher, so shown
  at once it would move another item, such as Copy, under the finger. So `xc-ratio-sheet` waits for `pressEnd()` from
  `src/ui/last-input.ts`, and drops the answer if the tap was another choice.
- **An error stays until the next answer**, for the same reason: without it the sheet would be lower, and a second tap on
  Paste, or a tap beside the bubble, would press Copy and replace what the user wants to paste. Every error waits for
  `pressEnd()`, because it may be longer or shorter than the one before. It is a new element each time, so that screen
  readers announce the same error again.
- An answer that comes after the menu was closed, or after another choice, is ignored.

## Styles

- `src/app/page.css` styles the page itself: the fonts, the background of `html`, and its font size. The background is
  written there as a colour for each theme, because `html` can't read the tokens of `xc-app`. `index.html` links it, so
  the page has its colour before the script runs.
- `src/ui/styles.ts` has what components share: `baseStyles` (box sizing, focus ring, plain buttons and boxes),
  `toggleStyles` (a button that is on or off), `listStyles` (a list of buttons in a sheet), `linkStyles` (links in the
  content), `sectionStyles` (the sections of a sheet, with their headings), `tabStyles` (the scroller of
  a tab), `columnStyles` (the two columns of From Ratio and To Ratio), `numberBoxStyles` (the large box of a number),
  `errorStyles` (what is wrong with a number, on the line of its size), `VISUALLY_HIDDEN` (what only screen readers
  get), and `WIDE`, `LOW`, `ONE_LINE`, `VERY_LOW`, `LOWEST` and `ONLY_BOX`, the conditions of the
  [layouts](../ux/README.md#layout) for `@container app`. `VERY_LOW` is for the open keyboard, but alone it also matches
  a low desktop window: combine it with `keyboardContext`, or in `xc-app` with `data-keyboard`.
- **Text follows the size that the user set in the system.** On iOS only, inside
  `@supports (-webkit-touch-callout: none)`, `html` has `font: -apple-system-body`. That makes `1rem` 17 px by default
  and 14 to 53 px with other settings, also with our own font; elsewhere it is the browser's 16 px. On macOS the same
  font has another size, so keep the condition. Text sizes are multiples of `--xc-u`, which goes from 1 px at the
  default setting to 1.35 px, for example `calc(15 * var(--xc-u))`:

  | Where | `--xc-u` |
  | ----- | -------- |
  | iOS, inside the same `@supports` | `calc(clamp(17px, 1rem, 23px) / 17)` |
  | Elsewhere | `calc(clamp(16px, 1rem, 21.6px) / 16)` |

- `src/ui/tokens.css` defines the design tokens on `xc-app`, with the dark theme in `prefers-color-scheme: dark`
  (`GEN-2`). Components use only tokens, and container queries instead of media queries.
- The font is the npm package `@fontsource-variable/archivo`, file `standard.css` (weight and width axes, family
  `Archivo Variable`). It is bundled, never loaded from a font service. It has several files, and the browser loads one
  when a character of it is shown: `ă`, in the copyright notice, isn't in the file with the basic letters. Superscript
  characters other than `¹²³` are in another one, too, so write powers with `<sup>`.

## Accessibility

`GEN-1`: WCAG 2.2 level AA, with a keyboard and with a screen reader. The UX documents have the roles, names, sizes and
contrasts. In the code:

- IDs don't work across shadow roots, so `aria-describedby`, `aria-labelledby` and `for` need both elements in the same
  one. A box that gets its error from outside, such as those in `xc-ratio`, repeats the text in a `hidden` element of
  its own shadow root and points to that. The visible text keeps its `role="alert"`.
- The viewport `<meta>` never limits zoom. Pinch zoom covers text sizes over the limit of `--xc-u`, up to the 200% of
  WCAG 1.4.4. In the app, Capacitor turns it off unless `zoomEnabled` is set. Buttons that are tapped quickly need
  `touch-action: manipulation`, or a double tap zooms.
- `<html lang="en">`. The app is in English only (`GEN-3`): texts are written in the components, without a translation
  library, and `core/format.ts` never uses the system's language.

Accessible names come from the UX documents and are the contract for all tests: Playwright, Vitest and Maestro find
elements by role and name, never by CSS class or test ID. Changing a label means changing tests and documents with it.
