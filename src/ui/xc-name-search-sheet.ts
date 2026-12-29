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
import { css, html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { formatSize, quote, speakRatio, speakSize } from '../core/format.ts';
import { findMatch, type NamedInterval } from '../core/interval-names.ts';
import { centsOf } from '../core/interval-size.ts';
import type { Ratio } from '../core/ratio.ts';
import type { Settings } from '../core/state/app-state.ts';
import { keyboardContext, servicesContext, settingsContext, type Services } from './contexts.ts';
import { emit } from './emit.ts';
import { baseStyles, VERY_LOW } from './styles.ts';
import './xc-fraction.ts';
import './xc-sheet.ts';
import type { XcSheet } from './xc-sheet.ts';
import './xc-text-field.ts';
import type { XcTextField, XcTextFieldChange } from './xc-text-field.ts';

export type XcNameSearchSheetSelect = CustomEvent<{ readonly ratio: Ratio }>;
export type XcNameSearchSheetChange = CustomEvent<{ readonly value: string }>;

/** Where an interval is found by its name. Shows what `query` finds, and asks for another one while the user types. */
@customElement('xc-name-search-sheet')
export class XcNameSearchSheet extends LitElement {
  static override styles = [
    baseStyles,
    css`
      .search {
        display: grid;
        grid-template: auto auto minmax(0, 1fr) / minmax(0, 1fr);
        gap: 8px;
      }

      p {
        margin: 0;
        color: var(--xc-ink-2);
        overflow-wrap: anywhere;
      }

      /* Reaches into the space around it: that gives room to the focus rings, which it would cut off */
      ul {
        margin: -5px -6px 0;
        padding: 5px 6px calc(var(--xc-safe-bottom) + 16px);
        overflow: auto;
        scroll-padding-block: 5px;
        list-style: none;
      }

      /* Firefox lets the keyboard focus the list, too, and the sheet would cut off a ring outside it */
      ul:focus-visible {
        outline-offset: -3px;
      }

      li + li {
        border-top: 1px solid var(--xc-control);
      }

      li button {
        display: grid;
        grid-template-columns: calc(60 * var(--xc-u)) minmax(0, 1fr) auto;
        align-items: center;
        gap: 12px;
        width: 100%;
        min-height: 60px;
        padding: 6px 0;
        text-align: left;
      }

      xc-fraction {
        justify-self: start;
      }

      .names {
        hyphens: auto;
        overflow-wrap: anywhere;
      }

      mark {
        background: none;
        color: inherit;
        font-weight: 700;
        text-decoration: underline 2px;
        text-underline-offset: 3px;
      }

      /* As narrow as possible: a size in an EDO breaks between its steps and the offset */
      .size {
        width: min-content;
        color: var(--xc-ink-2);
        text-align: right;
      }

      .line {
        display: inline-block;
        white-space: nowrap;
      }

      @container app ${VERY_LOW} {
        .keyboard {
          grid-template: auto minmax(0, 1fr) / minmax(0, 2fr) minmax(0, 3fr);
          gap: 8px 20px;
        }

        .keyboard ul {
          grid-area: 1 / 2 / 3 / 3;
        }
      }
    `,
  ];

  @property() query = '';

  @consume({ context: servicesContext })
  private _services!: Services;

  @consume({ context: settingsContext, subscribe: true })
  @state()
  private _settings!: Settings;

  @consume({ context: keyboardContext, subscribe: true })
  @state()
  private _isKeyboardOpen = false;

  /** The results are only there while the sheet is open: at first, that is every interval that has a name. */
  @state() private _isOpen = false;

  @query('xc-sheet') private readonly _sheet!: XcSheet;
  @query('xc-text-field') private readonly _field!: XcTextField;
  @query('ul') private readonly _list!: HTMLElement | null;

  show(opener: HTMLElement): void {
    this._isOpen = true;
    this._sheet.show(opener);
    this._field.select(); // still inside the tap, or iOS doesn't open the keyboard
  }

  close(): void {
    this._sheet.close();
  }

  readonly #onSheetClose = (): void => {
    this._isOpen = false;
  };

  readonly #onFieldChange = (event: XcTextFieldChange): void => {
    event.stopPropagation(); // the change of this sheet is another one
    emit(this, 'xc-change', { value: event.detail.value });
  };

  /** Firefox doesn't scroll to a row that is partly visible already. */
  readonly #onListFocus = (event: FocusEvent): void => {
    const target = event.target as HTMLElement;
    if (target !== event.currentTarget && target.matches(':focus-visible')) {
      target.scrollIntoView({ block: 'nearest' });
    }
  };

  #select(ratio: Ratio): void {
    emit(this, 'xc-select', { ratio });
    this.close();
  }

  override updated(changed: PropertyValues<this>): void {
    if (changed.has('query') && this._list !== null) {
      this._list.scrollTop = 0;
    }
  }

  #renderResults(intervals: readonly NamedInterval[]): TemplateResult {
    return html`
      <p role="status">${this.#countOf(intervals)}</p>
      ${
        intervals.length === 0
          ? nothing
          : html`<ul role="list" @focusin=${this.#onListFocus}>
              ${intervals.map((interval) => this.#renderInterval(interval))}
            </ul>`
      }
    `;
  }

  #countOf(intervals: readonly NamedInterval[]): string {
    if (intervals.length === 0) {
      return `No interval is named ${quote(this.query)}. Try a shorter word.`;
    }
    return intervals.length === 1 ? '1 interval' : `${intervals.length} intervals`;
  }

  #renderInterval({ ratio, names }: NamedInterval): TemplateResult {
    const { unit } = this._settings;
    const cents = centsOf(ratio);
    const results = names.map((name) => ({ name, match: findMatch(name, this.query) }));
    const sorted = [
      ...results.filter(({ match }) => match !== undefined),
      ...results.filter(({ match }) => match === undefined),
    ];
    const label = [speakRatio(ratio), ...sorted.map(({ name }) => name), speakSize(cents, unit)].join(', ');
    const value = { numerator: `${ratio.numerator}`, denominator: `${ratio.denominator}` };
    const lines = formatSize(cents, unit).split(' ');
    return html`
      <li>
        <button type="button" aria-label=${label} @click=${() => this.#select(ratio)}>
          <xc-fraction .value=${value}></xc-fraction>
          <span class="names"
            >${sorted.map(
              ({ name, match }, i) =>
                html`${i === 0 ? nothing : ', '}${
                  match === undefined
                    ? name
                    : html`${name.slice(0, match.start)}<mark>${name.slice(match.start, match.end)}</mark>${name.slice(
                        match.end,
                      )}`
                }`,
            )}</span
          >
          <span class="size">${lines.map((line) => html`<span class="line">${line}</span> `)}</span>
        </button>
      </li>
    `;
  }

  override render() {
    return html`
      <xc-sheet heading="Find an interval by name" tall @xc-sheet-close=${this.#onSheetClose}>
        <div class=${classMap({ search: true, keyboard: this._isKeyboardOpen })}>
          <xc-text-field
            label="Interval name"
            label-hidden
            placeholder="For example: third"
            .value=${this.query}
            @xc-change=${this.#onFieldChange}
          ></xc-text-field>
          ${this._isOpen ? this.#renderResults(this._services.names?.search(this.query) ?? []) : nothing}
        </div>
      </xc-sheet>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-name-search-sheet': XcNameSearchSheet;
  }
}
