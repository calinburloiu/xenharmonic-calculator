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

let last: Element | undefined;

/** Scrolls a box into view, together with its error where there is room for both. Boxes call it on focus. */
export function showBox(box: Element): void {
  last = box;
  const error = (box.getRootNode() as Document | ShadowRoot).getElementById(box.getAttribute('aria-describedby') ?? '');
  error?.scrollIntoView({ block: 'nearest' });
  box.scrollIntoView({ block: 'nearest' }); // last, so that it wins
}

/**
 * For the box that had the focus last, when the on-screen keyboard has changed what is visible: the browser scrolls
 * before that, and when the keyboard closes, the box has already lost the focus. Does nothing if the box is gone.
 */
export function showLastBox(): void {
  if (last?.isConnected) {
    showBox(last);
  }
}
