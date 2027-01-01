# Platform

`src/platform/`: everything that depends on where the app runs.

## Ports

`src/platform/ports.ts` has only types. `ui` and `app` code depends on these; only `app/main.ts` creates the
implementations.

```ts
export type ClipboardRead =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly reason: 'empty' | 'refused' };

export interface ClipboardPort {
  writeText(text: string): Promise<boolean>; // false if refused
  readText(): Promise<ClipboardRead>;
}

export interface StatePort {
  load(): Promise<string | null>; // null if nothing was saved, or if it can't be read
  save(json: string): Promise<void>; // neither method rejects: if storage is refused, nothing is kept
}

export interface PlayRequest {
  readonly frequencies: readonly number[]; // Hz, ascending
  readonly mode: 'together' | 'oneAtATime';
}
export interface PlayerPort {
  readonly current: object | undefined; // the owner of what sounds now
  play(owner: object, request: PlayRequest): void; // stops what sounds; call it inside a tap
  stop(owner: object): void; // does nothing if another owner is playing
  subscribe(listener: () => void): () => void; // called when `current` changes
}
```

| Port | Web | iPhone |
| ---- | --- | ------ |
| `ClipboardPort` | `WebClipboard` | The same |
| `StatePort` | `LocalStorageState` | `PreferencesState`, with `@capacitor/preferences` |
| `PlayerPort` | `WebAudioPlayer`, see [Sound](sound.md) | The same |

`main.ts` chooses by `import.meta.env.MODE === 'native'`, which is known at build time, and imports
`PreferencesState` dynamically. So the web bundle has no Capacitor code.

## Clipboard

`navigator.clipboard` on every platform. What the user sees when the app reads:

| Where | Behaviour |
| ----- | --------- |
| Chrome, Edge | A permission prompt the first time, then none. If blocked, `NotAllowedError` |
| Safari, Firefox, the iPhone app | No prompt for text copied in the app itself. Otherwise a small **Paste** bubble at the tap: tapping it gives the text, tapping elsewhere gives `NotAllowedError`, and also presses what is there |

- Any error, and a missing `navigator.clipboard`, is `refused`. An empty or blank text is `empty`.
- The other way in is the system's paste gesture in a number box. It needs no permission: see
  [Pasting](ui.md#pasting).
- `@capacitor/clipboard` is not used. It would show a system alert instead of the bubble, and it reports a refusal as an
  empty clipboard. An Android WebView may refuse `readText`; if it does, add an implementation with this plugin there.

## Storage

- **Web**: `localStorage`, key `xenharmonic-calculator/state`. All project sites of `calinburloiu.github.io` share one
  storage area, so every key, and every cache name, needs this prefix. Reading and writing can throw (private mode,
  quota): then the app works without saving.
- **iPhone**: `@capacitor/preferences` (`UserDefaults`), the same key. iOS may delete the `localStorage` of a web view
  when space is low.
- `UserDefaults` is an API for which Apple wants a reason. `@capacitor/preferences` has no privacy manifest and is linked
  into the app, so `PrivacyInfo.xcprivacy` of the app gives it: `CA92.1`, data that only the app itself can access. It also
  says that the app collects nothing. A new plugin may need another entry.

## Links

A plain `<a href="https://…" target="_blank" rel="noreferrer">`. Capacitor opens it in the system browser. No plugin.

## iOS project

- Capacitor 9: Node 24, Xcode 27 and iOS 16 or newer. Dependencies come through Swift Package Manager; there is no
  CocoaPods.
- App ID `org.calinburloiu.xenharmoniccalculator`, name `Xenharmonic Calculator`, `webDir: 'dist/native'`,
  `zoomEnabled: true` (`GEN-1`: otherwise text can't be enlarged).
- The deployment target is iOS 16.4, not 16.0 as in Capacitor's template, to match the
  [build target](tooling.md#browsers).
- `ios/` is committed. The web files, the generated configuration and `ios/App/CapApp-SPM/symlinks` are ignored, so a
  fresh clone needs `npm run ios:sync` before Xcode can build.
- The label under the icon is `CFBundleDisplayName` in `Info.plist`: see [App icon](../ux/app-icon.md#names).
- `ITSAppUsesNonExemptEncryption` in `Info.plist` is `false`: neither the app nor Capacitor encrypts anything. Otherwise App
  Store Connect asks about it for each build.
- **No flash at the start.** The asset catalog has the colour `Ground`, with a dark variant. It is the whole launch screen
  (`UILaunchScreen` in `Info.plist`, instead of a storyboard), and `GroundViewController` in `CapacitorView.swift` gives
  it to the web view until the page is drawn. Capacitor's own `backgroundColor` has no dark variant.
- That class is the only native code of our own. If more becomes necessary, the smallest addition to the generated project
  wins over a new plugin.
- The orientation isn't locked (WCAG 1.3.4): keep the generated `UISupportedInterfaceOrientations`.
- The web view fills the screen, including the safe areas: `viewport-fit=cover` in `index.html`, and
  `env(safe-area-inset-*)` through the tokens `--xc-safe-top`, `-right`, `-bottom` and `-left`.
- **On the owner's phone**: open `ios/App/App.xcodeproj`, run. With a free account the app expires after 7 days and must
  be installed again. The project has the team ID of the owner, which isn't a secret: every signed app contains it. Others
  choose their own team and don't commit it.

How to publish it is in [`docs/publishing/ios.md`](../publishing/ios.md).

## Adding Android

`npm i @capacitor/android`, `npx cap add android`, and the native build as it is. Then check `readText` (above), sound
after the app returns from the background, whether `visible-area.ts` sees the keyboard (it needs a web view that isn't
resized by it), and the system Back button, which must close a sheet and go back through the tabs.
