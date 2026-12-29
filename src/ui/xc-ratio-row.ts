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

import { css, html, LitElement, nothing } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { formatSignedCents, speakRatio, speakSignedCents } from '../core/format.ts';
import { parseRatioText, type RatioText } from '../core/input.ts';
import { centsOf } from '../core/interval-size.ts';
import { baseStyles, VISUALLY_HIDDEN } from './styles.ts';
import './xc-fraction.ts';
import './xc-ruler.ts';
import './xc-size-button.ts';
import type { XcSizeButton } from './xc-size-button.ts';

/** A ratio on one line of a list: a candidate, with its error on a ruler, and its size, which plays it. */
@customElement('xc-ratio-row')
export class XcRatioRow extends LitElement {
  static override styles = [
    baseStyles,
    css`
      :host {
        display: block;
      }

      /* xc-size-button follows its width, too */
      .container {
        container: row / inline-size;
      }

      /* Where there is no room for all, the size breaks into more lines */
      .line {
        display: grid;
        grid-template-columns: minmax(min-content, 1fr) auto;
        align-items: center;
        min-height: 60px;
        padding-left: 4px;
      }

      .main {
        display: grid;
        grid-template-columns: minmax(44px, auto) minmax(min-content, 1fr);
        align-items: center;
        gap: 10px;
      }

      @container row (width < 360px) {
        .main {
          gap: 8px;
        }
      }

      xc-fraction {
        justify-self: center;
        font-size: min(calc(18 * var(--xc-u)), 6.25cqi);
      }

      .meter {
        display: grid;
        gap: 1px;
        position: relative; /* for .spoken */
        min-width: 60px;
      }

      xc-ruler {
        height: 14px;
        margin: 0 6px;
      }

      .error {
        font-size: min(var(--xc-text-m), 5.5cqi);
        font-weight: 600;
        text-align: center;
        white-space: nowrap;
      }

      .spoken {
        ${VISUALLY_HIDDEN}
      }
    `,
  ];

  @property({ attribute: false }) value!: RatioText;
  /** In cents, as the tolerance, which is the largest one that the ruler shows. */
  @property({ type: Number }) error = 0;
  @property({ type: Number }) tolerance = 0;

  @query('xc-size-button') private readonly _sizeButton!: XcSizeButton | null;

  /** The focus goes to the first control. */
  override focus(options?: FocusOptions): void {
    this._sizeButton?.focus(options);
  }

  /** Until then, there is nothing that can get the focus. */
  protected override async getUpdateComplete(): Promise<boolean> {
    const isComplete = await super.getUpdateComplete();
    await this._sizeButton?.updateComplete;
    return isComplete;
  }

  override render() {
    const ratio = parseRatioText(this.value);
    return html`
      <div class="container">
        <div class="line">
          <div class="main">
            <xc-fraction .value=${this.value}></xc-fraction>
            <div class="meter">
              <xc-ruler .error=${this.error} .tolerance=${this.tolerance}></xc-ruler>
              <span class="error" aria-hidden="true">${formatSignedCents(this.error)}</span>
              <span class="spoken">error ${speakSignedCents(this.error)}</span>
            </div>
          </div>
          ${
            ratio.ok
              ? html`<xc-size-button .cents=${centsOf(ratio.value)} name=${speakRatio(ratio.value)}></xc-size-button>`
              : nothing
          }
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-ratio-row': XcRatioRow;
  }
}
