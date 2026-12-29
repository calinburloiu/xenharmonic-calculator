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

import { consume } from '@lit/context';
import { css, html, LitElement } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { parseRatioText } from '../core/input.ts';
import type { AppState } from '../core/state/app-state.ts';
import { keyboardContext } from './contexts.ts';
import { emit } from './emit.ts';
import { baseStyles, tabStyles, VERY_LOW, WIDE } from './styles.ts';
import './xc-factorization.ts';
import './xc-ratio.ts';
import type { XcRatioChange } from './xc-ratio.ts';

export type XcFromTabChange = CustomEvent<{ readonly value: AppState['from'] }>;

@customElement('xc-from-tab')
export class XcFromTab extends LitElement {
  static override styles = [
    baseStyles,
    tabStyles,
    css`
      .columns {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 20px;
      }

      p {
        margin: 0;
        color: var(--xc-ink-2);
      }

      @container app ${WIDE} {
        .columns {
          grid-template-columns: minmax(264px, 420fr) minmax(0, 572fr);
          column-gap: clamp(24px, 4.6cqi, 48px);
          max-width: 1040px;
          margin-inline: auto;
        }

        /* Each column is as high as the visible area and scrolls by itself, so the line with the size stays */
        @container app ${VERY_LOW} {
          .keyboard {
            overflow: hidden;
            padding-block: 0;
          }

          .keyboard .columns {
            grid-template-rows: minmax(0, 1fr);
            height: 100%;
          }

          .keyboard .input {
            display: flex;
            flex-direction: column;
            min-height: 0;
          }

          .keyboard .results {
            overflow: auto;
          }
        }
      }
    `,
  ];

  @property({ attribute: false }) value!: AppState['from'];

  @consume({ context: keyboardContext, subscribe: true })
  @state()
  private _isKeyboardOpen = false;

  readonly #onRatioChange = (event: XcRatioChange): void => {
    event.stopPropagation(); // the change of this tab is another one
    emit(this, 'xc-change', { value: { ...this.value, ratio: event.detail.value } });
  };

  override render() {
    const ratio = parseRatioText(this.value.ratio);
    return html`
      <div class=${classMap({ scroller: true, keyboard: this._isKeyboardOpen })}>
        <div class="columns">
          <div class="input">
            <xc-ratio .value=${this.value.ratio} @xc-change=${this.#onRatioChange}></xc-ratio>
          </div>
          <div class="results">
            ${
              ratio.ok
                ? html`<xc-factorization .ratio=${ratio.value}></xc-factorization>`
                : html`<p>Prime factors appear when the ratio is valid.</p>`
            }
          </div>
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-from-tab': XcFromTab;
  }
}
