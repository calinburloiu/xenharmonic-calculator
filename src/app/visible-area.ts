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

/** In px. Only the bars of a browser cover less. */
const MIN_KEYBOARD_HEIGHT = 150;

/**
 * In px, for a box. With several tabs open on an iPhone on its side, Safari reports 9 to 41 px, although 52 can be seen
 * above the keyboard for numbers.
 */
const MIN_HEIGHT = 50;

/** In ms. An iPhone needs 0.45 s to close the keyboard, and only then reports the change. */
const MAX_CLOSING_TIME = 1000;

/** The part of the page that the on-screen keyboard doesn't cover. */
export interface VisibleArea {
  /** In px of the page: the same whether it is zoomed or not. */
  readonly height: number;
  readonly isKeyboardOpen: boolean;
}

/** Calls `onChange` now and after each change, until `stop()`. */
export class VisibleAreaWatch {
  readonly #viewport = window.visualViewport!; // null only in a document that isn't shown
  readonly #onChange: (area: VisibleArea) => void;
  #last: VisibleArea | undefined;
  /** While the keyboard closes: what the browser still reports as visible, and the timer that ends the wait. */
  #closing: { readonly visible: number; readonly timer: number } | undefined;

  constructor(onChange: (area: VisibleArea) => void) {
    this.#onChange = onChange;
    this.#check();
    this.#viewport.addEventListener('resize', this.#check);
    this.#viewport.addEventListener('scroll', this.#check);
    window.addEventListener('resize', this.#check);
  }

  stop(): void {
    this.#viewport.removeEventListener('resize', this.#check);
    this.#viewport.removeEventListener('scroll', this.#check);
    window.removeEventListener('resize', this.#check);
    this.#endClosing();
  }

  /**
   * For when a box has lost the focus and none gets it: all of the page counts as visible at once, before the browser
   * reports it. If the browser doesn't report any change, its old answer counts again after a while.
   */
  keyboardCloses(): void {
    this.#endClosing();
    const timer = window.setTimeout(() => {
      this.#endClosing();
      this.#check();
    }, MAX_CLOSING_TIME);
    this.#closing = { visible: this.#reported(), timer };
    this.#check();
  }

  /** For when a box gets the focus. If the keyboard was closing, it stays, and the browser doesn't report any change. */
  keyboardStays(): void {
    if (this.#closing !== undefined) {
      this.#endClosing();
      this.#check();
    }
  }

  #endClosing(): void {
    clearTimeout(this.#closing?.timer);
    this.#closing = undefined;
  }

  #reported(): number {
    return Math.round(this.#viewport.height * this.#viewport.scale);
  }

  readonly #check = (): void => {
    let visible = this.#reported();
    if (visible === this.#closing?.visible) {
      visible = document.documentElement.clientHeight;
    } else {
      this.#endClosing();
    }
    // The keyboard covers the page without changing its layout height. A lower window changes both
    const isKeyboardOpen = document.documentElement.clientHeight - visible > MIN_KEYBOARD_HEIGHT;
    const height = Math.max(visible, MIN_HEIGHT);
    if (height !== this.#last?.height || isKeyboardOpen !== this.#last.isKeyboardOpen) {
      this.#last = { height, isKeyboardOpen };
      this.#onChange(this.#last);
    }
    // The app is as high as the visible area, so there is nothing to scroll to. When zoomed, scrollY moves with the view
    if (this.#viewport.scale === 1 && window.scrollY !== 0) {
      window.scrollTo(0, 0);
    }
  };
}
