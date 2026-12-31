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

import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { DEFAULT_SEARCH, SEARCH_PRIMES, type SearchSettings } from '../core/approximation.ts';
import { parseDecimalInRange, parseIntegerInRange } from '../core/input.ts';
import { SEARCH_MAXIMUM_RANGE, TOLERANCE_RANGE } from '../core/limits.ts';
import { emit } from './emit.ts';
import { keepFocusInBox } from './keep-focus.ts';
import { baseStyles, toggleStyles } from './styles.ts';
import './xc-segmented.ts';
import type { SegmentedOption, XcSegmentedChange } from './xc-segmented.ts';
import './xc-text-field.ts';
import type { XcTextFieldChange } from './xc-text-field.ts';

export type XcSearchSettingsChange = CustomEvent<{ readonly value: SearchSettings }>;

/** The settings that are typed. */
type NumberSetting = 'tolerance' | 'maximum';

const NUMBER_SETTINGS: readonly NumberSetting[] = ['tolerance', 'maximum'];

const SORTS: readonly (SegmentedOption & { readonly value: SearchSettings['sort'] })[] = [
  { value: 'simplest', label: 'Simplest first', content: 'Simplest first' },
  { value: 'closest', label: 'Closest first', content: 'Closest first' },
];

/** What To Ratio searches with. Its value is always valid: a text that isn't stays here, with its error. */
@customElement('xc-search-settings')
export class XcSearchSettings extends LitElement {
  static override styles = [
    baseStyles,
    toggleStyles,
    css`
      :host {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        justify-items: start;
        gap: 16px;
        padding: 12px;
        border-radius: var(--xc-r-body);
        background: var(--xc-surface);
      }

      :host([hidden]) {
        display: none;
      }

      .numbers,
      .setting {
        width: 100%;
      }

      /* The fields share its rows, so the boxes are side by side also when only one label breaks */
      .numbers {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px 12px;
      }

      xc-text-field {
        grid-row: span 2;
        grid-template-rows: subgrid;
      }

      .wrong xc-text-field {
        grid-row: span 3;
      }

      .setting {
        display: grid;
        gap: 8px;
      }

      .label {
        font-weight: 600;
      }

      .allowed {
        container: primes / inline-size;
      }

      /* Even rows of the 12 primes: the queries are the widths of 6, 4 and 3 toggles with their gaps */
      .primes {
        display: grid;
        grid-template-columns: repeat(6, var(--xc-touch));
        gap: 6px;
      }

      @container primes (width < 294px) {
        .primes {
          grid-template-columns: repeat(4, var(--xc-touch));
        }
      }

      @container primes (width < 194px) {
        .primes {
          grid-template-columns: repeat(3, var(--xc-touch));
        }
      }

      @container primes (width < 144px) {
        .primes {
          grid-template-columns: repeat(2, var(--xc-touch));
        }
      }

      .primes button {
        width: var(--xc-touch);
        height: var(--xc-touch);
      }

      .restore {
        min-height: var(--xc-touch);
        padding: 4px 14px;
        background: var(--xc-control);
        font-weight: 600;
        line-height: 1.15;
      }
    `,
  ];

  @property({ attribute: false }) value!: SearchSettings;

  /** As typed, valid or not. */
  @state() private _texts = textsOf(DEFAULT_SEARCH);

