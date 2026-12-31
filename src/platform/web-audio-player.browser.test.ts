/*
 * Copyright 2026 Călin-Andrei Burloiu
 *
 *    Licensed under the Apache License, Version 2.0 (the "License");
 *    you may not use this file except in compliance with the License.
 *    You may obtain a copy of the License at
 *
 *        http://www.apache.org/licenses/LICENSE-2.0
 *
 *    Unless required by applicable law or agreed to in writing, software
 *    distributed under the License is distributed on an "AS IS" BASIS,
 *    WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 *    See the License for the specific language governing permissions and
 *    limitations under the License.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeAudioContext } from '../../tests/support/fake-audio-context.ts';
import type { PlayRequest } from './ports.ts';
import { WebAudioPlayer } from './web-audio-player.ts';

/** Sounds from 0.02 to 3.17 s. */
const FIFTH: PlayRequest = { frequencies: [200, 300], mode: 'together' };
const FIRST = { name: 'first' };
const SECOND = { name: 'second' };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
});

/** `prepare` changes each context when it is created. */
function createPlayer(prepare: (context: FakeAudioContext, index: number) => void = () => {}) {
  const contexts: FakeAudioContext[] = [];
  const player = new WebAudioPlayer(() => {
    const context = new FakeAudioContext();
    prepare(context, contexts.length);
    contexts.push(context);
    return context as unknown as AudioContext;
  });
  const listener = vi.fn();
  const unsubscribe = player.subscribe(listener);
  return { player, contexts, listener, unsubscribe };
}

const wait = (milliseconds: number) => vi.advanceTimersByTimeAsync(milliseconds);

/** A player that sounds, 1 s after the start. */
async function createPlaying() {
  const created = createPlayer();
  created.player.play(FIRST, FIFTH);
  await wait(0);
  const context = created.contexts[0]!;
  context.setTime(1);
  created.listener.mockClear();
  return { ...created, context };
}

