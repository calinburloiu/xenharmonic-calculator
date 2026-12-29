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

const EVENTS = ['keydown', 'keyup'] as const;

/**
 * Scrolls to the control that the Tab key has moved the focus to, with its focus ring. Firefox doesn't do it if a part of
 * the control is visible already. Returns the function that stops this.
 *
 * It listens to the key, because `focusin` doesn't leave a shadow root when the focus moves within it. The focus may
 * move only after `keydown`, and while the key is held, there is no `keyup`. With Ctrl or Cmd, Tab switches to another
 * browser tab or app and leaves the focus where it is. Alt+Tab does move it: in Safari, to links and buttons, too.
 */
export function showFocusOnTab(): () => void {
  const onKey = ({ key, ctrlKey, metaKey }: KeyboardEvent): void => {
    if (key === 'Tab' && !ctrlKey && !metaKey) {
      requestAnimationFrame(showFocus);
    }
  };
  EVENTS.forEach((type) => window.addEventListener(type, onKey, { capture: true }));
  return () => EVENTS.forEach((type) => window.removeEventListener(type, onKey, { capture: true }));
}

function showFocus(): void {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) {
    element = element.shadowRoot.activeElement;
  }
  if (element?.matches(':focus-visible')) {
    element.scrollIntoView({ block: 'nearest' });
  }
}
