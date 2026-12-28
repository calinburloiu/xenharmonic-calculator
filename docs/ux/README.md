# UX design

How the app looks and behaves. What it must do is in [`../requirements.md`](../requirements.md); how it is built is in
[`../architecture/`](../architecture/README.md).

- **Canvas** with every view, the dark theme, desktop, and the alternatives that were considered (page "Choices"):
  <https://claude.ai/artifact/Dbo8yJLmhrwu9FjgJj94qi>. It is private to the project owner.
- **[`sketches/`](sketches/)** has each final sketch as one HTML file that opens in any browser. The sketches are
  responsive and follow the system theme, so compare the app with them at 320, 390 and 1280 px, light and dark. Where a
  sketch and a document disagree, the document wins. They quote a few interval names, which are under
  [CC BY-NC-SA 4.0](../../data/xen-wiki/README.md#license).

| Document | Covers | Sketches |
| -------- | ------ | -------- |
| [Ratio component](ratio-component.md) | The fraction, its ruler, steppers, menu, rows, playback | [`ratio-component`](sketches/ratio-component.html), [`ratio-menu`](sketches/ratio-menu.html), [`ratio-menu-paste-error`](sketches/ratio-menu-paste-error.html) |
| [From Ratio](from-ratio.md) | Tab, name search | [`from-ratio`](sketches/from-ratio.html) (working prototype), [`-edo`](sketches/from-ratio-edo.html), [`-error`](sketches/from-ratio-error.html), [`-unnamed`](sketches/from-ratio-unnamed.html), [`-octave`](sketches/from-ratio-octave.html), [`name-search`](sketches/name-search.html), [`name-search-none`](sketches/name-search-none.html) |
| [To Ratio](to-ratio.md) | Tab, search settings, candidates | [`to-ratio`](sketches/to-ratio.html), [`-settings`](sketches/to-ratio-settings.html), [`-from-ratio`](sketches/to-ratio-from-ratio.html), [`-none`](sketches/to-ratio-none.html) |
| [Ratio Operations](ratio-operations.md) | Tab, operation picker, exponent | [`operations`](sketches/operations.html), [`-typing`](sketches/operations-typing.html), [`-power`](sketches/operations-power.html), [`-large`](sketches/operations-large.html), [`-error`](sketches/operations-error.html) |
| [Chord](chord.md) | Tab, chord ratio pane | [`chord`](sketches/chord.html), [`-edit`](sketches/chord-edit.html), [`-below`](sketches/chord-below.html), [`-error`](sketches/chord-error.html), [`-empty`](sketches/chord-empty.html) |
| [Toolbar](toolbar.md) | Interval size unit, settings, about | [`unit-picker`](sketches/unit-picker.html), [`settings`](sketches/settings.html) |

## Principles

1. **A slide rule for ratios.** A slide rule multiplies by adding lengths on a logarithmic scale, which is what
   intervals do. So the bar of every fraction is a ruler of one octave, with a needle at the interval's position. This
   is the one decorative idea, and it carries information. Everything else stays plain.
2. **Numbers first.** Numbers are the largest and darkest things on the screen. Labels are small and few.
3. **The result is always visible.** It updates on every key press, and the on-screen keyboard never covers it.
4. **One thumb.** Frequent controls sit in the lower two thirds of the screen or on the ratio itself. Every touch target
   is at least 44×44 px.
5. **Say what is wrong where it is wrong.** Input is never changed or dropped silently.

## Navigation

- Four tabs: **From Ratio**, **To Ratio**, **Operations**, **Chord**. On a phone they are a bar at the bottom, with an
  icon above each label. The heading of the third tab is "Ratio Operations"; its tab label is shorter so that it fits at
  320 px.
- The toolbar at the top has the tab's name, the interval size unit and the settings. It is the same in every tab.
- Secondary views (menu, unit, settings, name search) are **sheets**: they slide up from the bottom on a phone and are
  centred dialogs on desktop. Close, Escape, the browser's Back and a tap outside dismiss them. Focus moves into the
  sheet, stays in it, and returns to the control that opened it.
- There are no toasts. Feedback appears where the action happened.

## Layout

| Width of the app | Layout |
| ---------------- | ------ |
| Under 840 px | One column, 16 px side margins, tabs at the bottom. |
| 840 px and over | Tabs in the top bar next to the app's name. Input in a left column (up to 420 px), results on the right, 48 px apart, 1040 px in all. Operations stays one column of 760 px. |

Use container queries on the app's width, not media queries. The ratio component has its own rule (see its document).

**On-screen keyboard.** While it is open, the app is as tall as the visible area and its root has the attribute
`data-keyboard`. Then the tab bar is hidden, the result in Operations and the chord ratio shrink to one line, and "Add
ratio" is hidden. That line is pinned to the bottom of the visible area, and the rest scrolls above it. The sketches
leave 474 px of 844 visible, as in the app; mobile Safari leaves only 395 px. Both include the 47 px of the status bar.
See [On-screen keyboard](../architecture/ui.md#on-screen-keyboard).

**Safe areas.** The toolbar adds the top inset and the tab bar and sheets add the bottom inset, through `--xc-safe-top`
and `--xc-safe-bottom`.

## Design tokens

CSS custom properties on `xc-app`. Both themes follow the system; there is no setting for it.

| Token | Light | Dark | Use |
| ----- | ----- | ---- | --- |
| `--xc-ground` | `#DDE9E3` | `#0F2520` | Page and sheets |
| `--xc-surface` | `#F6FAF8` | `#1A362F` | What can be edited, tab bar, open rows |
| `--xc-control` | `#C9DAD2` | `#2A4C43` | Buttons, unselected segments, row dividers |
| `--xc-line` | `#668277` | `#6E9185` | Borders of fields, chips and read-only ratios |
| `--xc-ink` | `#10302A` | `#E6F2ED` | Text, ruler |
| `--xc-ink-2` | `#3F5C53` | `#A9C4BA` | Secondary text |
| `--xc-accent` | `#0A5B49` | `#86D9BC` | Selected state, focus ring, links, `−` `+` and play icons |
| `--xc-on-accent` | `#FFFFFF` | `#0B241E` | Text on the accent |
| `--xc-needle` | `#B9350C` | `#FF9B5E` | The needle and the `1/1` mark. Nothing else |
| `--xc-error` | `#A30F45` | `#FFA3BB` | Errors, always with a text |
| `--xc-scrim` | `rgb(10 32 27 / .45)` | `rgb(0 0 0 / .6)` | Behind sheets |

All text pairs reach 4.5:1 and all borders and marks 3:1 (computed).

| Token | Value | | Token | Value |
| ----- | ----- | - | ----- | ----- |
| `--xc-text-s` | 13px | | `--xc-r-control` | 10px |
| `--xc-text-m` | 15px | | `--xc-r-body` | 14px |
| `--xc-text-l` | 17px | | `--xc-r-sheet` | 20px |
| `--xc-text-xl` | 20px | | `--xc-touch` | 44px |
| `--xc-1` `-2` `-3` `-4` `-6` | 4, 8, 12, 16, 24px | | | |

Sizes outside the scale: tab labels 12 px; ratio numbers, see the ratio component.

**Type.** One family, [Archivo](https://fonts.google.com/specimen/Archivo) (SIL Open Font License), as a variable font
with weight 400–700 and width 62–100. How it is bundled is in [Styles](../architecture/ui.md#styles). Its width axis
lets long numbers get narrower before they get smaller. Always set `font-variant-numeric: tabular-nums lining-nums`.
Weights: 400 text, 600 labels and headings, 550 ratio numbers. `♯` and `♭` are not in the font and fall back to
`system-ui`.

**Focus.** 3 px solid accent, 2 px outside the control; inside the box for ratio numbers.

**Motion.** Sheets slide in 200 ms, chevrons turn in 150 ms. With `prefers-reduced-motion: reduce`, both change at once.

**Icons.** Inline SVG, 24 px grid, 2 px stroke, `aria-hidden`. Take the paths from the sketches.

## Number formats

| What | Format | Examples |
| ---- | ------ | -------- |
| Size in cents | One decimal, no plus sign | `386.3¢`, `−386.3¢` |
| Size in an EDO | Steps `\` EDO, a space, signed offset | `18\31 +5.2¢`, `−10\31 +0.8¢` |
| Error, offset | Always signed, one decimal | `−13.7¢`, `+0.1¢` |
| Exactly zero | No sign | `0.0¢`, `12\12 0.0¢` |
| Not zero, but rounds to it | Signed | `+0.0¢` |
| Computed integers of 5 digits or more | Groups of three, U+2009 thin space | `531 441` |
| Chord ratio | `:` without spaces when copied | `4:5:6` |

Minus is U+2212. In the text that goes to the clipboard, numbers have no spaces and the minus is `-`. For screen
readers, "¢" reads as "cents" and `18\31` as "18 steps of 31-EDO", through `aria-label`.

## Choices

The alternatives are on the canvas page "Choices".

| Question | Chosen | Rejected |
| -------- | ------ | -------- |
| How to step a number | **A.** `−` and `+` at the sides of each number. The user's suggestion: it is direct, and no number has to be selected first. Where the ratio is under 260 px wide, **B** takes over: the same buttons above the numerator and below the denominator. | **C.** One shared pair at the bottom. The best reach, but every change of box costs a tap, and it is easy to step the wrong number. |
| How two ratios fit side by side | **A.** Steppers above and below, operations in a 48 px column between. Both ratios get all their width for digits, and nothing is hidden at 320 px. | **B.** A shared stepper: same cost as above, and it takes 64 px from the result. **C.** One ratio open, one folded: comparing or fixing the other ratio needs a tap, and the layout jumps. |
| Where playback lives | **A.** The interval size is the play button. Every ratio has a size already, so playback adds no control. | **B.** A separate button beside every size: 44 px more in each ratio, too tight at 320 px. **C.** One player for the last ratio touched: comparing two ratios by ear takes two taps each time. |
