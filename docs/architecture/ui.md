# UI and state

`src/ui/` (components) and `src/app/` (shell). The look, texts, labels and behaviour are in [`../ux/`](../ux/README.md);
this document covers what the code needs on top of them.

## Components

Lit 3 with decorators, shadow DOM, one element per file, file name = tag name, class name in PascalCase (`XcRatio`).
Every event bubbles and is composed. Its detail type is exported next to the component.

| Tag | What it is | Properties | Events |
| --- | ---------- | ---------- | ------ |
| `xc-app` | Shell: owns the store, contexts, tabs, visible area | | |
| `xc-toolbar` | Tab name, unit button, settings button | `heading` | `xc-open-unit`, `xc-open-settings` |
| `xc-tab-bar` | Links to the four tabs | `current: TabId` | none, they are links |
| `xc-unit-sheet` | Interval size unit | `settings` | `xc-change` `{ value: Settings }` |
| `xc-settings-sheet` | Base note, play mode, about | `settings` | `xc-change` `{ value: Settings }` |
| `xc-from-tab`, `xc-to-tab`, `xc-operations-tab`, `xc-chord-tab` | The tabs | `value`: the tab's state slice | `xc-change` `{ value }`: the new slice |
| `xc-ratio` | Editable ratio | `value: RatioText`, `label`, `targets: TabId[]` | `xc-change` `{ value: RatioText }` |
| `xc-result-ratio` | Read-only ratio | `ratio: Ratio`, `label`, `targets: TabId[]` | |
| `xc-ratio-sheet` | The ratio menu | `value: RatioText` or `ratio: Ratio` (read-only), `targets` | `xc-change` `{ value: RatioText }`, `xc-send` `{ ratio: Ratio, target: TabId }` |
| `xc-ratio-row` | One line of a list, with a slot for its details | `value: RatioText`, `error?`, `tolerance?`, `open` | `xc-toggle` |
| `xc-fraction` | Small static fraction | `value: RatioText` | |
| `xc-ruler` | The fraction bar | `cents?`, `error?`, `tolerance?` | |
| `xc-size-button` | The size, which plays the interval | `cents`, `name` | |
| `xc-stepper-field` | Integer box with `−` and `+`; also the exponent, with `±` | `value: string`, `label`, `min`, `max?`, `signed`, `error?` | `xc-change` `{ value: string }`, `xc-separator` |
| `xc-text-field` | Plain field with label, unit and error | `value: string`, `label`, `mode: 'numeric' \| 'decimal' \| 'text'`, `error?` | `xc-change` `{ value: string }` |
| `xc-segmented` | Radio group | `options`, `value`, `label` | `xc-change` `{ value: string }` |
| `xc-factorization` | Prime factors of a ratio | `ratio` | |
| `xc-interval-names` | Names, with the wiki link | `ratio` | |
| `xc-name-search-sheet` | Find an interval by name | `query` | `xc-select` `{ ratio: Ratio }`, `xc-change` `{ value: string }` |
| `xc-search-settings` | To Ratio settings panel | `value: SearchSettings` | `xc-change` `{ value: SearchSettings }` |
| `xc-chord-ratio` | Chord ratio pane | `ratios`, `error?` | |
| `xc-sheet` | Modal sheet over a native `<dialog>` | `heading`, `open` | `xc-sheet-open`, `xc-sheet-close` |
| `xc-icon` | Inline SVG | `name` | |

Rules:

- **Controlled.** A component shows its properties and asks for changes with `xc-change`. It keeps internal state only
  for what nobody else needs: which row is open, the text of an invalid setting, the ratio that Undo restores, a running
  hold-to-repeat timer.
- A listener must read `event.detail` where it is attached. Because the events are composed, a component that handles a
  child's `xc-change` calls `stopPropagation()` and dispatches its own.
- `xc-send` is not stopped by anyone: `xc-app` handles it. The tab sets `targets`, the tabs that the menu offers: all
  others, and for the result in Operations also Operations itself.
- `xc-result-ratio` takes a `Ratio` and not text, because results may be longer than what the parsers accept. For the
  same reason `xc-ratio-sheet` doesn't parse a read-only ratio; it asks `canBeInput` whether to offer Send to.
- `xc-stepper-field` fires `xc-separator` when `/` is typed, and leaves the character out. `xc-ratio` then moves the
  focus from the numerator to the denominator, and ignores it in the denominator.
- `xc-chord-ratio` and `xc-size-button` find out themselves whether their notes are audible, from their properties and
  `settingsContext`.

## Context

```ts
export interface Services {
  readonly clipboard: ClipboardPort;
  readonly player: PlayerPort;
  readonly names: NameIndex | undefined; // undefined if the file couldn't be loaded
}
export const servicesContext = createContext<Services>('xc-services');
export const settingsContext = createContext<Settings>('xc-settings'); // unit, base note, play mode
export const chordFullContext = createContext<boolean>('xc-chord-full'); // 32 ratios: nothing can be sent to Chord
```

The last two are consumed with `subscribe: true`. Tests provide fakes with a `ContextProvider` on a parent element.

## State

`src/core/state/app-state.ts`:

