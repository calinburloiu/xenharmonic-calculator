# UX design

How the app looks and behaves. What it must do is in [`../requirements.md`](../requirements.md); how it is built is in
[`../architecture/`](../architecture/README.md).

- **Canvas** with every view, the dark theme, desktop, and the alternatives that were considered (page "Choices"):
  <https://claude.ai/artifact/Dbo8yJLmhrwu9FjgJj94qi>. It is private to the project owner.
- **[`sketches/`](sketches/)** has each final sketch as one HTML file that opens in any browser. The sketches are
  responsive and follow the system theme, so compare the app with them at 320×640, 390×844, 844×390 (a phone on its
  side) and 1280×800, light and dark. In the sketches with the keyboard open, a plain area stands for it. Where a sketch
  and a document disagree, the document wins. They quote a few interval names, which are under
  [CC BY-NC-SA 4.0](../../data/xen-wiki/README.md#license).

| Document | Covers | Sketches |
| -------- | ------ | -------- |
| [Ratio component](ratio-component.md) | The fraction, its ruler, steppers, menu, rows, playback | [`ratio-component`](sketches/ratio-component.html), [`ratio-menu`](sketches/ratio-menu.html), [`-paste-error`](sketches/ratio-menu-paste-error.html), [`-copied`](sketches/ratio-menu-copied.html), [`-copy-error`](sketches/ratio-menu-copy-error.html) |
| [From Ratio](from-ratio.md) | Tab, search | [`from-ratio`](sketches/from-ratio.html) (working prototype), [`-typing`](sketches/from-ratio-typing.html), [`-edo`](sketches/from-ratio-edo.html), [`-error`](sketches/from-ratio-error.html), [`-unnamed`](sketches/from-ratio-unnamed.html), [`-octave`](sketches/from-ratio-octave.html), [`name-search`](sketches/name-search.html), [`name-search-none`](sketches/name-search-none.html) |
| [To Ratio](to-ratio.md) | Tab, search settings, candidates | [`to-ratio`](sketches/to-ratio.html), [`-typing`](sketches/to-ratio-typing.html), [`-settings`](sketches/to-ratio-settings.html), [`-from-ratio`](sketches/to-ratio-from-ratio.html), [`-no-simpler`](sketches/to-ratio-no-simpler.html), [`-none`](sketches/to-ratio-none.html) |
| [Operations](ratio-operations.md) | Tab, operation picker, exponent | [`operations`](sketches/operations.html), [`-typing`](sketches/operations-typing.html), [`-power`](sketches/operations-power.html), [`-large`](sketches/operations-large.html), [`-error`](sketches/operations-error.html) |
| [Chord](chord.md) | Tab, chord ratio pane | [`chord`](sketches/chord.html), [`-edit`](sketches/chord-edit.html), [`-long`](sketches/chord-long.html), [`-below`](sketches/chord-below.html), [`-error`](sketches/chord-error.html), [`-empty`](sketches/chord-empty.html) |
| [Toolbar](toolbar.md) | Interval size unit, menu, settings, help, about, credits and licenses | [`unit-picker`](sketches/unit-picker.html), [`menu`](sketches/menu.html), [`settings`](sketches/settings.html), [`help`](sketches/help.html), [`about`](sketches/about.html), [`licenses`](sketches/licenses.html) |
| [App icon](app-icon.md) | Icon, names, web app manifest, iOS launch screen | [`app-icon.svg`](app-icon.svg), [`favicon.svg`](favicon.svg) |

## Principles

1. **A slide rule for ratios.** A slide rule multiplies by adding lengths on a logarithmic scale, which is what
   intervals do. So the bar of every fraction is a ruler of one octave, with a needle at the interval's position. This
   is the one decorative idea, and it carries information. Everything else stays plain.
2. **Numbers first.** Numbers are the largest and darkest things on the screen. Labels are small and few.
3. **The result is always visible.** It updates on every key press, and the on-screen keyboard doesn't cover it. The
   exceptions are very low screens: see [On-screen keyboard](#on-screen-keyboard).
4. **One thumb.** The tabs and what plays or extends a chord are at the bottom. Every touch target is at least 44×44 px.
   The ratio in From Ratio and Operations is at the top, where a thumb reaches worst, because there it stays in place
   when the keyboard opens.
5. **Say what is wrong where it is wrong.** Input is never changed or dropped silently.

## Navigation

- Four tabs: **From Ratio**, **To Ratio**, **Operations**, **Chord**. On a phone they are a bar at the bottom, with an
  icon above each label.
- The toolbar at the top has the tab's name, the interval size unit and the menu of the app. It is the same in every tab.
- Secondary views (menus, unit, settings, search) are **sheets**: they slide up from the bottom on a phone and are
  centred dialogs on desktop. Close, Escape, the browser's Back and a tap outside dismiss them. Focus moves into the
  sheet, stays in it, and returns to the control that opened it. After a sheet that the menu opened, that is the menu
  button.
- When the tab changes without a tap on a tab (**Send to**, the browser's Back), the focus goes to the heading in the
  toolbar (`tabindex="-1"`). A screen reader then reads the tab's name, and the keyboard stays closed.
- Only the active tab exists. Leaving it stops the sound and forgets the scroll position, the open row, Undo and whether
  the search settings are open. Its content is kept (`SET-1`).
- There are no toasts. Feedback appears where the action happened.

## Layout

| Size of the app | Layout |
| --------------- | ------ |
| Default | One column, 16 px side margins, tabs at the bottom |
| 840 px wide, or 640 px wide and under 440 px high (a phone on its side) | Tabs in the top bar, two columns, at most 1040 px in all |
| 1000 px wide | Also the app's name in the top bar |
| Under 440 px high | Top bar 48 px, 8 px above and below the content. In From Ratio, the search bar isn't above the ratio while the keyboard is closed |
| Under 300 px high with the keyboard open (a phone on its side) | See [On-screen keyboard](#on-screen-keyboard) |

| Tab | Two columns |
| --- | ----------- |
| From Ratio, To Ratio | Input and results, 420 : 572, up to 48 px apart. The left one is at least 264 px, so that the ratio stays wide |
| Operations | One column of up to 760 px |
| Chord | List and pane, 644 : 396, up to 32 px apart. One column while the keyboard is open |

With two columns, the heading is visually hidden, because the selected tab shows the same. Use container queries on the
size of `xc-app`, not media queries. The ratio component and the rows have their own rules (see
[their document](ratio-component.md)).

The orientation is never locked (`GEN-1`).

**When the parts under a ratio get shorter, the page doesn't move.** This is for the prime factors and the names in From
Ratio and Operations. At most, there is empty space at the end of the page. So a stepper stays under the finger. Only
where the results [scroll in a column of their own](#on-screen-keyboard) can that column move: the steppers are in the
other one.

### On-screen keyboard

While it is open, the app is as tall as the visible area. The tab bar is hidden, and two tabs get one line that is
pinned to the bottom of the visible area, while the rest scrolls above it: the result in Operations (without its
Normalize button, its prime factors and its names), and the chord ratio with ▶ and `+` (Add ratio) in Chord. Sheets end
above the keyboard.

How much stays visible is in [the architecture](../architecture/ui.md#on-screen-keyboard). The sketches leave as much as
the iPhone app: 474 px upright and 155 px on its side. In Safari it is less: 395 px upright and about 90 px on its side,
or only about 50 px if the phone is turned while typing or several browser tabs are open. So on its side (under 300 px
high) there is room for one box and one line:

- The top bar is hidden. Number rows and pinned lines are 44 px high, rulers 22 px.
- **From Ratio, To Ratio**: the two columns scroll separately, and the left one is as tall as the visible area. The
  numbers of the ratio shrink to at least 44 px and scroll, so the line with its size stays visible under them. The
  control for the kind of input and the search bar are hidden.
- **Operations**: as upright, except that the swap button is hidden, and the [exponent](ratio-operations.md#exponent) is
  one row with `±` at the right, where the ratios are wide.
- **Chord**: as upright, with one column.
- **Sheets**: the title is visually hidden, and Close is at the top right beside the content. The search has the field at
  the left and the list at the right, or the text above the list if nothing is under it. In Safari on its side with
  several browser tabs, the keyboard's bar covers the lower 8 px of the search field: only the top 42 px of the page are
  visible, and the field ends at 50 px.
- **Another EDO** in the unit sheet, under 100 px: the label is visually hidden, and the error takes its place, above
  the box. Under 88 px, the error is shown as far as there is room beside the box.
- **The fields of the settings**, under 100 px: the labels may be scrolled out of view (see
  [Toolbar](toolbar.md#settings)).
- Under 88 px, the box and the line don't both fit. The box has priority, and the line is hidden.

A phone narrower than 640 px on its side (568×320) keeps one column. There, From Ratio and To Ratio show the box, but
not the size, while the keyboard is open.

### Safe areas

The toolbar adds the top inset; the tab bar and sheets add the bottom inset. Everything adds the left and right insets,
which a phone on its side needs: side margins are `max(16px, var(--xc-safe-left))`. Backgrounds run to the edge of the
screen. The tokens are `--xc-safe-top`, `-bottom`, `-left` and `-right`.

## Design tokens

CSS custom properties on `xc-app`. Both themes follow the system; there is no setting for it.

| Token | Light | Dark | Use |
| ----- | ----- | ---- | --- |
| `--xc-ground` | `#DDE9E3` | `#0F2520` | Page and sheets |
| `--xc-surface` | `#F6FAF8` | `#1A362F` | What can be edited, tab bar, open rows |
| `--xc-control` | `#C9DAD2` | `#2A4C43` | Buttons, unselected segments, row dividers, the area beside a swiped row |
| `--xc-line` | `#668277` | `#6E9185` | Borders of fields, chips and read-only ratios |
| `--xc-ink` | `#10302A` | `#E6F2ED` | Text, ruler |
| `--xc-ink-2` | `#3F5C53` | `#A9C4BA` | Secondary text |
| `--xc-accent` | `#0A5B49` | `#86D9BC` | Selected state, focus ring, links, `−` `+` and play icons |
| `--xc-on-accent` | `#FFFFFF` | `#0B241E` | Text on the accent, and on the error colour beside a swiped row |
| `--xc-needle` | `#B9350C` | `#FF9B5E` | The needle and the `1/1` mark, and the bar in the [app icon](app-icon.md). Nothing else |
| `--xc-error` | `#A30F45` | `#FFA3BB` | Errors, always with a text. Also beside a swiped row, once letting go removes it |
| `--xc-scrim` | `rgb(10 32 27 / .45)` | `rgb(0 0 0 / .6)` | Behind sheets |

All text pairs reach 4.5:1 and all borders and marks 3:1 (computed).

| Token | Value | | Token | Value |
| ----- | ----- | - | ----- | ----- |
| `--xc-text-xs` | 12 units | | `--xc-r-control` | 10px |
| `--xc-text-s` | 13 units | | `--xc-r-body` | 14px |
| `--xc-text-m` | 15 units | | `--xc-r-sheet` | 20px |
| `--xc-text-l` | 17 units | | `--xc-touch` | 44px |
| `--xc-text-xl` | 20 units | | `--xc-1` `-2` `-3` `-4` `-6` | 4, 8, 12, 16, 24px |

**Text size.** A unit, `--xc-u`, is 1 px at the default text size. It grows with the text size that the user has set in
iOS or in the browser, up to 1.35 px, and never gets smaller than 1 px. So `--xc-text-m` is `calc(15 * var(--xc-u))`.
How it is computed is in [Styles](../architecture/ui.md#styles). In these documents, text sizes in px are units. Numbers
in ratio boxes have their own rule, which fills the width. The heading and the tab labels stop growing at 6.1% and 3.9%
of the app's width, so that they fit at 320 px. With the tabs in the toolbar, their labels stop at 2.4%, so that the menu
button stays visible. Spacing, radii and `--xc-touch` don't grow. Controls have a `min-height`, and their labels wrap. For
larger text there is pinch zoom, in the app too (`GEN-1`: WCAG 1.4.4 asks for 200%).

**Type.** One family, [Archivo](https://fonts.google.com/specimen/Archivo) (SIL Open Font License), as a variable font
with weight 400–700 and width 62–100. How it is bundled is in [Styles](../architecture/ui.md#styles). Its width axis
lets long numbers get narrower before they get smaller. Always set `font-variant-numeric: tabular-nums lining-nums`.
Weights: 400 text, 600 labels and headings, 550 ratio numbers. `♯` and `♭` are not in the font and fall back to
`system-ui`.

**Focus.** 3 px solid accent, 2 px outside the control; inside the box for ratio numbers, and inside all tabs and
the buttons of the toolbar. On the selected tab at the top it is `--xc-on-accent`. A control that can become unavailable
while it has the focus gets `aria-disabled="true"` and ignores presses, because `disabled` drops the focus to the page:
steppers, Add ratio, the last selected prime.

**Motion.** Sheets slide in 200 ms, chevrons turn in 150 ms, a swiped row slides back or out in 150 ms. With
`prefers-reduced-motion: reduce`, all change at once; a swiped row still follows the finger.

**Icons.** Inline SVG, 24 px grid, 2 px stroke, `aria-hidden`. Take the paths from the sketches.

## Number formats

| What | Format | Examples |
| ---- | ------ | -------- |
| Size in cents | One decimal, no plus sign, unless it rounds to zero (see below) | `386.3¢`, `−386.3¢` |
| Size in an EDO | Steps `\` EDO, a space, signed offset | `18\31 +5.2¢`, `−10\31 +0.8¢` |
| Error, offset | Always signed, one decimal | `−13.7¢`, `+0.1¢` |
| Exactly zero | No sign | `0.0¢`, `12\12 0.0¢` |
| Not zero, but rounds to it | Always signed, sizes too | `+0.0¢`, `−0.0¢` |
| Computed integers of 5 digits or more | Groups of three, U+2009 thin space | `531 441` |
| Integers over 9 digits in a small fraction | The first two groups, `…`, the last group | `147 808…601` |
| Chord ratio | `:` without spaces when copied | `4:5:6` |

Minus is U+2212. In the text that goes to the clipboard, numbers have no spaces and the minus is `-`. For screen
readers, "¢" reads as "cents", `18\31` as "18 steps of 31-EDO", and a number over 12 digits as its length, "39-digit
number", through `aria-label`. Only such notation is spelled out, and symbols (`×`, `±`) are named by what they do. Any
other visible text is in the accessible name as it is, in the same order (WCAG 2.5.3).

## Choices

The alternatives are on the canvas page "Choices".

| Question | Chosen | Rejected |
| -------- | ------ | -------- |
| How to step a number | **A.** `−` and `+` at the sides of each number. The user's suggestion: it is direct, and no number has to be selected first. Where the ratio is under 260 px wide, **B** takes over: the same buttons above the numerator and below the denominator. | **C.** One shared pair at the bottom. The best reach, but every change of box costs a tap, and it is easy to step the wrong number. |
| How two ratios fit side by side | **A.** Steppers above and below, operations in a 48 px column between. Both ratios get all their width for digits, and nothing is hidden at 320 px. | **B.** A shared stepper: same cost as above, and it takes 64 px from the result. **C.** One ratio open, one folded: comparing or fixing the other ratio needs a tap, and the layout jumps. |
| Where playback lives | **A.** The interval size is the play button. Every ratio has a size already, so playback adds no control. | **B.** A separate button beside every size: 44 px more in each ratio, too tight at 320 px. **C.** One player for the last ratio touched: comparing two ratios by ear takes two taps each time. |