describe('WebAudioPlayer', () => {
  it('creates the audio context on the first play, inside the tap, and keeps it', async () => {
    const { player, contexts } = createPlayer();
    expect(contexts).toHaveLength(0);

    player.play(FIRST, FIFTH);
    expect(contexts).toHaveLength(1);

    await wait(0);
    player.play(SECOND, FIFTH);
    await wait(1000);
    expect(contexts).toHaveLength(1);
  });

  it('plays the notes, and says whose they are until the last one ends (SND-1)', async () => {
    const { player, contexts, listener } = createPlayer();
    expect(player.current).toBeUndefined();

    player.play(FIRST, FIFTH);
    expect(player.current).toBe(FIRST);
    expect(listener).toHaveBeenCalledTimes(1);

    await wait(0);
    const ended = new Promise<void>((resolve) => player.subscribe(resolve));
    const loudest = await contexts[0]!.render();
    expect(loudest(0.02, 3)).toBeGreaterThan(0.5);
    expect(loudest(3.18, 10)).toBe(0);
    await ended;
    expect(player.current).toBeUndefined();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('plays one note after the other (SND-2)', async () => {
    const { player, contexts } = createPlayer();

    player.play(FIRST, { frequencies: [200, 300, 400], mode: 'oneAtATime' });
    await wait(0);

    const loudest = await contexts[0]!.render();
    expect(loudest(1.3, 1.7)).toBeGreaterThan(0.2);
    expect(loudest(2, 10)).toBe(0);
  });

  it('stops for its owner', async () => {
    const { player, context, listener } = await createPlaying();

    player.stop(FIRST);

    expect(player.current).toBeUndefined();
    expect(listener).toHaveBeenCalledTimes(1);
    const loudest = await context.render();
    expect(loudest(0.5, 1)).toBeGreaterThan(0.3);
    expect(loudest(1.06, 10)).toBe(0);
  });

  it('does not stop for another owner', async () => {
    const { player, context, listener } = await createPlaying();

    player.stop(SECOND);

    expect(player.current).toBe(FIRST);
    expect(listener).not.toHaveBeenCalled();
    expect((await context.render())(2, 3)).toBeGreaterThan(0.3);
  });

  it('plays one sound at a time, and never clips when another one starts', async () => {
    const { player, context, listener } = await createPlaying();

    player.play(SECOND, FIFTH);
    await wait(0);

    expect(player.current).toBe(SECOND);
    expect(listener).toHaveBeenCalledTimes(1);
    const loudest = await context.render();
    const alone = loudest(0, 1);
    expect(alone).toBeLessThanOrEqual(1);
    expect(loudest(1, 10)).toBeLessThanOrEqual(alone * 1.01);
    expect(loudest(3.5, 4)).toBeGreaterThan(0.3);
    expect(loudest(4.3, 10)).toBe(0);
  });

  it('can play again for the same owner, for whom nothing changes', async () => {
    const { player, context, listener } = await createPlaying();

    player.play(FIRST, FIFTH);
    await wait(0);

    expect(player.current).toBe(FIRST);
    expect(listener).not.toHaveBeenCalled();
    expect((await context.render())(3.5, 4)).toBeGreaterThan(0.3);
  });

  it('does not call a listener that has unsubscribed', () => {
    const { player, listener, unsubscribe } = createPlayer();

    unsubscribe();
    player.play(FIRST, FIFTH);

    expect(listener).not.toHaveBeenCalled();
  });
});

describe('the audio context', () => {
  it('is suspended 1 s after the sound, and resumed for the next one', async () => {
    const { player, context } = await createPlaying();
    player.stop(FIRST);

    await wait(999);
    expect(context.state).toBe('running');
    await wait(1);
    expect(context.state).toBe('suspended');

    player.play(SECOND, FIFTH);
    await wait(0);
    expect(context.state).toBe('running');
    expect(player.current).toBe(SECOND);
    expect((await context.render())(1.1, 4)).toBeGreaterThan(0.5);
  });

  it('is not suspended when the next sound has started', async () => {
    const { player, context } = await createPlaying();
    player.stop(FIRST);
    await wait(500);

    player.play(SECOND, FIFTH);
    await wait(5000);

    expect(context.state).toBe('running');
  });

  it('plays also when it is just being suspended', async () => {
    const { player, context } = await createPlaying();
    player.stop(FIRST);

    vi.advanceTimersByTime(1000);
    expect(context.state).toBe('running');
    player.play(SECOND, FIFTH);
    await wait(0);

    expect(context.state).toBe('running');
    expect(player.current).toBe(SECOND);
  });

  it('is resumed after an interruption, which ends the sound', async () => {
    const { player, contexts, context, listener } = await createPlaying();

    context.interrupt();
    expect(player.current).toBeUndefined();
    expect(listener).toHaveBeenCalledTimes(1);

    context.setTime(1.5);
    player.play(SECOND, { frequencies: [200], mode: 'oneAtATime' });
    await wait(0);
    expect(contexts).toHaveLength(1);
    expect(player.current).toBe(SECOND);
    const loudest = await context.render();
    expect(loudest(1.52, 2)).toBeGreaterThan(0.2);
    expect(loudest(2.3, 10)).toBe(0); // nothing is left of the first sound
  });

  it('does not end the next sound when the interrupted one would have ended', async () => {
    const { player, context, listener } = await createPlaying();
    context.interrupt();
    context.setTime(1.5);
    player.play(SECOND, FIFTH);
    await wait(0);
    listener.mockClear();
    const afterBoth = new OscillatorNode(context);
    const bothEnded = new Promise((resolve) => (afterBoth.onended = resolve));
    afterBoth.start(5);
    afterBoth.stop(6);

    await context.render();
    await bothEnded;

    expect(player.current).toBeUndefined();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['waits for 500 ms', 'waits', 500],
    ['fails', 'fails', 0],
  ] as const)('is replaced if resuming it %s', async (_, whenResumed, delay) => {
    const { player, contexts, context } = await createPlaying();
    context.interrupt();
    context.whenResumed = whenResumed;

    player.play(SECOND, FIFTH);
    expect(contexts).toHaveLength(1);
    await wait(delay);

    expect(contexts).toHaveLength(2);
    expect(context.state).toBe('closed');
    expect(player.current).toBe(SECOND);
    expect((await contexts[1]!.render())(0.02, 3)).toBeGreaterThan(0.5);
  });

  it('does not make the next sound wait after it is replaced, although a sound was stopped before', async () => {
    const { player, contexts, context } = await createPlaying();
    context.setTime(2.5);
    player.stop(FIRST);
    context.interrupt();
    context.whenResumed = 'fails';

    player.play(SECOND, FIFTH);
    await wait(0);

    expect((await contexts[1]!.render())(0.02, 1)).toBeGreaterThan(0.5);
  });

  it('is not replaced for a sound that was stopped meanwhile', async () => {
    const { player, contexts, context } = await createPlaying();
    context.interrupt();
    context.whenResumed = 'waits';

    player.play(SECOND, FIFTH);
    await wait(100);
    player.stop(SECOND);
    await wait(1000);

    expect(contexts).toHaveLength(1);
  });

  it('is given 500 ms to resume', async () => {
    const { player, contexts, context } = await createPlaying();
    context.interrupt();
    context.whenResumed = 'waits';

    player.play(SECOND, FIFTH);
    await wait(499);

    expect(contexts).toHaveLength(1);
  });

  it('has more time to start when it is new, and then the sound is given up', async () => {
    const { player, contexts } = createPlayer((context) => (context.whenResumed = 'waits'));

    player.play(FIRST, FIFTH);
    await wait(2999);
    expect(player.current).toBe(FIRST);
    await wait(1);

    expect(player.current).toBeUndefined();
    expect(contexts).toHaveLength(1);
  });

  it('keeps its time to start when another sound is played meanwhile', async () => {
    const { player, contexts } = createPlayer((context) => (context.whenResumed = 'runsLate'));

    player.play(FIRST, FIFTH);
    await wait(200);
    player.play(SECOND, FIFTH);
    await wait(1000);

    expect(contexts).toHaveLength(1);
    expect(player.current).toBe(SECOND);
    expect((await contexts[0]!.render())(0.02, 3)).toBeGreaterThan(0.5);
  });

  it('has the same time to start when it replaces another one', async () => {
    const { player, contexts } = createPlayer((context, i) => (context.whenResumed = i === 0 ? 'runs' : 'runsLate'));
    player.play(FIRST, FIFTH);
    await wait(0);
    contexts[0]!.interrupt();
    contexts[0]!.whenResumed = 'fails';

    player.play(FIRST, FIFTH);
    await wait(200);
    player.play(SECOND, FIFTH);
    await wait(1000);

    expect(contexts).toHaveLength(2);
    expect((await contexts[1]!.render())(0.02, 3)).toBeGreaterThan(0.5);
  });

  it('is given up only for the last of two sounds, 3 s after it was played', async () => {
    const { player, contexts } = createPlayer((context) => (context.whenResumed = 'waits'));

    player.play(FIRST, FIFTH);
    await wait(100);
    player.play(SECOND, FIFTH);
    await wait(2999);
    expect(player.current).toBe(SECOND);
    await wait(1);

    expect(player.current).toBeUndefined();
    expect(contexts).toHaveLength(1);
  });

  it('is a new one for the next sound if it never started', async () => {
    const { player, contexts } = createPlayer((context, i) => (context.whenResumed = i === 0 ? 'waits' : 'runs'));
    player.play(FIRST, FIFTH);
    await wait(3000);

    player.play(SECOND, FIFTH);
    expect(contexts).toHaveLength(2);
    await wait(0);

    expect(contexts[0]!.state).toBe('closed');
    expect((await contexts[1]!.render())(0.02, 3)).toBeGreaterThan(0.5);
  });

  it('gives the sound up if it cannot be created, and is created for the next one', async () => {
    let fails = true;
    const { player, contexts } = createPlayer(() => {
      if (fails) {
        throw new DOMException('No audio device', 'NotSupportedError');
      }
    });

    player.play(FIRST, FIFTH);
    await wait(0);
    expect(player.current).toBeUndefined();

    fails = false;
    player.play(SECOND, FIFTH);
    await wait(0);
    expect(player.current).toBe(SECOND);
    expect((await contexts[0]!.render())(0.02, 3)).toBeGreaterThan(0.5);
  });

  it('plays nothing if the sound was stopped before it could start', async () => {
    const { player, contexts } = createPlayer();

    player.play(FIRST, FIFTH);
    player.stop(FIRST);
    await wait(1000);

    expect(contexts[0]!.state).toBe('suspended');
    expect((await contexts[0]!.render())(0, 10)).toBe(0);
  });

  it('plays only the last of two sounds that wait for it', async () => {
    const { player, contexts } = createPlayer();

    player.play(FIRST, FIFTH);
    player.play(SECOND, { frequencies: [200], mode: 'oneAtATime' });
    await wait(0);

    expect(player.current).toBe(SECOND);
    const loudest = await contexts[0]!.render();
    expect(loudest(0, 0.5)).toBeGreaterThan(0.2);
    expect(loudest(1, 10)).toBe(0);
  });
});

describe('the mute switch on iPhone (SND-4)', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'audioSession');
  });

  it('does not silence the app, because its sound is for playback', () => {
    const audioSession = { type: 'auto' };
    Object.defineProperty(navigator, 'audioSession', { value: audioSession, configurable: true });
    const { player } = createPlayer(() => expect(audioSession.type).toBe('playback'));

    player.play(FIRST, FIFTH);

    expect(audioSession.type).toBe('playback');
  });
});
