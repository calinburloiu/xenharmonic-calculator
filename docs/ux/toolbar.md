# Toolbar

Covers `UNIT-1` to `UNIT-3`, `SND-2`, `SND-3`, `NAME-5`, `SET-1`.

Tags: `xc-toolbar`, `xc-unit-sheet`, `xc-menu-sheet`, `xc-settings-sheet`, `xc-help-sheet`, `xc-about-sheet`,
`xc-licenses-sheet`.

Sketches: [`unit-picker`](sketches/unit-picker.html), [`menu`](sketches/menu.html),
[`settings`](sketches/settings.html), [`help`](sketches/help.html), [`about`](sketches/about.html),
[`licenses`](sketches/licenses.html), with only the beginning of each license text.

The toolbar has the tab's name, the unit button and the menu button (`Menu`). With two columns, the tabs replace the
tab's name, and from 1000 px the app's name is before them. The menu button is always completely visible, with every
unit and text size.

## Interval size unit

The button shows the unit, `Cents` or `31-EDO`, with a chevron. Its label is `Interval size unit: 31-EDO`. It opens a
sheet titled **Show interval sizes in**.

- **Another EDO**: a numeric field with the placeholder `1 to 9999`, and a button that names the outcome, **Use 53-EDO**
  (**Use EDO** while the field is empty). Enter does the same. Error, on use: `Enter a whole number from 1 to 9999.` It
  is above the list, so that it is visible without scrolling, also on a phone on its side.
- A list of buttons: **Cents**, then the recent EDOs. Each row shows how `3/2` looks in it: `3/2 is 18\31 +5.2¢`. The
  chosen one has a check mark.
- Up to 10 recent EDOs, initially 12, 31 and 72, in ascending order, so that they don't move when chosen. An
  eleventh replaces the one that was used least recently.
- Choosing one applies it everywhere and closes the sheet. That's why they aren't a radio group: there the arrow keys
  choose at once.

## Menu

`☰`, at the right in every layout, opens a sheet titled **Menu** with the rows **Settings**, **Help**, **About** and
**Credits and licenses**. Each opens a sheet in place of the menu, in the same history entry. However that is closed, the
calculator is back, and the focus is on `☰`.

## Settings

A sheet titled **Settings**. Changes apply at once; there is no Save button. A wrong value shows its error under the
field and the last valid value stays in use.

| Section | Control | Default | Valid | Error text |
| ------- | ------- | ------- | ----- | ---------- |
| **Base note, which sounds as 1/1** | **Note** or **Frequency** | Note | | |
| Note | Note name (`C`, `C♯`, `D`, `E♭`, `E`, `F`, `F♯`, `G`, `A♭`, `A`, `B♭`, `B`), Octave (0 to 8), `A4 in Hz` | C, 4, 440 | A4 from 200 to 1000 | `Enter 200 to 1000 Hz.` |
| Frequency | `Frequency in Hz` | 261.63 | 20 to 5000 | `Enter 20 to 5000 Hz.` |
| **Play ratios** | **Harmonic** or **Melodic** | Melodic | | |

- Under Note, a line gives the outcome: `C4 is 261.63 Hz.`, or under 20 Hz `C0 is 16.35 Hz, too low to play.` The note
  names are 12-EDO notes tuned from A4.
- Note and Octave are native selects with `appearance: none` and our own arrow. Otherwise WebKit draws them 24 px high.
- **Play ratios** is what tapping a size does: Harmonic plays the notes together, Melodic one after the other, from low
  to high. The ratio menu always offers both ways, and the chord pane has both buttons.
- What sounds stops when the base note changes.
- A wrong value is forgotten when the sheet is closed: the next time, it shows the one in use.
- In the low window (Safari on a phone on its side, with the keyboard open), the labels of the fields may be scrolled out
  of view while the user types: when there is an error, so that the field and the error fit, and under 88 px, where only
  the fields fit. Their names for screen readers stay. The A4 error stays in one line there, and with larger text it may
  begin farther to the left than its field.

## Help

A sheet titled **Help**. What the screen can explain itself stays on the screen:

> **The ruler**
>
> The bar of a fraction is a ruler from 1/1 to 2/1, and the needle shows where the ratio is. In cents, the marks are the
> harmonics 8 to 16. In an EDO, they are its steps, if there is room for them.
>
> If the ratio is outside this octave, the needle stays at the end and points outward.
>
> In the list of To Ratio, the middle of the ruler is the size you are looking for, and the needle shows how far off the
> ratio is.

Below it, `User guide`, a link to [What it does](https://github.com/calinburloiu/xenharmonic-calculator#what-it-does) in
the README.

## About

A sheet titled **About**:

> **Xenharmonic Calculator**
>
> A pocket calculator for composers of microtonal music: just intonation ratios, cents, EDOs and chords.
>
> Version 1.0.0
>
> © 2026 Călin-Andrei Burloiu
>
> Open source, under the Apache License 2.0

Below it, two links: `Source code`, to the repository, and `Privacy policy`, to
[`PRIVACY.md`](https://github.com/calinburloiu/xenharmonic-calculator/blob/main/PRIVACY.md) in it.

## Credits and licenses

A sheet titled **Credits and licenses**. The copyright and the license of the app come first, then the credits that the
license of the names asks for (`NAME-5`):

> **Xenharmonic Calculator**
>
> © 2026 Călin-Andrei Burloiu. The code is under the Apache License 2.0. The interval names have their own license,
> described below.
>
> **Interval names**
>
> Interval names come from the [Gallery of just intervals](https://en.xen.wiki/w/Gallery_of_just_intervals) by the
> contributors of the Xenharmonic Wiki, under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
> Changed: only ratios and names were kept.
>
> **Typeface and libraries**
>
> The typeface, Archivo, is under the SIL Open Font License 1.1. The license texts of the typeface and the libraries are
> below.
>
> **License texts**

Under the last heading, the full text of the Apache License comes first, with the heading `Xenharmonic Calculator`. Each
other text has the names of its libraries as a heading. The texts are 13 px, in the secondary colour, keep their line
breaks, and scroll with the keyboard. The block is taller than the sheet, so of its focus ring only the parts beside the
visible text can be seen. The texts are part of the app, so they are also there offline. Each app has those of the
[libraries that it contains](../architecture/tooling.md#licenses-of-the-libraries).

## Accessibility

| Element | Role and label |
| ------- | -------------- |
| Unit button | `Interval size unit: 31-EDO`, `aria-haspopup="dialog"` |
| Units | `list`, `Unit`, of buttons: `31-EDO, 3/2 is 18 steps of 31-EDO, +5.2 cents`, with `aria-pressed` |
| Menu button | `Menu`, `aria-haspopup="dialog"` |
| Menu | `list` of buttons, each with `aria-haspopup="dialog"` |
| Settings | `radiogroup` `Base note as`, `radiogroup` `Play ratios`; the fields have their visible label |
| License texts | `region` `License texts`, with `tabindex="0"`, so that the keyboard can scroll them |
| Sheets | `role="dialog"`, labelled by their title, with `Close` |
