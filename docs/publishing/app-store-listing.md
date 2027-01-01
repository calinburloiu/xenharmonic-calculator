# App Store listing

What to enter in App Store Connect. How to get there is in [Publishing the iPhone app](ios.md).

## Fields

| Field | Limit | Value |
| ----- | ----- | ----- |
| Name | 30 | `Xenharmonic Calculator` |
| Subtitle | 30 | `Ratios, cents, EDOs and chords` |
| Keywords | 100 bytes | `microtonal,just intonation,tuning,interval,harmonics,temperament,music theory,octave,composer` |
| Category | | Music; second: Utilities |
| Price | | Free, without in-app purchases. `NAME-5` and the [license of the names](../../data/xen-wiki/README.md#license) need this |
| Copyright | | `2026 Călin-Andrei Burloiu` (Apple adds ©) |
| Privacy policy URL | | `https://github.com/calinburloiu/xenharmonic-calculator/blob/main/PRIVACY.md` |
| Marketing URL | | `https://calinburloiu.github.io/xenharmonic-calculator/` |
| Support URL | | **Open: the owner decides.** Apple wants a page with real contact information: an address, email or phone number |

The images are in [`screenshots/`](screenshots/).

## Description

At most 4000 characters, plain text.

> A pocket calculator for composers of microtonal music. It does quick calculations with just intonation ratios, cents,
> EDOs (Equal Divisions of the Octave) and chords, and plays them, so that you can compare them by ear.
>
> FROM RATIO: See the size of a ratio, its prime factors and its names, or find an interval by its name, its ratio, a
> number or a prime factor.
>
> TO RATIO: Find simple ratios near a size in cents, near a step of an EDO, or near a more complex ratio. You choose the
> tolerance, the prime factors and the largest number.
>
> OPERATIONS: Multiply or divide two ratios, which adds or subtracts the intervals, or raise a ratio to a power, which
> repeats the interval.
>
> CHORD: Build a chord from ratios and get its chord ratio: 5/4 and 3/2 over 1/1 give 4:5:6.
>
> Sizes are shown in cents or in steps of any EDO up to 9999. You choose the note that sounds as 1/1.
>
> Free and open source. No account, no ads, no tracking, and it works offline.
>
> Interval names come from the Gallery of just intervals by the contributors of the Xenharmonic Wiki, under CC BY-NC-SA
> 4.0. Changed: only ratios and names were kept.

If the app ships without the names, the last paragraph and the mentions of names go.

## Answers to Apple's questions

- **App Privacy**: "No, we do not collect data from this app". By
  [Apple's definition](https://developer.apple.com/app-store/app-privacy-details/), data that is processed only on the
  device isn't collected.
- **Content rights**: the app has content of others, the interval names, and the right to use it. This is true only once
  the [question of the license](xen-wiki-permission.md) is settled.
- **Age rating**: nothing in the questionnaire applies, as far as we know. The owner answers it. The links open in the
  system's browser, so the app has no unrestricted web access.
- **Export compliance**: App Store Connect doesn't ask, because `ITSAppUsesNonExemptEncryption` in `Info.plist` is
  `false`.

## Notes for App Review

Guideline 4.2 rejects apps that are only a repackaged website.

> The app is a calculator for microtonal music. It needs no account and no network: all calculations, the interval names
> and the sound are part of the app. To try it: in From Ratio, type 5 and 4, then tap the size next to the play sign to
> hear the interval. In Chord, tap Add ratio, enter 5/4 and close the keyboard (on an iPhone, with the check mark above
> it). Add 3/2 in the same way, then tap Harmonic to hear the chord.
