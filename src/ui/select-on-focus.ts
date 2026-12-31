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

/**
 * What a box listens to so that its whole text is selected when it gets the focus, and typing replaces it. A part that
 * is selected with the mouse stays selected.
 */
export class SelectOnFocus {
  #hadFocus = false;

  readonly onFocus = (event: Event): void => boxOf(event).select();

  readonly onPointerDown = (event: Event): void => {
    this.#hadFocus = boxOf(event).matches(':focus');
  };

  /** The press that brings the focus also places the cursor, some browsers only after this event. */
  readonly onMouseUp = (event: Event): void => {
    if (this.#hadFocus) {
      return;
    }
    event.preventDefault();
    const box = boxOf(event);
    if (box.selectionStart === box.selectionEnd) {
      box.select();
    }
  };
}

function boxOf(event: Event): HTMLInputElement {
  return event.currentTarget as HTMLInputElement;
}
