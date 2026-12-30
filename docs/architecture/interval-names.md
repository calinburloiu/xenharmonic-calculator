# Interval names

Covers `NAME`, `FROM-3`, `FROM-4`. The source and its license are described in
[`data/xen-wiki/README.md`](../../data/xen-wiki/README.md).

```text
gallery-of-just-intervals.tsv ──npm run names──► interval-names.json ──fetch at startup──► NameIndex
          (by hand)                                  (committed)
```

## License boundary

The names are under CC BY-NC-SA 4.0, the code under Apache 2.0. So the JSON stays in `data/xen-wiki/`, is shipped as a
file of its own (`NAME-5`), and never becomes part of a JavaScript bundle:

- `app/main.ts` does `import namesUrl from '../../data/xen-wiki/interval-names.json?url'` and fetches it. A normal
  import of the JSON is a mistake. An end-to-end test looks for the names in the scripts of the build.
- Vite emits it with a hash in its name, in both builds. The service worker precaches it, and Capacitor copies it into
  the app, so it works offline on every target.
- It never gets the Apache header: the header rule covers only TypeScript files outside `data/`. The JSON carries its
  source, revision, license and changes itself.
- Tests that need names invent them, as `NAMES` in `tests/support/contexts.ts` does. Those that need the real ones read
  the file.

## Generated file

`scripts/build-interval-names.ts`, run with `npm run names`. A unit test runs the conversion on the TSV and compares the
result with the committed JSON, so they can't drift apart.

```json
{
  "source": "https://en.xen.wiki/w/Gallery_of_just_intervals",
  "revision": 237678,
  "attribution": "Contributors of the Xenharmonic Wiki",
  "license": "https://creativecommons.org/licenses/by-nc-sa/4.0/",
  "changes": "Only ratios and names were kept. Monzos and footnote marks were removed. Whether …",
  "intervals": [["1/1", true, ["unity", "perfect prime", "Tonic", "unison"]]]
}
```

The script holds these fields as constants; update `revision` together with the TSV. An interval is
`[ratio, hasPage, names]`. Steps for a `names` cell:

1. Remove a monzo at the end: `/\s*\(?\[[-\d,\s]+⟩\)?\s*$/`.
2. Split at commas that are outside brackets, and trim.
3. Keep everything else as it is, including `(purple 3rd)` and quotes. The order is the wiki's.

The script fails if a ratio isn't reduced, is listed twice or is out of order, or if a name is empty or still contains
`[` or `⟩`. The current data gives 427 intervals, 635 names, 37 intervals without a page, 1 without names (`51/41`), and
26 KB of JSON (5 KB compressed), with one interval on each line.

## Loading

`loadNames` in `src/app/load-names.ts` never fails: if the file is missing, wrong, or not there after 5 seconds, `names`
in the [services](ui.md#context) is `undefined`, and the app works without names. The limit is there because the app
waits for the names before it shows anything.

## Lookup and search: `src/core/interval-names.ts`

```ts
export interface NamedInterval {
  readonly ratio: Ratio; // reduced, >= 1/1
  readonly names: readonly string[]; // may be empty
  readonly pageUrl?: string; // https://en.xen.wiki/w/5/4
}
/** `ratio` is `interval` plus `octaves` octaves, then turned downward if `descending`. */
export interface NameMatch {
  readonly interval: NamedInterval;
  readonly octaves: number; // 0 if the interval itself is listed
  readonly descending: boolean;
}
export class NameIndex {
  static parse(json: unknown): NameIndex; // throws if the shape is wrong
  lookUp(ratio: Ratio): NameMatch | undefined;
  search(query: string): SearchResult;
}
/** What is typed decides what is searched. Finds only intervals that have a name, by ascending size. */
export type SearchResult =
  | { readonly kind: 'text'; readonly text: string; readonly intervals: readonly NamedInterval[] } // blank: all
  | { readonly kind: 'integer'; readonly integer: bigint; readonly groups: readonly SearchGroup[] }
  | { readonly kind: 'ratio'; readonly ratio: Ratio; readonly match: NameMatch | undefined } // as typed
  | { readonly kind: 'tooLong'; readonly typed: 'integer' | 'ratio' };
export interface SearchGroup {
  readonly reason: 'number' | 'prime' | 'name'; // in this order, and an interval only in the first that fits
  readonly intervals: readonly NamedInterval[]; // never empty
}
```

`lookUp` finds a ratio that isn't listed in another octave or direction (`NAME-6`), in this order:

1. Leave out the factors of 2. If a number still has more than 60 digits, there is no match. Only a result in Operations
   can be so long, and it is always reduced, while no listed number is. Reducing the largest ones would take seconds. A
   ratio that was typed goes on, because it may be unreduced: `1594323/1062882` is `3/2`.
2. Reduce. Below `1/1`, invert and set `descending`.
3. If that ratio is listed, return it with 0 octaves. The list goes up to `49/1`, and 114 of its intervals are an octave
   or larger: `5/1` has names of its own.
4. Otherwise normalize it and look again; `octaves` is the difference. This match must have at least one name.
5. Otherwise there is no match.

| Ratio | Match |
| ----- | ----- |
| `6/4` | `3/2`: just perfect fifth, … |
| `5/1` | `5/1`: 5th harmonic, pentave |
| `27/8` | `27/16` and 1 octave |
| `4/5` | `5/4`, descending |
| `8/27` | `27/16` and 1 octave, descending |

A lookup is a `Map` keyed by `"n/d"`.

`search` reads the query as [From Ratio](../ux/from-ratio.md#search) says. A ratio is looked up with `lookUp`, but a
listed interval without names is no match. A listed ratio is reduced, so only one of its numbers can have a given prime
factor: `numberWithPrime(ratio, integer)` returns it. What the sheet says about a result is in
`src/core/search-status.ts`.

A name matches if it contains the text. Both sides are compared in lower case, with
diacritics removed (`normalize('NFD')`), curly quotes turned into straight ones (`‘’‚‛` into `'`, `“”„‟` into `"`),
because the keyboard of an iPhone types curly ones, and runs of spaces turned into one. Spaces around the query are
ignored, because the keyboard of a phone adds one after a word. The UI finds the part to highlight with the same
function: `matchFinder(query)` prepares the query once, and the finder that it returns gives the
`{ start: number; end: number } | undefined` of each name. A linear scan over 635 names runs on every key press. On
an Apple silicon Mac, in WebKit, Chromium and Firefox, one search takes up to 13 ms, and 1 to 3 ms on average if it is
repeated without a pause, also for an integer of 60 digits. From a key to the drawn list, `2` (339 rows) and an empty
field (426) take 30 to 50 ms there (medians), WebKit the longest.
