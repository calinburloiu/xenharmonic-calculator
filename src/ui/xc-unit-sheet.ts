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

import { css, html, LitElement, nothing, type TemplateResult } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { formatSize, speakSize, unitName } from '../core/format.ts';
import { parseIntegerInRange } from '../core/input.ts';
import { centsOf } from '../core/interval-size.ts';
import { MAX_EDO } from '../core/limits.ts';
import { ratio } from '../core/ratio.ts';
import { useEdo, type Settings, type SizeUnit } from '../core/state/app-state.ts';
import { emit } from './emit.ts';
import { baseStyles } from './styles.ts';
import './xc-icon.ts';
import './xc-sheet.ts';
import type { XcSheet } from './xc-sheet.ts';
import './xc-text-field.ts';
import type { XcTextFieldChange } from './xc-text-field.ts';

export type XcUnitSheetChange = CustomEvent<{ readonly value: Settings }>;

const EXAMPLE_CENTS = centsOf(ratio(3n, 2n));

/** Where the interval size unit is chosen. */
@customElement('xc-unit-sheet')
export class XcUnitSheet extends LitElement {
  static override styles = [
    baseStyles,
    css`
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

      .name {
        white-space: nowrap;
      }

      .example {
        margin-left: auto;
        color: var(--xc-ink-2);
        font-weight: 400;
        text-align: right;
      }

      .check {
        flex: none;
        width: 20px;
      }

      xc-text-field button {
        min-height: var(--xc-touch);
        padding: 4px 14px;
        background: var(--xc-accent);
        color: var(--xc-on-accent);
        font-weight: 600;
        line-height: 1.15;
      }
    `,
  ];

  @property({ attribute: false }) settings!: Settings;

  @state() private _edoText = '';
  @state() private _isRefused = false;

  @query('xc-sheet') private readonly _sheet!: XcSheet;

  show(opener: HTMLElement): void {
    this.#setEdoText('');
    this._sheet.show(opener);
  }

  close(): void {
    this._sheet.close();
  }

  #setEdoText(text: string): void {
    this._edoText = text;
    this._isRefused = false;
  }

  #choose(unit: SizeUnit): void {
    const value = unit.kind === 'cents' ? { ...this.settings, unit } : useEdo(this.settings, unit.edo);
    emit(this, 'xc-change', { value });
    this.close();
  }

  readonly #useOther = (): void => {
    const edo = this.#otherEdo();
    if (edo.ok) {
      this.#choose({ kind: 'edo', edo: edo.value });
    } else {
      this._isRefused = true;
    }
  };

  #otherEdo() {
    return parseIntegerInRange(this._edoText, 1, MAX_EDO);
  }

  readonly #onEdoChange = (event: XcTextFieldChange): void => {
    event.stopPropagation(); // the change of this sheet is another one
    this.#setEdoText(event.detail.value);
  };

  /** Enter on the button is a click already. */
  readonly #onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault(); // or it presses the button that gets the focus back, which opens the sheet again
      this.#useOther();
    }
  };

  #renderUnit(unit: SizeUnit): TemplateResult {
    const name = unitName(unit);
    const isChosen = name === unitName(this.settings.unit);
    return html`
      <li>
        <button
          type="button"
          aria-label="${name}, 3/2 is ${speakSize(EXAMPLE_CENTS, unit)}"
          aria-pressed=${isChosen}
          @click=${() => this.#choose(unit)}
        >
          <span class="name">${name}</span>
          <span class="example">3/2 is ${formatSize(EXAMPLE_CENTS, unit)}</span>
          <span class="check">${isChosen ? html`<xc-icon name="check"></xc-icon>` : nothing}</span>
        </button>
      </li>
    `;
  }

  override render() {
    const edos = [...this.settings.recentEdos].sort((a, b) => a - b);
    const units: SizeUnit[] = [{ kind: 'cents' }, ...edos.map((edo) => ({ kind: 'edo', edo }) as const)];
    const other = this.#otherEdo();
    return html`
      <xc-sheet heading="Show interval sizes in">
        <ul role="list" aria-label="Unit">
          ${units.map((unit) => this.#renderUnit(unit))}
        </ul>
        <xc-text-field
          label="Another EDO"
          mode="numeric"
          placeholder="1 to ${MAX_EDO}"
          .value=${this._edoText}
          .error=${this._isRefused ? `Enter a whole number from 1 to ${MAX_EDO}.` : undefined}
          @xc-change=${this.#onEdoChange}
          @keydown=${this.#onKeyDown}
        >
          <button type="button" @click=${this.#useOther}>
            Use ${other.ok ? unitName({ kind: 'edo', edo: other.value }) : 'EDO'}
          </button>
        </xc-text-field>
      </xc-sheet>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-unit-sheet': XcUnitSheet;
  }
}