```ts
export type TabId = 'from' | 'to' | 'operations' | 'chord';
export type SizeUnit = { readonly kind: 'cents' } | { readonly kind: 'edo'; readonly edo: number };

export interface Settings {
  readonly unit: SizeUnit;
  readonly recentEdos: readonly number[]; // most recent first, at most 5; shown in ascending order
  readonly baseNote: BaseNote;
  readonly playMode: 'together' | 'oneAtATime';
}
export interface AppState {
  readonly version: 1;
  readonly tab: TabId;
  readonly settings: Settings;
  readonly from: { readonly ratio: RatioText };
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
  };
  readonly chord: { readonly ratios: readonly RatioText[] };
}
export const INITIAL_STATE: AppState; // the first-launch values of the UX documents
export function sendTo(state: AppState, target: TabId, ratio: Ratio): AppState; // also switches the tab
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
- Saved 300 ms after the last change, and at once when the page is hidden (`visibilitychange`, `pagehide`).
- `parseState(json: string | null): AppState` in `core/state/parse-state.ts` never throws. It checks every field; a
  missing or wrong one gets its initial value, and the others are kept.
- **Changing the shape**: adding a field needs nothing else, because it gets its initial value. When a field changes its
  meaning or name, increase `version` and add a function from the old version to the next one, with a test that has a
  stored example of the old version. Data of a version newer than the app's is ignored.

### Startup

`main.ts` loads the stored state and the names file at the same time, then creates `xc-app`. If the URL has no valid
tab, the stored tab opens.

## Tabs, history and sheets

| Tab | URL |
| --- | --- |
| From Ratio | `#/from` |
| To Ratio | `#/to` |
| Operations | `#/operations` |
| Chord | `#/chord` |

`src/app/navigation.ts` is the only code that touches `history` and `location`. No router library.

- Tabs are links, so changing tab adds a history entry. An unknown hash is replaced by the current tab.
- Opening a sheet pushes an entry with the same URL. Browser Back (`popstate`) closes the sheet. Closing it in another
  way calls `history.back()`, so that no dead entry stays behind. Only one sheet is open at a time.
- "Send to" from a sheet replaces the sheet's entry with the target tab, so Back returns to the source tab.
  `replaceState` fires no event: set the tab in the same step.
- On a reload with a sheet entry on top, the sheet stays closed.

## Sheets

`xc-sheet` uses `<dialog>` with `showModal()`, which brings the focus trap, Escape and the backdrop. Sheets sit in the
browser's top layer, so they work inside any component.

- A tap on the backdrop has the dialog itself as its target.
- On closing, the dialog returns the focus to the element that had it. WebKit doesn't focus a button when it is tapped,
  so call `focus()` on the button before opening the sheet.
- Limit the height with `--xc-visible-height`, or the keyboard covers the sheet.

## On-screen keyboard

`src/app/visible-area.ts` sets `--xc-visible-height` and `data-keyboard` on `xc-app`:

- Listen to `resize` and `scroll` of `visualViewport`. The visible height is `height × scale`, so that pinch zoom isn't
  taken for a keyboard. The keyboard is open when it is more than 150 px below the largest value seen since the last
  change of width.
- `xc-app` is `position: fixed` at the top with that height; only the content between toolbar and tab bar scrolls. If
  the browser has scrolled the window anyway, scroll it back to 0.
- After the keyboard opens, scroll the focused element into view with `block: 'nearest'`. The browser scrolls before the
  height changes, so without this the box can end up hidden. `document.activeElement` stops at the first shadow root:
  follow `shadowRoot.activeElement` down.

Checked on an iPhone 17e simulator (390×844, iOS 27.3): 474 px stay visible in the app and 395 px in Safari.

So little is left in Safari that a result which must stay visible (the chord ratio, the result in Operations) can't be
part of the scrolling content while the keyboard is open. Put it below the scroller, at the bottom of the visible area.
Don't use `position: sticky` inside the scroller for it: `scrollIntoView` then leaves the focused box behind it, unless
`scroll-padding-bottom` is set to its height.

## Input on iOS

- `inputmode="numeric"` has no minus sign and no `/`, and neither keyboard has a Return key. `decimal` has the separator
  of the system's language.
- The bar above the keyboard has previous, next and Done, which blurs the box. Nothing may depend on Enter.
- Boxes need a font of at least 16 px, or Safari zooms the page.
- Never use `type="number"`: it drops invalid text, which we must show.

## Pasting

- **Into a box**: handle the `paste` event. If `parsePastedRatio` accepts the text, prevent the default and set both
  numbers. Otherwise let the browser paste the text.
- **From the menu**: call `clipboard.readText()` directly in the click handler, before any `await`, or the browser
  refuses.

## Styles

- `src/ui/tokens.css` defines the design tokens on `xc-app`. Components use only tokens, and container queries instead
  of media queries.
- The font is the npm package `@fontsource-variable/archivo`, file `standard.css` (weight and width axes, family
  `Archivo Variable`). It is bundled, never loaded from a font service. Superscript characters other than `¹²³` are in a
  second font file, so write powers with `<sup>`.

## Accessibility

Accessible names come from the UX documents and are the contract for all tests: Playwright, Vitest and Maestro find
elements by role and name, never by CSS class or test ID. Changing a label means changing tests and documents with it.
