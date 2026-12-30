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

/** In px. Safari 27.3 loses touches up to about 46 px from the number, and its place is only estimated here. */
const REACH = 56;

/** In em. No digit is wider. */
const DIGIT_WIDTH = 0.6;

/**
 * Whether the page may never hear of the end of this touch. iOS shows a handle at each end of a selected number, and takes
 * the touches near them for itself: after `pointerdown`, the page gets only the click of a short one, and nothing at all of
 * a longer one. That goes on until the box loses the focus, also when nothing is selected in it any more.
 */
export function mayLoseEnd(event: PointerEvent): boolean {
  const box = focusedElement();
  if (event.pointerType !== 'touch' || !(box instanceof HTMLInputElement)) {
    return false;
  }
  const { left, right, top, bottom, width } = box.getBoundingClientRect();
  const { fontSize, textAlign } = getComputedStyle(box);
  const textWidth = box.value.length * DIGIT_WIDTH * parseFloat(fontSize);
  const beside = textAlign === 'center' ? Math.max(0, (width - textWidth) / 2) : 0;
  const { clientX: x, clientY: y } = event;
  return x > left + beside - REACH && x < right - beside + REACH && y > top - REACH && y < bottom + REACH;
}

/** Also in shadow roots. */
function focusedElement(): Element | null {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) {
    element = element.shadowRoot.activeElement;
  }
  return element;
}
