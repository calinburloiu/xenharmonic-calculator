# App icon, manifest and launch screen

Covers the look of `PLT-2`, `PLT-3` and `PLT-6` outside the app's own pages.

## Icon

| [`app-icon.svg`](app-icon.svg) | [`favicon.svg`](favicon.svg) |
| ------------------------------ | ---------------------------- |
| <img src="app-icon.svg" width="180" alt="App icon"> | <img src="favicon.svg" width="64" alt="Favicon"> |

Two scales of a slide rule meet at a line, which is also the bar of a fraction. The ticks are the harmonics 4 to 8, so
the ruler is one octave long and its ticks get closer, as in the app. The needle is on `3/2`, the ratio of the first
launch. The colours are tokens: `--xc-ground` and `--xc-accent` of the light theme for the halves, `--xc-needle` of both
themes for the needle.

| Use | Drawing | Export |
| --- | ------- | ------ |
| Browser tab | `favicon.svg` | None: `<link rel="icon" type="image/svg+xml">` |
| Web app on the iPhone's home screen | `app-icon.svg` | PNG, 180 px, `apple-touch-icon` |
| Manifest | `app-icon.svg` | PNG, 192 and 512 px with the purpose `any`, and the same 512 px picture as `maskable` |
| iPhone app | `app-icon.svg` | PNG, 1024 px, the only size in the asset catalog |

- Export the drawing as it is: square, without rounded corners, margins or transparency. The system cuts the shape. A
  PNG must have no alpha channel.
- Ticks and needle are inside the safe zone of maskable icons, a circle with 80% of the width. Keep it so if the drawing
  changes.
- `favicon.svg` is for 16 and 32 px. Its edges are on a 16 px grid, so the inner ticks are up to half a pixel off their
  exact place, and it has its own round corners. Don't use it from 48 px on.
- There is one icon for light and dark. iOS shows it unchanged on a dark home screen, with the default icon style.

## Names

| Where | Text |
| ----- | ---- |
| Manifest `name`, page title | `Xenharmonic Calculator` |
| Manifest `short_name`, `apple-mobile-web-app-title`, the iPhone app's `CFBundleDisplayName` | `Xen Calc` |
| Manifest `description`, `<meta name="description">` | `A pocket calculator for composers of microtonal music: just intonation ratios, cents, EDOs and chords.` |

The short name is for the label under the icon, where iOS cuts the full name to `XenharmonicCa…`. Everywhere else, the
app has its full name.

## Manifest

```json
{
  "name": "Xenharmonic Calculator",
  "short_name": "Xen Calc",
  "description": "A pocket calculator for composers of microtonal music: just intonation ratios, cents, EDOs and chords.",
  "lang": "en",
  "display": "standalone",
  "theme_color": "#DDE9E3",
  "background_color": "#DDE9E3"
}
```

`start_url` and `scope` are in [Tooling](../architecture/tooling.md#pwa). Leave out `orientation`: WCAG 2.2 AA doesn't
allow locking it.

## Colours around the app

All are `--xc-ground`, so the toolbar and what the system draws around it look like one surface.

| Where | Light | Dark |
| ----- | ----- | ---- |
| `<meta name="theme-color">`, one for each `prefers-color-scheme` | `#DDE9E3` | `#0F2520` |
| Background of `html` | `#DDE9E3` | `#0F2520` |
| iOS launch screen, and the web view before the page is drawn | `#DDE9E3` | `#0F2520` |
| Manifest | `#DDE9E3` | None: browsers don't widely support dark colours in a manifest, so what they draw from it stays light |

- The background of `html` is needed because Safari, since version 26, colours its bars with it and ignores
  `theme-color`. Set it in the stylesheet, not from a script, so that a dark page doesn't start white.
- **The iOS launch screen** is this colour and nothing else: no logo, name or spinner. Remove Capacitor's splash picture
  from the storyboard, and use a named colour with a dark variant.
- Starting the app cold must not flash white or change colour, in either theme.
