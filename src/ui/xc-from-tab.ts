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
import { css, html, LitElement, type PropertyValues } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { parseRatioText } from '../core/input.ts';
import type { AppState } from '../core/state/app-state.ts';
import { keyboardContext, servicesContext, type Services } from './contexts.ts';
import { emit } from './emit.ts';
import { ignoreHeldEnter } from './held-enter.ts';
import { keepPlace, keepPlaceStyles } from './keep-place.ts';
import { baseStyles, columnStyles, LOW, tabStyles, VERY_LOW, VISUALLY_HIDDEN, WIDE } from './styles.ts';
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
    columnStyles,
    keepPlaceStyles,
    css`
      p {
        margin: 0;
        color: var(--xc-ink-2);
      }

      .columns {
        grid-template-areas:
          'find'
          'input'
          'results';
        row-gap: 16px;
        position: relative; /* for the search bar while it is visually hidden */
      }

      .input {
        grid-area: input;
      }

      .results {
        grid-area: results;
        margin-top: 4px;
      }

      /* A button that looks like a field */
      .find {
        display: flex;
        grid-area: find;
        align-items: center;
        gap: 8px;
        min-height: var(--xc-touch);
        padding: 8px 12px;
        border: 1px solid var(--xc-line);
        background: var(--xc-surface);
        color: var(--xc-ink-2);
        line-height: 1.15;
        text-align: left;
      }

      .find:disabled {
        opacity: 0.4;
      }

      @container app ${WIDE} {
        .columns {
          grid-template-areas:
            'find results'
            'input results';
          grid-template-rows: auto 1fr;
        }

        .results {
          margin-top: 0;
        }
      }

      /* The bar isn't above the ratio, so that the size stays visible. It stays there while the user types */
      @container app ${LOW} {
        .scroller:not(.keyboard) .columns {
          grid-template-areas:
            'input'
            'find'
            'results';
        }

        @container app ${WIDE} {
          .scroller:not(.keyboard) .columns {
            grid-template-areas:
              'input find'
              'input results';
          }
        }
      }

      /* Hidden only from the eye: the search may close while the keyboard is open, and the focus returns here */
      @container app ${VERY_LOW} {
        .keyboard .find {
          ${VISUALLY_HIDDEN}
          min-height: 0;
          padding: 0;
          border: 0;
        }

        .keyboard .columns {
          grid-template-areas:
            'input'
            'results';
        }

        @container app ${WIDE} {
          .keyboard .columns {
            grid-template-areas: 'input results';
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

  override willUpdate(changed: PropertyValues): void {
    keepPlace(this.renderRoot, changed.has('_isKeyboardOpen'));
  }

  override render() {
    const ratio = parseRatioText(this.value.ratio);
    return html`
      <div class=${classMap({ scroller: true, keyboard: this._isKeyboardOpen })}>
        <div class="columns">
          <button
            type="button"
            class="find"
            aria-haspopup="dialog"
            ?disabled=${this._services.names === undefined}
            @keydown=${ignoreHeldEnter}
            @click=${this.#openSearch}
          >
            <xc-icon name="search"></xc-icon>Find by name, ratio, number or prime factor
          </button>
          <div class="input">
            <xc-ratio .value=${this.value.ratio} .targets=${TARGETS} @xc-change=${this.#onRatioChange}></xc-ratio>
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
