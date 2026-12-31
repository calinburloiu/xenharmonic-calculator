# Xenharmonic Calculator

A pocket calculator for composers of microtonal music. It does quick calculations with just intonation ratios, cents,
EDOs (Equal Divisions of the Octave) and chords, and plays them, so that you can compare them by ear.

**[Open the app](https://calinburloiu.github.io/xenharmonic-calculator/)** in a current version of Safari, Chrome, Edge
or Firefox, on a phone or a computer. It is free and has no account and no server: what you type stays on your device.

| From Ratio | To Ratio | Chord |
| :--------: | :------: | :---: |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/from-ratio-dark.png"><img src="docs/screenshots/from-ratio-light.png" width="240" alt="A search bar, and the ratio 7/4 with its size in 31-EDO, its prime factors and its names"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/to-ratio-dark.png"><img src="docs/screenshots/to-ratio-light.png" width="240" alt="A list of ratios near 400 cents, each with its error in cents"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/chord-dark.png"><img src="docs/screenshots/chord-light.png" width="240" alt="The ratios 5/4, 3/2 and 7/4, and their chord ratio 4:5:6:7"></picture> |

## What it does

| Tab | Use it to |
| --- | --------- |
| **From Ratio** | See the size of a ratio, its prime factors and its names, or find an interval by its name, its ratio, a number or a prime factor |
| **To Ratio** | Find simple ratios near a size in cents, near a step of an EDO, or near a more complex ratio. You choose the tolerance, the prime factors and the largest number |
| **Operations** | Multiply or divide two ratios, which adds or subtracts the intervals, or raise a ratio to a power, which repeats the interval. **Normalize** brings the result inside an octave. You also see the prime factors and names of the result |
| **Chord** | Build a chord from ratios and get its chord ratio: `5/4` and `3/2` over `1/1` give `4:5:6` |

Good to know:

- **To enter a ratio**, type its two numbers, or change them with `−` and `+`.
- **To hear a ratio**, tap its size, next to ▶. You hear it against `1/1`.
- **The button at the top**, such as `Cents`, chooses how sizes are shown: in cents, or in steps of any EDO up to 9999.
  In 31-EDO, `3/2` is `18\31 +5.2¢`: 18 steps, and 5.2 cents more.
- **The `⋮` menu** of a ratio copies, pastes, normalizes, simplifies or inverts it, or sends it to another tab.
- **The bar of a fraction is a ruler** of one octave, and the needle shows where the ratio is in it.
- **The `☰` menu**, at the top right, has the settings: the note that sounds as `1/1`, and whether the notes of a ratio
  play together (Harmonic) or one after the other (Melodic). It also has help, and the credits and licenses.

The app keeps your settings and what you typed in each tab.

## Install it from the browser

This is the easiest way, also on an iPhone. Open
[the app](https://calinburloiu.github.io/xenharmonic-calculator/), then:

| Where | How |
| ----- | --- |
| iPhone, iPad: Safari | Tap Share, which may be inside the page menu beside the address, then **Add to Home Screen**, which may be further down or under **View More**. Leave **Open as Web App** on if you see it, and tap **Add** |
| Android: Chrome | Tap `⋮`, then the entry to install the app or add it to the home screen, then **Install** |
| Computer: Chrome | Click the install icon in the address bar, or `⋮`, then **Cast, save, and share > Install page as app** |
| Computer: Edge | Click the **App available** icon in the address bar, then **Install** |
| Mac: Safari, from macOS 14 | Choose **File > Add to Dock** |

On a phone, the app is called **Xenharmonic** under its icon.

- **Open the installed app once while you are online.** From then on it also works offline.
- It can start without what you typed in the browser, because it may have a storage of its own.
- It updates itself: a new version is downloaded when you open the app online, and is there one of the next times.

## Install it on an iPhone from Xcode

There is also an iPhone app with the same functions. It is not in the App Store, so you have to build it yourself. A
free Apple Account is enough, but then the app **stops working after 7 days**, until you install it again from Xcode.
It also allows at most 3 such apps on one iPhone.

You need a Mac with macOS 26.6 or newer, [Xcode](https://developer.apple.com/xcode/) 27 and
[Node.js](https://nodejs.org/) 24.2 or newer, and an iPhone with iOS 17 or newer. On an older iPhone, install it from
the browser.

1. Get the code and build the web part of the app:

   ```sh
   git clone https://github.com/calinburloiu/xenharmonic-calculator.git
   cd xenharmonic-calculator
   npm ci
   npm run ios:sync
   ```

2. Open the project in Xcode: `open ios/App/App.xcodeproj`.
3. In Xcode's settings, add your Apple Account.
4. Connect the iPhone with a cable, unlock it, and trust the computer if it asks. Choose the iPhone at the top of the
   Xcode window. If Xcode offers **Get** for iOS there, click it first: it downloads what is missing.
5. On the iPhone, turn on **Settings > Privacy & Security > Developer Mode**, which is there only once the iPhone has
   been connected to Xcode. Let it restart, unlock it, tap **Enable** and enter your passcode.
6. In Xcode, select the project **App** in the sidebar, then the target **App**, and open **Signing & Capabilities**. As
   **Team**, choose your personal team instead of the author's. If Xcode says that the bundle identifier is not
   available, change it to one of your own, such as `com.example.xenharmonic`. If a **Register** button appears, click
   it.
7. In Xcode, press **Run** (⌘R).
8. If the iPhone doesn't open the app because it doesn't trust the developer, allow it in **Settings > General > VPN &
   Device Management**, and run it again.

To get a new version, or after the 7 days, run `git pull`, `npm ci` and `npm run ios:sync`, and press **Run** again.
If `git pull` refuses because of your changes, run `git restore ios` first, and do step 6 again afterwards.

To try the app without an iPhone, do steps 1 and 2, choose a simulated iPhone at the top of the Xcode window (click
**Get** for iOS first if Xcode offers it), and press **Run**. The app opens in a window on the Mac.

## Development

`npm ci` installs what is needed, `npm run dev` starts the app on your computer, and `npm run check` runs all checks.
The [requirements](docs/requirements.md), the [architecture](docs/architecture/README.md) and the
[UX design](docs/ux/README.md) are in `docs/`.

## Credits and licenses

- **Code**: [Apache License 2.0](LICENSE.txt).
- **Interval names**: from the [Gallery of just intervals](https://en.xen.wiki/w/Gallery_of_just_intervals) by the
  contributors of the Xenharmonic Wiki, under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/),
  which **doesn't allow commercial use**. Changed: only ratios and names were kept. This also holds for the names in the
  first picture above. See [`data/xen-wiki/`](data/xen-wiki/README.md).
- **Typeface**: [Archivo](https://fonts.google.com/specimen/Archivo), under the SIL Open Font License 1.1.
- **Built with** [Lit](https://lit.dev/) and, for the iPhone, [Capacitor](https://capacitorjs.com/). The license
  texts of all libraries are in the app: `☰` > **Credits and licenses**.
