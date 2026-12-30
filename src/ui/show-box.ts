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

import { emit } from './emit.ts';

let last: HTMLInputElement | undefined;

/**
 * Scrolls a box into view, with its label and its error as far as there is room. Boxes call it on focus. Fires
 * `xc-box-focus`, because `focusin` doesn't leave a shadow root if the focus moves within it.
 */
export function showBox(box: HTMLInputElement): void {
  last = box;
  scrollTo(box);
  emit(box, 'xc-box-focus');
}

/** For a box that has got an error. If another one has the focus, that one is shown: the error may have moved it. */
export function showNewError(box: HTMLInputElement): void {
  scrollTo(isBoxFocused() ? last! : box);
}

/**
 * For the box that had the focus last, when the on-screen keyboard has changed what is visible: the browser scrolls
 * before that, and when the keyboard closes, the box has already lost the focus. If the box is in an open row of a list,
 * the whole row is shown, or as much as there is room for. Does nothing if the box is gone.
 */
export function showLastBox(): void {
  if (last?.isConnected) {
    rowAround(last)?.scrollIntoView({ block: 'nearest' });
    scrollTo(last);
  }
}

/** For the box that has the focus, when something else has changed what is visible. */
export function showFocusedBox(): void {
  if (isBoxFocused()) {
    showLastBox();
  }
}

/** Whether the focus is in a box, so that the on-screen keyboard is open or opens. */
export function isBoxFocused(): boolean {
  return last !== undefined && rootOf(last).activeElement === last;
}

/** What is scrolled to later wins if there isn't room for all: the box over its error, and the error over the label. */
function scrollTo(box: HTMLInputElement): void {
  box.labels?.[0]?.scrollIntoView({ block: 'nearest' });
  const errorId = box.getAttribute('aria-describedby');
  if (errorId !== null) {
    rootOf(box).getElementById(errorId)?.scrollIntoView({ block: 'nearest' });
  }
  box.scrollIntoView({ block: 'nearest' });
}

/** The row of a list that the box is in, also through shadow roots. */
function rowAround(box: HTMLInputElement): Element | null {
  let element: Element | undefined = box;
  while (element !== undefined) {
    const row = element.closest('xc-ratio-row');
    if (row !== null) {
      return row;
    }
    const root = rootOf(element);
    element = root instanceof ShadowRoot ? root.host : undefined;
  }
  return null;
}

/** Of a connected element. */
function rootOf(element: Element): Document | ShadowRoot {
  return element.getRootNode() as Document | ShadowRoot;
}
