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

import { focusedElement } from './focused-element.ts';

/**
 * In px. Safari 27.3 loses the touches up to 45 px from the number. If that is fixed on the screen, it is 60 px of a page
 * shown at 75%. A hold that steps only once does less harm than one that doesn't stop, so rather too much than too little.
 */
const REACH = 60;

/** In em, as high as the handles are apart. */
const TEXT_HEIGHT = 1.1;

/** In em, a little more than a digit has. It gets narrower with the width of the font, from 100% to 75%. */
const digitWidth = (fontStretch: string): number => 0.19 + 0.4 * (parseFloat(fontStretch) / 100);

/**
 * Whether the page may never hear of the end of this touch. iOS shows a handle at each end of a selected number, and takes
 * the touches near them for itself: after `pointerdown`, the page gets at most the click of a short one, and nothing at all
 * of a longer one. That goes on until the box loses the focus, also when nothing is selected in it any more. Whether it
 * does so with a pen, too, isn't known, so a pen counts as a finger.
 */
export function mayLoseEnd(event: PointerEvent): boolean {
  const box = focusedElement();
  const hasText = box instanceof HTMLInputElement && box.selectionStart !== null; // not a radio button, for example
  if (event.pointerType === 'mouse' || !hasText) {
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

/** The fingers that are down, by their identifiers. */
let touches: readonly number[] = [];
for (const type of ['touchstart', 'touchend', 'touchcancel'] as const) {
  const onTouch = (event: TouchEvent): void => {
    touches = Array.from(event.touches, ({ identifier }) => identifier);
  };
  window.addEventListener(type, onTouch, { capture: true, passive: true });
}

/**
 * For `pointerdown`: whether no other finger is down. After a touch whose end the page hasn't heard of, `isPrimary` is
 * wrong for the next one: iOS reports the `touchend` of the lost touch only then, right before this `pointerdown`, and
 * never its `pointerup`. That `touchend` already has the new finger, whose identifier on iOS is the `pointerId`.
 */
export function isOnlyFinger(event: PointerEvent): boolean {
  return event.isPrimary || touches.every((identifier) => identifier === event.pointerId);
}
