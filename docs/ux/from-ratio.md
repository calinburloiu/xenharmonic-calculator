# From Ratio tab

Covers `FROM-1` to `FROM-4`, `NAME-1` to `NAME-4`.

Tags: `xc-from-tab`, `xc-factorization`, `xc-interval-names`, `xc-name-search-sheet`.

Sketches: [`from-ratio`](sketches/from-ratio.html) (working prototype),
[`from-ratio-typing`](sketches/from-ratio-typing.html), [`from-ratio-edo`](sketches/from-ratio-edo.html),
[`from-ratio-error`](sketches/from-ratio-error.html), [`from-ratio-unnamed`](sketches/from-ratio-unnamed.html),
[`from-ratio-octave`](sketches/from-ratio-octave.html), [`name-search`](sketches/name-search.html),
[`name-search-none`](sketches/name-search-none.html).

The sketches show the bar and the search by name. The groups of an integer, **Use** and the place of the bar on a phone
on its side are only described here.

## Layout

From the top: the search bar, an editable [ratio component](ratio-component.md), **Prime factors**, **Names**. With two
columns, the bar and the ratio are in the left one. On first launch the ratio is `3/2`.

When the app is under 440 px high and the keyboard is closed, the bar isn't above the ratio, so that the size stays
visible: with two columns it is at the top of the right one, and with one column it is below the ratio. The order for
the keyboard and screen readers stays: bar, ratio, results.

The search bar is a button that looks like a text field: at least 44 px high, the surface colour, a 1 px border, the
search icon and `Find by name, ratio, number or prime factor` in the secondary colour, which wraps, with 8 px above and
below it. It never shows the last search. While the keyboard is open it stays above the ratio, except under 300 px high
(a phone on its side): there it is hidden from the eye.

## Prime factors

One line for the numerator and one for the denominator, of the ratio as typed (`6/4` shows 6 and 4):

| Number | Text |
| ------ | ---- |
| Composite | `45 = 3² · 5`, with powers as superscripts |
| Prime | `7 is prime` |
| 1 | `1 has no prime factors` |
| Too hard to finish | `… = 2³ · 7 · 1 000 … 003 (not factored)`: the found factors, then the rest |

Every number over 60 digits, also a rest, is shortened as in a [result](ratio-component.md). Only Operations has such
numbers. There, a rest can also have an exponent, as a superscript before `(not factored)`. Screen readers get, for
example, `120-digit number = 60-digit number to the power of 2 (not factored)`.

## Names

- Looked up by the reduced ratio, so `6/4` shows the names of `3/2`.
- The first name is 17 px semibold, the others follow at 15 px, one on each line, in the wiki's order. Long names wrap.
- Under them, a link when the wiki has a page: `7/4 on the Xenharmonic Wiki`, with the external link icon. It opens in
  the browser and shows the reduced ratio.
