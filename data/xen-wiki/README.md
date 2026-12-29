# Xenharmonic Wiki data

`gallery-of-just-intervals.tsv` holds the interval names of the Xenharmonic Wiki's
[Gallery of just intervals](https://en.xen.wiki/w/Gallery_of_just_intervals): revision 237678, last edited on
2026-09-24, saved by hand on 2026-12-28.

`interval-names.json` is what the app loads. `npm run names` generates it from the table: see
[Interval names](../../docs/architecture/interval-names.md).

## License

The names are the work of the wiki's contributors, under
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), as stated on the wiki's
[license page](https://en.xen.wiki/w/Xenharmonic_Wiki:License). This folder and every file generated from it keep that
license. The Apache License of the rest of the repository doesn't apply to them. In practice:

- **Attribution**: the app credits the wiki, links to the license, and says that the data was changed.
- **NonCommercial**: the names can't be used in a paid app or for other commercial purposes.
- **ShareAlike**: generated data stays a separate file under the same license, not mixed into source code.

Changes made: only the ratios and names were kept, footnote marks were removed, and `has_page` was added. In the JSON,
monzos were removed, too.

## Format

The wiki blocks automated access, so to update the file, save the page in a browser and extract its two tables again.
Then update the revision and dates above and the revision in `scripts/build-interval-names.ts`, and run `npm run names`.

| Column | Content |
| ------ | ------- |
| `ratio` | The interval, reduced, from `1/1` to `49/1`, ascending. |
| `has_page` | Whether the wiki has a page for the interval, at `https://en.xen.wiki/w/<ratio>`. |
| `names` | The "Some common names" cell as text, without footnote marks. |

What to know when reading `names`:

- Names are separated by commas, but a comma inside brackets doesn't separate names.
- Some cells end with a monzo, such as `([-15, 8, 1⟩)`. It lists prime exponents and is not part of the name.
- Other brackets belong to the name, e.g. `major (whole) tone`, or name a notation system, e.g. `(HEJI)`.
- `51/41` has no names.
- The wiki's cents column was left out: 5 of its values are wrong or imprecise, and the app computes its own.
