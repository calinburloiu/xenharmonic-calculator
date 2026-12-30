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

import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { isOnlyFinger } from './lost-touch.ts';

/** In px. Until then, the touch may be a tap or a scroll. */
const START = 10;
/** In px. From here on, letting go removes. */
const LIMIT = 120;
/** In px. Safari's Forward starts at the right edge of the window. */
const EDGE = 24;
/** In ms, as the transition of the row. */
const SLIDE = 150;
/** A little more than 1, because a zoom that was undone may leave a rest. */
const ZOOMED = 1.01;

/**
 * Swiping a row to the left with a finger or a pen, which removes it: see "Swipe to remove" in docs/ux/chord.md. For the
 * component of the row, which shows `shift`.
 */
export class SwipeToRemove implements ReactiveController {
  /** One row at a time slides out, whatever list it is in. Until it is gone, the others may still move. */
  static #isOneLeaving = false;

  readonly #host: ReactiveControllerHost & HTMLElement;
  readonly #onRemove: () => void;
  #shift: number | undefined;
  #isSliding = false;
  #isZoomed = false;
  #start = { x: 0, y: 0, pointerId: 0 };
  #hasMoved = false;
  #timer: ReturnType<typeof setTimeout> | undefined;
  /** Has the listeners of the touch that is going on. */
  #touch: AbortController | undefined;

  constructor(host: ReactiveControllerHost & HTMLElement, onRemove: () => void) {
    this.#host = host;
    this.#onRemove = onRemove;
    host.addController(this);
  }

  /** By how many px the row is at the left of its place, or `undefined` while it is at rest. */
  get shift(): number | undefined {
    return this.#shift;
  }

  /** Whether letting go now removes the row. */
  get isFar(): boolean {
    return this.#shift !== undefined && this.#shift >= LIMIT;
  }

  /** The finger has let go: the row takes `SLIDE` ms to get where it is. */
  get isSliding(): boolean {
    return this.#isSliding;
  }

  /** While the page is zoomed in, one finger moves the page. */
  get isZoomed(): boolean {
    return this.#isZoomed;
  }

  hostConnected(): void {
    visualViewport!.addEventListener('resize', this.#onResize);
    this.#onResize();
  }

  /** A row that slides out goes on: its ratio is removed, also when the user has left the tab. */
  hostDisconnected(): void {
    visualViewport!.removeEventListener('resize', this.#onResize);
    this.#cancel();
  }

  /** For what is swiped. */
  readonly onPointerDown = (event: PointerEvent): void => {
    this.#hasMoved = false;
    const isFinger = event.pointerType !== 'mouse' && event.button === 0 && isOnlyFinger(event); // or a pen
    const isAtEdge = event.clientX > window.innerWidth - EDGE;
    if (!isFinger || isAtEdge || this.#isZoomed || SwipeToRemove.#isOneLeaving) {
      return;
    }
    this.#start = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    this.#touch = new AbortController();
    const { signal } = this.#touch;
    window.addEventListener('pointermove', this.#onPointerMove, { signal });
    window.addEventListener('pointerup', this.#onPointerUp, { signal });
    // The page may never hear of the end of a touch: see "iOS doesn't report the end of some touches" in
    // docs/architecture/ui.md
    window.addEventListener('pointercancel', this.#cancel, { signal });
    window.addEventListener('pointerdown', this.#cancel, { signal, capture: true });
    window.addEventListener('blur', this.#cancel, { signal });
    document.addEventListener('visibilitychange', this.#cancel, { signal });
  };

  /** For what is swiped, too: a swipe presses nothing. */
  readonly clicks = {
    capture: true,
    handleEvent: (event: MouseEvent): void => {
      const isByKeyboard = event.detail === 0;
      if (this.#hasMoved && !isByKeyboard) {
        event.stopPropagation();
        event.preventDefault();
      }
    },
  };

  readonly #onPointerMove = (event: PointerEvent): void => {
    if (event.pointerId !== this.#start.pointerId) {
      return;
    }
    const left = this.#start.x - event.clientX;
    if (this.#shift === undefined || this.#isSliding) {
      const down = Math.abs(event.clientY - this.#start.y);
      if (Math.max(Math.abs(left), down) < START) {
        return;
      }
      if (left <= down) {
        this.#cancel(); // a scroll, or to the right
        return;
      }
      this.#hasMoved = true;
    }
    this.#show(Math.max(left, 0), false);
  };

  readonly #onPointerUp = (event: PointerEvent): void => {
    if (event.pointerId !== this.#start.pointerId) {
      return;
    }
    if (!this.isFar || this.#isSliding) {
      this.#cancel();
      return;
    }
    this.#touch!.abort();
    SwipeToRemove.#isOneLeaving = true;
    this.#slideTo(this.#host.offsetWidth, () => {
      SwipeToRemove.#isOneLeaving = false;
      this.#onRemove();
    });
  };

  /** The touch no longer counts. */
  readonly #cancel = (): void => {
    this.#touch?.abort();
    if (this.#shift !== undefined && !this.#isSliding) {
      this.#slideTo(0, () => {});
    }
  };

  /** It is also resized by zooming, and by the on-screen keyboard, which moves the row. */
  readonly #onResize = (): void => {
    const isZoomed = visualViewport!.scale > ZOOMED;
    if (isZoomed !== this.#isZoomed) {
      this.#isZoomed = isZoomed;
      this.#host.requestUpdate();
    }
    this.#cancel();
  };

  #slideTo(shift: number, atEnd: () => void): void {
    const end = (): void => {
      this.#show(undefined, false);
      atEnd();
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      end();
    } else {
      this.#show(shift, true);
      this.#timer = setTimeout(end, SLIDE);
    }
  }

  #show(shift: number | undefined, isSliding: boolean): void {
    clearTimeout(this.#timer);
    this.#shift = shift;
    this.#isSliding = isSliding;
    this.#host.requestUpdate();
  }
}