- When the names belong to the same interval in another octave or direction, a line in the secondary colour above them
  says so, and the link goes to that interval. This needs a listed interval with a name; otherwise it is "No name". See
  [Lookup](../architecture/interval-names.md#lookup-and-search-srccoreinterval-namests).

  | Ratio | Line |
  | ----- | ---- |
  | `27/8` | `An octave above 27/16:` |
  | `27/4` | `2 octaves above 27/16:` |
  | `4/5` | `5/4, going down:` |
  | `8/27` | `27/16 and an octave, going down:` |
  | `4/27` | `27/16 and 2 octaves, going down:` |

- No name: `No name in the Xenharmonic Wiki’s gallery.` in the secondary colour. The heading stays. The link still
  appears if there is a page (`51/41`).
- When the names get shorter, [the page doesn't move](README.md#layout).

While the ratio is invalid, both sections are replaced by `Prime factors and names appear when the ratio is valid.`

If the names file could not be loaded, the section says
`The interval names could not be loaded. Open the app again to retry.` and the search bar is disabled.

## Search

The search bar opens a sheet as tall as the screen allows, titled **Find an interval**.

- The field has the focus and the placeholder `For example: third, 3/2, 7`. It opens the normal keyboard, which has the
  digits, `/` and `:` on one page. While the keyboard is open, the sheet ends above it and the list scrolls. For a phone
  on its side, see [On-screen keyboard](README.md#on-screen-keyboard).
- Results update on every key, always by ascending size. What is typed decides what is searched, ignoring spaces around
  it:

  | Typed | Results |
  | ----- | ------- |
  | Nothing | All named intervals |
  | An integer, also with `/` or `:` after it (`3/`) | Intervals with exactly that numerator or denominator, then the others with that prime factor, then the others with a name that contains it |
  | Two integers with `/` or `:` between them, also with spaces around it, as in Paste | The interval whose names the tab shows for that ratio, which may be in another octave or direction. See [Names](#names) |
  | Anything else | Intervals with a name that contains the text, ignoring case |

- Above the list (`role="status"`):

  | When | Text |
  | ---- | ---- |
  | Results | `67 intervals`, `1 interval` |
  | `6/4` | `6/4 is the same as 3/2.` |
  | `27/8`, `27/4` | `27/8 is an octave above 27/16.`, `27/4 is 2 octaves above 27/16.` |
  | `4/5`, `8/10` | `4/5 is 5/4, going down.`, `8/10 is 5/4, going down.` |
  | `8/27`, `4/27` | `8/27 is 27/16 and an octave, going down.`, `4/27 is 27/16 and 2 octaves, going down.` |
  | A ratio without a name | `41/35 has no name in the Xenharmonic Wiki’s gallery.` |
  | An integer without results | `No named interval has 1001 as a number, as a prime factor or in a name.` |
  | A number over 60 digits | `This number is too long: over 60 digits.`, `This ratio is too long: over 60 digits.` |
  | No name, and the text has a letter or no digit | `No interval is named “wolff”. Try a shorter word.` |
  | Any other text without results: `4:5:6`, `1.5`, `3/0` | `“4:5:6” is not a ratio or a whole number. Type something like 3/2 or 7.` |

- For an integer, each group that isn't empty has a heading: `23 with 7 as numerator or denominator`,
  `113 more with 7 as a prime factor`, `8 more with “7” in a name`. The first heading has no `more`: `1 with “43” in a
  name`. An interval is only in the first group that fits. The headings scroll with the list.
- When the numbers of a valid ratio aren't those of the row, or there is no row, a button **Use 6/4** follows the row or
  takes its place. It puts the ratio in the tab as typed and closes the sheet. `3:2` and `03/2` have the numbers of
  `3/2`, so they get no button.
- Enter in the field uses a valid ratio as typed, like that button. For anything else it does nothing, and neither does
  an Enter that is still held from opening the sheet.
- In the button and in the text above the list, numbers over 9 digits are shortened as in a small fraction. Screen
  readers get numbers over 12 digits by their length, as everywhere.
- A row has the fraction, its names separated by commas, and the size in the chosen unit. The fraction has a column of
  60 px (it grows with the text size), so that `262144/177147` fits. It shows why it was found:

  | Found by | Shown |
  | -------- | ----- |
  | Name | The match is bold and underlined, for an integer in every group. A name that matches comes before one that doesn't, except in the first two groups of an integer, which keep the wiki's order |
  | Numerator or denominator | That number is bold, the other one is regular and in the secondary colour |
  | Prime factor | Under the names, 13 px, the number that has the factor: `28 = 2² · 7`, with the 7 bold and underlined |
  | Ratio | Nothing: there is only one row |

- Tapping a row puts the ratio in the tab and closes the sheet. The search text is kept, also between launches. It is
  selected when the sheet opens, so typing replaces it.

## Accessibility

| Element | Role and label |
| ------- | -------------- |
| Search bar | A button with its text as the name, `aria-haspopup="dialog"` |
| Search field | `Name, ratio, number or prime factor` |
| Heading of a group | `h3`; it labels the list under it |
| Row of the search | A button: `28/27, septimal third-tone, subminor second, septimal minor second, 63.0 cents`. Found by a prime factor: `…, 28 = 2 to the power of 2 · 7, 63.0 cents` |
| Number of results | `role="status"` |
| Power in the prime factors | `3 to the power of 2` |
