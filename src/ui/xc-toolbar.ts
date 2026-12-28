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

import { css, html, LitElement } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { baseStyles, LOW, WIDE } from './styles.ts';

/** The bar at the top. Its slot is for the tabs, which take the place of the heading where the app is wide. */
@customElement('xc-toolbar')
export class XcToolbar extends LitElement {
  static override styles = [
    baseStyles,
    css`
      header {
        display: flex;
        align-items: center;
        gap: 4px;
        min-height: calc(var(--xc-safe-top) + 52px);
        padding: calc(var(--xc-safe-top) + 4px) max(8px, var(--xc-safe-right)) 4px max(16px, var(--xc-safe-left));
      }

      h1 {
        min-width: 0;
        margin: 0;
        overflow: hidden;
        font-size: min(var(--xc-text-xl), 6.1cqi);
        font-weight: 650;
        letter-spacing: -0.01em;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      strong {
        display: none;
      }

      @container app ${WIDE} {
        header {
          gap: 8px;
          min-height: calc(var(--xc-safe-top) + 64px);
          padding-inline: max(24px, var(--xc-safe-left)) max(24px, var(--xc-safe-right));
        }

        h1 {
          position: absolute;
          width: 1px;
          height: 1px;
          clip-path: inset(50%);
        }
      }

      @container app (width >= 960px) {
        strong {
          display: block;
          margin-right: 16px;
          font-size: var(--xc-text-l);
          font-weight: 700;
          white-space: nowrap;
        }
      }

      @container app ${LOW} {
        header {
          min-height: calc(var(--xc-safe-top) + 48px);
          padding-block: calc(var(--xc-safe-top) + 2px) 2px;
        }
      }
    `,
  ];

  @property() heading = '';

  @query('h1') private readonly _heading!: HTMLElement;

  /** Waits for a new `heading` first, so that a screen reader doesn't read the old one. */
  async focusHeading(): Promise<void> {
    await this.updateComplete;
    this._heading.focus();
  }

  override render() {
    return html`
      <header>
        <strong>Xenharmonic Calculator</strong>
        <slot></slot>
        <h1 tabindex="-1">${this.heading}</h1>
      </header>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-toolbar': XcToolbar;
  }
}
