# From Ratio tab

Covers `FROM-1` to `FROM-4`, `NAME-1` to `NAME-4`.

Tags: `xc-from-tab`, `xc-factorization`, `xc-interval-names`, `xc-name-search-sheet`.

Sketches: [`from-ratio`](sketches/from-ratio.html) (working prototype),
[`from-ratio-typing`](sketches/from-ratio-typing.html), [`from-ratio-edo`](sketches/from-ratio-edo.html),
[`from-ratio-error`](sketches/from-ratio-error.html), [`from-ratio-unnamed`](sketches/from-ratio-unnamed.html),
[`from-ratio-octave`](sketches/from-ratio-octave.html), [`name-search`](sketches/name-search.html),
[`name-search-none`](sketches/name-search-none.html).

## Layout

From the top: an editable [ratio component](ratio-component.md), the button **Find an interval by name**, **Prime
factors**, **Names**. With two columns, the ratio and the button are in the left one. On first launch the ratio is
`3/2`.

The ratio comes first so that its size stays visible above the keyboard, also with the phone on its side.

## Prime factors

One line for the numerator and one for the denominator, of the ratio as typed (`6/4` shows 6 and 4):

| Number | Text |
| ------ | ---- |
| Composite | `45 = 3² · 5`, with powers as superscripts |
| Prime | `7 is prime` |
| 1 | `1 has no prime factors` |
| Too hard to finish | `… = 2³ · 7 · 1 000 … 003 (not factored)`: the found factors, then the rest |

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

- No name: `No name in the Xenharmonic Wiki’s gallery.` in the secondary colour. The heading stays, so nothing jumps
  while stepping. The link still appears if there is a page (`51/41`).

While the ratio is invalid, both sections are replaced by `Prime factors and names appear when the ratio is valid.`

If the names file could not be loaded, the section says
`The interval names could not be loaded. Open the app again to retry.` and the search button is disabled.

## Name search

The button opens a sheet as tall as the screen allows, titled **Find an interval by name**.

- The field has the focus and the placeholder `For example: third`. While the keyboard is open, the sheet ends above it
  and the list scrolls. For a phone on its side, see [On-screen keyboard](README.md#on-screen-keyboard).
- Results update on every key: intervals with a name that contains the text, ignoring case, by ascending size. While the
  field is empty, all named intervals are listed.
- Above the list: `67 intervals`, `1 interval`, or `No interval is named “wolff”. Try a shorter word.`
  (`role="status"`).
- A row has the fraction, its names separated by commas with the match bold and underlined, and the size in the chosen
  unit. The fraction has a column of 60 px (it grows with the text size), so that `262144/177147` fits. A name that
  matches comes before one that doesn't.
- Tapping a row puts the ratio in the tab and closes the sheet. The search text is kept, also between launches. It is
  selected when the sheet opens, so typing replaces it.

## Accessibility

| Element | Role and label |
| ------- | -------------- |
| Search field | `Interval name` |
| Row of the search | A button: `28/27, septimal third-tone, subminor second, septimal minor second, 63.0 cents` |
| Number of results | `role="status"` |
| Power in the prime factors | `3 to the power of 2` |