  #change(changed: Partial<SearchSettings>): void {
    emit(this, 'xc-change', { value: { ...this.value, ...changed } });
  }

  #onNumberChange(setting: NumberSetting, event: XcTextFieldChange): void {
    event.stopPropagation(); // the change of this panel is another one
    const text = event.detail.value;
    this._texts = { ...this._texts, [setting]: text };
    const parsed = parse(setting, text);
    if (parsed.ok && parsed.value !== this.value[setting]) {
      this.#change({ [setting]: parsed.value });
    }
  }

  readonly #onSortChange = (event: XcSegmentedChange): void => {
    event.stopPropagation();
    this.#change({ sort: event.detail.value as SearchSettings['sort'] });
  };

  #toggle(prime: number): void {
    const { primes } = this.value;
    if (!this.#isLast(prime)) {
      const isAllowed = (each: number) => primes.includes(each) !== (each === prime);
      this.#change({ primes: SEARCH_PRIMES.filter(isAllowed) });
    }
  }

  #isLast(prime: number): boolean {
    const { primes } = this.value;
    return primes.length === 1 && primes[0] === prime;
  }

  /** The button says that it was pressed even if no setting changes: it also moves when only an error goes away. */
  readonly #restore = (event: Event): void => {
    emit(event.currentTarget!, 'xc-restore');
    this._texts = textsOf(DEFAULT_SEARCH);
    if (!isDefault(this.value)) {
      this.#change(DEFAULT_SEARCH);
    }
  };

  /** Keeps the focus in the box: when the on-screen keyboard closes, the app scrolls to it, away from what is tapped. */
  readonly #keepFocus = (event: Event): void => event.preventDefault();

  /** A number that has changed from outside replaces the text, unless that means the same. */
  override willUpdate(changed: PropertyValues<this>): void {
    if (!changed.has('value')) {
      return;
    }
    const before = changed.get('value');
    for (const setting of NUMBER_SETTINGS) {
      const number = this.value[setting];
      const parsed = parse(setting, this._texts[setting]);
      if (number !== before?.[setting] && !(parsed.ok && parsed.value === number)) {
        this._texts = { ...this._texts, [setting]: String(number) };
      }
    }
  }

  #errorOf(setting: NumberSetting): string | undefined {
    if (parse(setting, this._texts[setting]).ok) {
      return undefined;
    }
    return setting === 'tolerance'
      ? `Enter ${TOLERANCE_RANGE.min} to ${TOLERANCE_RANGE.max} cents.`
      : `Enter ${SEARCH_MAXIMUM_RANGE.min} to ${SEARCH_MAXIMUM_RANGE.max}.`;
  }

  override render() {
    const { primes, sort } = this.value;
    const tolerance = this.#errorOf('tolerance');
    const maximum = this.#errorOf('maximum');
    const isWrong = (tolerance ?? maximum) !== undefined;
    return html`
      <div class=${classMap({ numbers: true, wrong: isWrong })} ?data-unsaved=${isWrong}>
        <xc-text-field
          label="Tolerance ±¢"
          mode="decimal"
          .value=${this._texts.tolerance}
          .error=${tolerance}
          @xc-change=${(event: XcTextFieldChange) => this.#onNumberChange('tolerance', event)}
        ></xc-text-field>
        <xc-text-field
          label="Maximum number"
          mode="numeric"
          .value=${this._texts.maximum}
          .error=${maximum}
          @xc-change=${(event: XcTextFieldChange) => this.#onNumberChange('maximum', event)}
        ></xc-text-field>
      </div>
      <div class="setting allowed">
        <span id="primes" class="label">Primes allowed as factors</span>
        <div class="primes" role="group" aria-labelledby="primes">
          ${SEARCH_PRIMES.map(
            (prime) => html`
              <button
                type="button"
                class="toggle"
                aria-pressed=${primes.includes(prime)}
                aria-disabled=${this.#isLast(prime) ? 'true' : nothing}
                @mousedown=${this.#keepFocus}
                @click=${() => this.#toggle(prime)}
              >
                ${prime}
              </button>
            `,
          )}
        </div>
      </div>
      <div class="setting">
        <span class="label" aria-hidden="true">Sort</span>
        <xc-segmented
          horizontal
          label="Sort"
          .options=${SORTS}
          .value=${sort}
          @mousedown=${keepFocusInBox}
          @xc-change=${this.#onSortChange}
        ></xc-segmented>
      </div>
      <button type="button" class="restore" @mousedown=${this.#keepFocus} @click=${this.#restore}>
        Restore defaults
      </button>
    `;
  }
}

function textsOf({ tolerance, maximum }: SearchSettings): Readonly<Record<NumberSetting, string>> {
  return { tolerance: String(tolerance), maximum: String(maximum) };
}

function isDefault({ tolerance, primes, maximum, sort }: SearchSettings): boolean {
  return (
    tolerance === DEFAULT_SEARCH.tolerance &&
    maximum === DEFAULT_SEARCH.maximum &&
    sort === DEFAULT_SEARCH.sort &&
    String(primes) === String(DEFAULT_SEARCH.primes)
  );
}

function parse(setting: NumberSetting, text: string) {
  return setting === 'tolerance'
    ? parseDecimalInRange(text, TOLERANCE_RANGE.min, TOLERANCE_RANGE.max)
    : parseIntegerInRange(text, SEARCH_MAXIMUM_RANGE.min, SEARCH_MAXIMUM_RANGE.max);
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-search-settings': XcSearchSettings;
  }
}
