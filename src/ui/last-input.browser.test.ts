/*
 * Copyright 2026 Calin-Andrei Burloiu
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

import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { isKeyboardInUse, pressEnd } from './last-input.ts';

const input = (type: string) => document.body.dispatchEvent(new Event(type, { bubbles: true }));

describe('isKeyboardInUse', () => {
  it('tells whether a key was pressed after the last tap', () => {
    input('keydown');
    expect(isKeyboardInUse()).toBe(true);

    input('pointerdown');
    expect(isKeyboardInUse()).toBe(false);

    input('keydown');
    expect(isKeyboardInUse()).toBe(true);
  });

  it('notices also what a component keeps for itself', () => {
    input('pointerdown');
    document.body.addEventListener('keydown', (event) => event.stopPropagation(), { once: true });

    input('keydown');

    expect(isKeyboardInUse()).toBe(true);
  });
});

describe('pressEnd', () => {
  it('comes after a moment when nothing is pressed', async () => {
    vi.useFakeTimers();
    onTestFinished(() => void vi.useRealTimers());
    input('pointerdown');
    input('pointerup');
    await vi.advanceTimersByTimeAsync(1000);
    const onEnd = vi.fn();
    void pressEnd().then(onEnd);

    await vi.advanceTimersByTimeAsync(100);

    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('waits for the click of a quick tap, which is over already', async () => {
    vi.useFakeTimers();
    onTestFinished(() => void vi.useRealTimers());
    const onEnd = vi.fn();
    void pressEnd().then(onEnd);

    await vi.advanceTimersByTimeAsync(10);
    input('pointerdown');
    await vi.advanceTimersByTimeAsync(50);
    input('pointerup');
    await vi.advanceTimersByTimeAsync(499);
    expect(onEnd).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('also waits for a press that is reported a moment later', async () => {
    vi.useFakeTimers();
    onTestFinished(() => void vi.useRealTimers());
    const onEnd = vi.fn();
    void pressEnd().then(onEnd);

    await vi.advanceTimersByTimeAsync(50);
    input('pointerdown');
    await vi.advanceTimersByTimeAsync(1000);
    expect(onEnd).not.toHaveBeenCalled();

    input('pointerup');
    await vi.advanceTimersByTimeAsync(500);
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it.each(['pointerup', 'pointercancel'])('comes after %s, and after the click that may follow it', async (type) => {
    vi.useFakeTimers();
    onTestFinished(() => void vi.useRealTimers());
    input('pointerdown');
    const onEnd = vi.fn();
    void pressEnd().then(onEnd);

    await vi.advanceTimersByTimeAsync(1000);
    input(type);
    await vi.advanceTimersByTimeAsync(499);
    expect(onEnd).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('comes after the click of a tap whose release is never reported, as near the selection handles of iOS', async () => {
    vi.useFakeTimers();
    onTestFinished(() => void vi.useRealTimers());
    input('pointerdown');
    const onEnd = vi.fn();
    void pressEnd().then(onEnd);

    await vi.advanceTimersByTimeAsync(1000);
    input('click');
    await vi.advanceTimersByTimeAsync(500);

    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('does not wait longer for a click without a press, as Enter on a button makes', async () => {
    vi.useFakeTimers();
    onTestFinished(() => void vi.useRealTimers());
    input('pointerdown');
    input('pointerup');
    await vi.advanceTimersByTimeAsync(1000);
    input('keydown');
    input('click');
    const onEnd = vi.fn();
    void pressEnd().then(onEnd);

    await vi.advanceTimersByTimeAsync(100);

    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('also waits for the next press, if that begins before the wait is over', async () => {
    vi.useFakeTimers();
    onTestFinished(() => void vi.useRealTimers());
    input('pointerdown');
    input('pointerup');
    const onEnd = vi.fn();
    void pressEnd().then(onEnd);

    await vi.advanceTimersByTimeAsync(450);
    input('pointerdown');
    await vi.advanceTimersByTimeAsync(1000);
    expect(onEnd).not.toHaveBeenCalled();

    input('pointerup');
    await vi.advanceTimersByTimeAsync(499);
    expect(onEnd).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it.each([
    ['before', 0],
    ['during', 1000],
  ])('does not wait for a release that was never reported, once a key is pressed %s the wait', async (_, delay) => {
    vi.useFakeTimers();
    onTestFinished(() => void vi.useRealTimers());
    input('pointerdown');
    input('pointerup');
    await vi.advanceTimersByTimeAsync(1000);
    input('pointerdown');
    const onEnd = vi.fn();
    if (delay === 0) {
      input('keydown');
    }
    void pressEnd().then(onEnd);
    await vi.advanceTimersByTimeAsync(delay);
    if (delay > 0) {
      expect(onEnd).not.toHaveBeenCalled();
      input('keydown');
    }

    await vi.advanceTimersByTimeAsync(100);

    expect(onEnd).toHaveBeenCalledOnce();
  });
});
