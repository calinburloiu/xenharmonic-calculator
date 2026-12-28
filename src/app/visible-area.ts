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

/** In px. Only the bars of a browser cover less. */
const MIN_KEYBOARD_HEIGHT = 150;

/**
 * In px, for a box with its focus ring. With several tabs open on an iPhone on its side, Safari reports 9 px, although
 * about 50 can be seen.
 */
const MIN_HEIGHT = 56;

/** The part of the page that the on-screen keyboard doesn't cover. */
export interface VisibleArea {
  /** In px of the page: the same whether it is zoomed or not. */
  readonly height: number;
  readonly isKeyboardOpen: boolean;
}

/** Calls `onChange` now and after each change. Returns the function that stops this. */
export function watchVisibleArea(onChange: (area: VisibleArea) => void): () => void {
  const viewport = window.visualViewport!; // null only in a document that isn't shown
  let last: VisibleArea | undefined;

  const check = (): void => {
    const visible = Math.round(viewport.height * viewport.scale);
    // The keyboard covers the page without changing its layout height. A lower window changes both
    const isKeyboardOpen = document.documentElement.clientHeight - visible > MIN_KEYBOARD_HEIGHT;
    const height = Math.max(visible, MIN_HEIGHT);
    if (height !== last?.height || isKeyboardOpen !== last.isKeyboardOpen) {
      last = { height, isKeyboardOpen };
      onChange(last);
    }
    // The app is as high as the visible area, so there is nothing to scroll to. When zoomed, scrollY moves with the view
    if (viewport.scale === 1 && window.scrollY !== 0) {
      window.scrollTo(0, 0);
    }
  };

  check();
  viewport.addEventListener('resize', check);
  viewport.addEventListener('scroll', check);
  window.addEventListener('resize', check);
  return () => {
    viewport.removeEventListener('resize', check);
    viewport.removeEventListener('scroll', check);
    window.removeEventListener('resize', check);
  };
}
