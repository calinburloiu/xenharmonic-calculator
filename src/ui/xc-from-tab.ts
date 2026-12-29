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
import { customElement, property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { parseRatioText } from '../core/input.ts';
import type { AppState } from '../core/state/app-state.ts';
import { keyboardContext, servicesContext, type Services } from './contexts.ts';
import { emit } from './emit.ts';
import { ignoreHeldEnter } from './held-enter.ts';
import { baseStyles, tabStyles, VERY_LOW, VISUALLY_HIDDEN, WIDE } from './styles.ts';
import { targetsFrom } from './tabs.ts';
import './xc-factorization.ts';
import './xc-icon.ts';
import './xc-interval-names.ts';
import './xc-name-search-sheet.ts';
import type { XcNameSearchSheet, XcNameSearchSheetChange, XcNameSearchSheetSelect } from './xc-name-search-sheet.ts';
import './xc-ratio.ts';
import type { XcRatioChange } from './xc-ratio.ts';

export type XcFromTabChange = CustomEvent<{ readonly value: AppState['from'] }>;

const TARGETS = targetsFrom('from');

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

      .input,
      .results {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        align-content: start;
        gap: 16px;
      }

      p {
        margin: 0;
        color: var(--xc-ink-2);
      }

      .find {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: var(--xc-touch);
        padding: 4px 14px;
        background: var(--xc-control);
        font-weight: 600;
        line-height: 1.15;
      }

      .find:disabled {
        opacity: 0.4;
      }

      /* Hidden only from the eye: the search may close while the keyboard is open, and the focus returns here */
      @container app ${VERY_LOW} {
        .keyboard .input {
          position: relative;
        }

        .keyboard .find {
          ${VISUALLY_HIDDEN}
          min-height: 0;
          padding: 0;
        }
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
            gap: 0;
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

  @consume({ context: servicesContext })
  private _services!: Services;

  @query('xc-name-search-sheet') private readonly _search!: XcNameSearchSheet;

  readonly #onRatioChange = (event: XcRatioChange): void => {
    event.stopPropagation(); // the change of this tab is another one
    emit(this, 'xc-change', { value: { ...this.value, ratio: event.detail.value } });
  };

  readonly #openSearch = (event: Event): void => this._search.show(event.currentTarget as HTMLElement);

  readonly #onSearchChange = (event: XcNameSearchSheetChange): void => {
    event.stopPropagation();
    emit(this, 'xc-change', { value: { ...this.value, nameSearch: event.detail.value } });
  };

  readonly #onSelect = (event: XcNameSearchSheetSelect): void => {
    const { numerator, denominator } = event.detail.ratio;
    const ratio = { numerator: `${numerator}`, denominator: `${denominator}` };
    emit(this, 'xc-change', { value: { ...this.value, ratio } });
  };

  override render() {
    const ratio = parseRatioText(this.value.ratio);
    return html`
      <div class=${classMap({ scroller: true, keyboard: this._isKeyboardOpen })}>
        <div class="columns">
          <div class="input">
            <xc-ratio .value=${this.value.ratio} .targets=${TARGETS} @xc-change=${this.#onRatioChange}></xc-ratio>
            <button
              type="button"
              class="find"
              aria-haspopup="dialog"
              ?disabled=${this._services.names === undefined}
              @keydown=${ignoreHeldEnter}
              @click=${this.#openSearch}
            >
              <xc-icon name="search"></xc-icon>Find an interval by name
            </button>
          </div>
          <div class="results">
            ${
              ratio.ok
                ? html`
                    <xc-factorization .ratio=${ratio.value}></xc-factorization>
                    <xc-interval-names .ratio=${ratio.value}></xc-interval-names>
                  `
                : html`<p>Prime factors and names appear when the ratio is valid.</p>`
            }
          </div>
        </div>
      </div>
      <xc-name-search-sheet
        .query=${this.value.nameSearch}
        @xc-change=${this.#onSearchChange}
        @xc-select=${this.#onSelect}
      ></xc-name-search-sheet>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-from-tab': XcFromTab;
  }
}
