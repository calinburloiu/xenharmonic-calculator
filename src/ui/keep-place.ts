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

import { css } from 'lit';

/** For a scrolling tab whose parts under the ratio can get shorter. */
export const keepPlaceStyles = css`
  .scroller {
    position: relative;
  }

  /* Out of the layout. It only makes the scroller long enough */
  .scroller::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: 1px;
    height: var(--kept-height, 0);
    pointer-events: none;
  }
`;

/**
 * Call it in `willUpdate`, so that the page doesn't move when the update makes it shorter: it keeps the height that reaches
 * the bottom of what is visible, and never more than it has. At the top it keeps nothing, and neither for a new layout, as
 * when the on-screen keyboard opens or closes: the height is that of the old one.
 */
export function keepPlace(root: ParentNode, isNewLayout: boolean): void {
  const scroller = root.querySelector<HTMLElement>('.scroller');
  if (scroller === null) {
    return; // before the first update
  }
  const { scrollTop, clientHeight, scrollHeight } = scroller;
  // While iOS bounces at the end, scrollTop is larger than it can be
  const kept = isNewLayout || scrollTop <= 0 ? 0 : Math.min(scrollTop + clientHeight, scrollHeight);
  scroller.style.setProperty('--kept-height', `${kept}px`);
  if (kept > 0) {
    // Lays out the page now. Otherwise iOS first lays it out with the shorter content and without this height, and scrolls
    void scroller.scrollHeight;
  }
}
