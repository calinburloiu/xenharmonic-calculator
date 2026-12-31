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

import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeViewport } from '../../tests/support/fake-viewport.ts';
import { VisibleAreaWatch, type VisibleArea } from './visible-area.ts';

let watch: VisibleAreaWatch | undefined;

afterEach(() => {
  watch?.stop();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setUp() {
  const viewport = fakeViewport();
  const onChange = vi.fn<(area: VisibleArea) => void>();
  watch = new VisibleAreaWatch(onChange);
  return { watch, viewport, onChange, pageHeight: document.documentElement.clientHeight };
}

function setPageHeight(height: number): void {
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(height);
}

describe('VisibleAreaWatch (PLT-5)', () => {
  it('reports all of the page at first', () => {
    const { onChange, pageHeight } = setUp();

    expect(onChange.mock.calls).toEqual([[{ height: pageHeight, isKeyboardOpen: false }]]);
  });

  it('reports the keyboard when it opens and when it closes', () => {
    const { viewport, onChange, pageHeight } = setUp();

    viewport.resize(pageHeight - 370);
    expect(onChange).toHaveBeenLastCalledWith({ height: pageHeight - 370, isKeyboardOpen: true });

    viewport.resize(pageHeight);
    expect(onChange).toHaveBeenLastCalledWith({ height: pageHeight, isKeyboardOpen: false });
  });

  it.each([
    [150, false],
    [151, true],
  ])('covering %i px is a keyboard: %s', (covered, isKeyboardOpen) => {
    const { viewport, onChange, pageHeight } = setUp();

    viewport.resize(pageHeight - covered);

    expect(onChange).toHaveBeenLastCalledWith({ height: pageHeight - covered, isKeyboardOpen });
  });

  it('leaves room for a box, even if Safari reports less than what can be seen', () => {
    const { viewport, onChange } = setUp();

    viewport.resize(9);

    expect(onChange).toHaveBeenLastCalledWith({ height: 50, isKeyboardOpen: true });
  });

  it("doesn't take a lower window for a keyboard", () => {
    const { viewport, onChange } = setUp();

    setPageHeight(200);
    viewport.resize(200);

    expect(onChange).toHaveBeenLastCalledWith({ height: 200, isKeyboardOpen: false });
  });

  it('follows a phone that is turned while the keyboard is open', () => {
    const { viewport, onChange } = setUp();
    setPageHeight(844);
    viewport.resize(474);

    setPageHeight(390);
    viewport.resize(155);

    expect(onChange).toHaveBeenLastCalledWith({ height: 155, isKeyboardOpen: true });
  });

  it('looks again when only the window reports a change', () => {
    const { onChange, pageHeight } = setUp();

    setPageHeight(pageHeight + 200);
    window.dispatchEvent(new Event('resize'));

    expect(onChange).toHaveBeenLastCalledWith({ height: pageHeight, isKeyboardOpen: true });
  });

  it('reports nothing when the user zooms, with the keyboard closed or open', () => {
    const { viewport, onChange, pageHeight } = setUp();

    viewport.resize(pageHeight / 3, 3);
    expect(onChange).toHaveBeenCalledTimes(1);

    viewport.resize(pageHeight - 370);
    viewport.resize((pageHeight - 370) / 1.7, 1.7);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('scrolls the window back, but not while it is zoomed', () => {
    const { viewport } = setUp();
    const scrollTo = vi.spyOn(window, 'scrollTo').mockReturnValue();
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(120);

    viewport.resize(300, 2);
    viewport.scroll();
    expect(scrollTo).not.toHaveBeenCalled();

    viewport.resize(600, 1);
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
    viewport.scroll();
    expect(scrollTo).toHaveBeenCalledTimes(2);
  });

  it('leaves a window alone that is not scrolled', () => {
    const { viewport } = setUp();
    const scrollTo = vi.spyOn(window, 'scrollTo').mockReturnValue();

    viewport.scroll();

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('can be stopped', () => {
    const { watch, viewport, onChange } = setUp();

    watch.stop();
    viewport.resize(100);
    window.dispatchEvent(new Event('resize'));

    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe('VisibleAreaWatch.keyboardCloses (PLT-5)', () => {
  /** The keyboard is open, and the box has just lost the focus: Safari reports that only once the keyboard is closed. */
  function setUpClosing() {
    vi.useFakeTimers();
    const all = setUp();
    const keyboardOpen = { height: all.pageHeight - 370, isKeyboardOpen: true };
    const keyboardClosed = { height: all.pageHeight, isKeyboardOpen: false };
    all.viewport.resize(keyboardOpen.height);
    all.onChange.mockClear();
    all.watch.keyboardCloses();
    return { ...all, keyboardOpen, keyboardClosed };
  }

  it('reports the closed keyboard at once, and not again when the browser does', () => {
    const { viewport, onChange, pageHeight, keyboardClosed } = setUpClosing();
    expect(onChange.mock.calls).toEqual([[keyboardClosed]]);

    viewport.scroll();
    viewport.resize(pageHeight);
    vi.runAllTimers();

    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('follows the browser again after its next change', () => {
    const { viewport, onChange, pageHeight, keyboardOpen } = setUpClosing();
    viewport.resize(pageHeight);

    viewport.resize(keyboardOpen.height);

    expect(onChange).toHaveBeenLastCalledWith(keyboardOpen);
  });

  it('believes the browser if the keyboard is still open after a second', () => {
    const { onChange, keyboardOpen, keyboardClosed } = setUpClosing();

    vi.advanceTimersByTime(999);
    expect(onChange).toHaveBeenLastCalledWith(keyboardClosed);

    vi.advanceTimersByTime(1);
    expect(onChange).toHaveBeenLastCalledWith(keyboardOpen);
  });

  it('believes the browser at once if the keyboard stays', () => {
    const { watch, onChange, keyboardOpen, keyboardClosed } = setUpClosing();

    watch.keyboardStays();

    expect(onChange.mock.calls).toEqual([[keyboardClosed], [keyboardOpen]]);
  });

  it('counts the second from the last call', () => {
    const { watch, onChange, keyboardClosed } = setUpClosing();

    vi.advanceTimersByTime(600);
    watch.keyboardCloses();
    vi.advanceTimersByTime(600);

    expect(onChange.mock.calls).toEqual([[keyboardClosed]]);
  });

  it('counts a low bar as gone, too, which iOS shows with a hardware keyboard', () => {
    const { watch, viewport, onChange, pageHeight } = setUp();
    viewport.resize(pageHeight - 60);

    watch.keyboardCloses();

    expect(onChange).toHaveBeenLastCalledWith({ height: pageHeight, isKeyboardOpen: false });
  });

  it('changes nothing if the keyboard is closed', () => {
    const { watch, onChange } = setUp();

    watch.keyboardCloses();

    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('reports nothing more after it was stopped', () => {
    const { watch, onChange } = setUpClosing();

    watch.stop();
    vi.runAllTimers();

    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
