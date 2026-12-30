# Sound

Covers `SND`, `RAT-9`, `TO-5`, `CHD-6`. `PlayerPort` is defined in [Platform](platform.md#ports), frequencies are
computed in [`core/notes.ts`](domain.md#notes-notests).

```text
xc-size-button / xc-chord-ratio ──play(owner, request)──► WebAudioPlayer ──schedule()──► Sound
```

- `play` and `stop` are the whole interface. The owner is the component that plays, so each button knows whether it is
  the one that sounds. Starting one stops the other.
- The component calls `stop(this)` when its interval or chord changes and when it is removed. Only the active tab is in
  the DOM, so changing tab stops the sound.
- `xc-app` stops whatever sounds when the frequency of the base note changes, so the components needn't. A change of the
  play mode or the unit doesn't stop it.
- The menu doesn't play by itself, because it closes. It lets the ratio's size button play: see
  [Components](ui.md#components).
- An interval plays `1/1` and the interval. A chord plays `1/1` and all its notes. Equal frequencies play once.
- If `audibility(frequencies)` isn't `audible`, the button is disabled and says why.

## Schedule

`src/platform/schedule.ts` is a pure function, so timing is tested without audio:

```ts
export interface NoteEvent {
  readonly frequency: number;
  readonly start: number; // seconds from the start of the sound
  readonly duration: number; // up to the start of the release
  readonly gain: number;
}
export function schedule(request: PlayRequest): readonly NoteEvent[];
```

| Mode, and its name in the app | Start of note i | Duration | Gain of each of N notes |
| ----------------------------- | --------------- | -------- | ----------------------- |
| `together`, Harmonic | 0 | 3 s | 0.8 / N, at most 0.68 |
| `oneAtATime`, Melodic | i × 0.6 s | 0.55 s | 0.4 |

With the timbre below, these gains can't clip, so there is no compressor: it would change the beating that the user
listens for. The limit of 0.68 is for a note alone, such as `1/1`, which could reach 1.14 without it. Two or more notes
stay below 1 even where all their waves are highest, or lowest, at once, whatever their frequencies. If you change a
gain, or the harmonics, their amplitudes or their phases, calculate this again. Two sounds
together could clip, so a sound that replaces another one starts only when that one has faded out.

## Timbre

In `src/platform/sound.ts`: one `OscillatorNode` per note, each with its own `PeriodicWave` of 19 harmonics.

| Of harmonic k of note j | Value |
| ----------------------- | ----- |
| Amplitude, times the gain of the note | `0.87 / k^1.5` |
| Phase, in radians | `π k² / 19 + j × π (3 − √5)` |

- The owner chose this sound by ear. Louder high harmonics, such as `1 / k`, sounded distorted in chords. The strong low
  ones make beating audible.
- **Nothing starts in phase**, or the peaks of all notes would add up to a buzz. The notes are the golden angle apart,
  about 2.4 radians, which spreads any number of them.
- **j is the place of the note in the request**, from 0, in both play modes. The frequencies ascend, so the lowest note
  is note 0. A chord that changes stops, and the next one is counted from 0 again. So the same ratio or chord always
  sounds the same.
- **The browser must not scale the wave** (`disableNormalization`): it would divide it by its peak, which depends on the
  phases, so each note would have another loudness. 0.87 is the level that the owner heard, and there is no room for
  much more: at 0.89, two notes could clip.
- The browser leaves out harmonics above half the sample rate, and can soften those above some 14 kHz.

Envelope with a `GainNode`: attack 10 ms, decay to 70% in 200 ms, release 150 ms. Stopping early uses a 30 ms release,
or it clicks. It is applied to one more `GainNode` that all notes go through, so it doesn't matter where in its envelope
each note is. These numbers are in one constant; they are a starting point to be tuned by ear.

## Audio context

- Create it on the first `play`, not at startup: browsers allow sound only after a tap.
- Before every play, call `resume()`, also if the state is `running`: the context may be about to be suspended. On iOS
  the state is `interrupted` after a phone call or a lock. If it doesn't become `running` within 500 ms, close it and
  create a new one.
- A context that has never run has 3 s from the last tap, because replacing it wouldn't help. After that, or if it can't
  be created, the sound is given up: the button stops showing that it plays, and the next tap creates a new context.
- An interruption ends the sound. Otherwise its rest would be heard after the phone call.
- Everything is scheduled 20 ms ahead, because the browser calculates the audio in advance: a change for right now could
  come late, and click.
- Suspend it 1 s after the last note. A running context keeps the audio session active, which would keep other apps'
  music paused and the system's audio indicator visible.

## Mute switch on iPhone

By default iOS treats Web Audio as ambient sound, which the mute switch silences. Before creating the context:

```ts
if (navigator.audioSession !== undefined) navigator.audioSession.type = 'playback';
```

The API exists in WebKit only and has no TypeScript types yet: they are declared in
`src/platform/audio-session.d.ts`. It works in Safari and in the app, so no native code is needed. While sound plays,
iPhones with a Dynamic Island show the audio indicator, and other apps' music pauses.

## Tests

| What | How |
| ---- | --- |
| `schedule`, `chordFrequencies`, `audibility` | Unit tests |
| Player state, one sound at a time, resume, suspend | Browser tests with `FakeAudioContext` from `tests/support/`: the test controls its state and time, and can render what was scheduled. The constructor takes the function that creates contexts |
| Play buttons: what they ask for, when they stop | Component tests with `FakePlayer` from `tests/support/`, which plays nothing |
| Timbre: amplitudes and phases of the harmonics, beating, no sample above 1, no click at the end | Browser tests that render with `OfflineAudioContext` |
| Whether it sounds good; mute switch, phone call, headphones | The owner, on a phone. No agent can check these |
