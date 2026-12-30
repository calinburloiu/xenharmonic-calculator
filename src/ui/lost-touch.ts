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

/** In px. Safari 27.3 loses the touches up to 45 px from the number. Its place is only calculated here, so a bit more. */
const REACH = 50;

/** In em, as high as the handles are apart. */
const TEXT_HEIGHT = 1.1;

/** In em, a little more than a digit has. It gets narrower with the width of the font, from 100% to 75%. */
const digitWidth = (fontStretch: string): number => 0.19 + 0.4 * (parseFloat(fontStretch) / 100);

/**
 * Whether the page may never hear of the end of this touch. iOS shows a handle at each end of a selected number, and takes
 * the touches near them for itself: after `pointerdown`, the page gets at most the click of a short one, and nothing at all
 * of a longer one. That goes on until the box loses the focus, also when nothing is selected in it any more.
 */
export function mayLoseEnd(event: PointerEvent): boolean {
  const box = focusedElement();
  if (event.pointerType !== 'touch' || !(box instanceof HTMLInputElement)) {
    return false;
  }
  const { left, top, width, height } = box.getBoundingClientRect();
  const style = getComputedStyle(box);
  const fontSize = parseFloat(style.fontSize);
  const isCentered = style.textAlign === 'center'; // otherwise the text can be anywhere in the box
  const textWidth = isCentered ? Math.min(width, box.value.length * digitWidth(style.fontStretch) * fontSize) : width;
  const middle = top + (height - parseFloat(style.paddingBottom)) / 2;
  return (
    Math.abs(event.clientX - (left + width / 2)) < textWidth / 2 + REACH &&
    Math.abs(event.clientY - middle) < (TEXT_HEIGHT * fontSize) / 2 + REACH
  );
}

/** Also in shadow roots. */
function focusedElement(): Element | null {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) {
    element = element.shadowRoot.activeElement;
  }
  return element;
}
