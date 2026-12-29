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

/** Declarations for a control that shows that it has the focus. */
export const FOCUS_RING = css`
  outline: 3px solid var(--xc-accent);
  outline-offset: 2px;
  scroll-margin: 6px; /* the ring, and up to 1 px that browsers round away */
`;

/** What every component starts with. */
export const baseStyles = css`
  *,
  ::before,
  ::after {
    box-sizing: border-box;
  }

  :focus-visible {
    ${FOCUS_RING}
  }

  button,
  input {
    color: inherit;
    font: inherit;
    letter-spacing: inherit;
  }

  button {
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: var(--xc-r-control);
    background: none;
    touch-action: manipulation;
  }
`;

/** A list of buttons in a sheet, one in each line. */
export const listStyles = css`
  ul {
    margin: 0;
    padding: 0;
    border-radius: var(--xc-r-body);
    background: var(--xc-surface);
    list-style: none;
  }

  li + li {
    border-top: 1px solid var(--xc-control);
  }

  li button {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 48px;
    padding: 4px 14px;
    font-weight: 600;
    text-align: left;
  }
`;

/** Links in the content. One that stands alone has the class `external`, and its icon after the text. */
export const linkStyles = css`
  a {
    color: var(--xc-accent);
    text-underline-offset: 3px;
  }

  .external {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: var(--xc-touch);
  }
`;

/** Sizes of the app, for `@container app`: see "Layout" in docs/ux/README.md. */
export const WIDE = css`((width >= 840px) or ((width >= 640px) and (height < 440px)))`;
export const LOW = css`(height < 440px)`;
/** Only while the on-screen keyboard is open: a phone on its side. */
export const VERY_LOW = css`(height < 300px)`;
/** As the last one, but with no room for a label, a box and its error. */
export const LOWEST = css`(height < 100px)`;
/** As the last one, but with no room for a box and the line under it. */
export const ONLY_BOX = css`(height < 88px)`;

/** Declarations for what only screen readers get. */
export const VISUALLY_HIDDEN = css`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
`;

/** What is wrong with a number, on the line where its size would be. The container `ratio` is around both. */
export const errorStyles = css`
  .error {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    color: var(--xc-error);
    font-weight: 600;
    line-height: 1.2;
  }

  @container ratio (width < 260px) {
    .error {
      font-size: var(--xc-text-s);
    }
  }

  @container ratio (width < 136px) {
    .error xc-icon {
      display: none;
    }
  }
`;

/** A tab fills its place and scrolls by itself. */
export const tabStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }

  .scroller {
    flex: 1;
    min-height: 0;
    margin-top: -1px; /* room for a focus ring at the top */
    overflow: auto;
    padding: 5px max(16px, var(--xc-safe-right)) 16px max(16px, var(--xc-safe-left));
  }

  /* Only Firefox lets the keyboard focus it. The app would cut off a ring outside it */
  .scroller:focus-visible {
    outline-offset: -3px;
  }

  @container app ${WIDE} {
    .scroller {
      margin-top: 0;
      padding: 24px max(24px, var(--xc-safe-right)) 24px max(24px, var(--xc-safe-left));
    }
  }

  @container app ${LOW} {
    .scroller {
      margin-top: 0;
      padding-block: 8px;
    }
  }
`;
