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
import { factorize } from '../core/factorization.ts';
import { formatShortInteger, formatShortRatio, formatSize, speakRatio, speakSize } from '../core/format.ts';
import {
  matchFinder,
  numberWithPrime,
  type MatchFinder,
  type NamedInterval,
  type SearchGroup,
  type SearchResult,
} from '../core/interval-names.ts';
import { centsOf } from '../core/interval-size.ts';
import { hasSameNumbers, type Ratio } from '../core/ratio.ts';
import { formatSearchStatus, speakSearchStatus } from '../core/search-status.ts';
import type { Settings } from '../core/state/app-state.ts';
import { keyboardContext, servicesContext, settingsContext, type Services } from './contexts.ts';
import { emit } from './emit.ts';
import { powerStyles, renderFactors, speakFactors } from './prime-factors.ts';
import { baseStyles, VERY_LOW, VISUALLY_HIDDEN } from './styles.ts';
import './xc-fraction.ts';
import './xc-sheet.ts';
import type { XcSheet } from './xc-sheet.ts';
import './xc-text-field.ts';
import type { XcTextField, XcTextFieldChange } from './xc-text-field.ts';

export type XcNameSearchSheetSelect = CustomEvent<{ readonly ratio: Ratio }>;
export type XcNameSearchSheetChange = CustomEvent<{ readonly value: string }>;

/** An interval in the list, and what of it is marked. */
interface Row {
  readonly interval: NamedInterval;
  /** Finds the text in its names. */
  readonly find?: MatchFinder;
  /** Whether the names that have the text come first. Otherwise they keep the order of the wiki. */
  readonly isSorted?: boolean;
  /** The numerator or the denominator. */
  readonly number?: bigint;
  /** A prime factor, for which a line is added. */
  readonly prime?: bigint;
}

/** Where an interval is found. Shows what `query` finds, and asks for another one while the user types. */
@customElement('xc-name-search-sheet')
export class XcNameSearchSheet extends LitElement {
  static override styles = [
    baseStyles,
    powerStyles,
    css`
      .search {
        display: grid;
        grid-template: auto auto minmax(0, 1fr) / minmax(0, 1fr);
        gap: 8px;
      }

      p {
        position: relative; /* for .spoken */
        margin: 0;
        color: var(--xc-ink-2);
        overflow-wrap: anywhere;
      }

      /* Reaches into the space around it: that gives room to the focus rings, which it would cut off */
      .list {
        margin: -5px -6px 0;
        padding: 5px 6px calc(var(--xc-safe-bottom) + 16px);
        overflow: auto;
      }

      /* Firefox lets the keyboard focus the list, too, and the sheet would cut off a ring outside it */
      .list:focus-visible {
        outline-offset: -3px;
      }

      h3 {
        margin: 0;
        padding: 8px 0 4px;
        font-size: var(--xc-text-m);
        font-weight: 600;
        overflow-wrap: anywhere;
      }

      ul + h3 {
        padding-top: 20px;
      }

      ul {
        margin: 0;
        padding: 0;
        list-style: none;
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
        display: block; /* in an inline element, WebKit takes much longer to hyphenate */
        hyphens: auto;
        overflow-wrap: anywhere;
      }

      .factors {
        display: block;
        color: var(--xc-ink-2);
        font-size: var(--xc-text-s);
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

      .use {
        width: 100%;
        min-height: var(--xc-touch);
        margin-top: 8px;
        padding: 4px 14px;
        background: var(--xc-control);
        font-weight: 600;
      }

      .spoken {
        ${VISUALLY_HIDDEN}
      }

      @container app ${VERY_LOW} {
        .keyboard {
          grid-template: auto minmax(0, 1fr) / minmax(0, 2fr) minmax(0, 3fr);
          gap: 8px 20px;
        }

        .keyboard .list,
        .keyboard p:last-child {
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
  @query('.list') private readonly _list!: HTMLElement | null;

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

  /** Uses a ratio as it was typed. An Enter that is still held has opened the sheet. */
  readonly #onFieldKeydown = (event: KeyboardEvent): void => {
    const result = event.key === 'Enter' && !event.repeat ? this.#search() : undefined;
    if (result?.kind === 'ratio') {
      event.preventDefault(); // or the same Enter presses the button that has the focus again
      this.#select(result.ratio);
    }
  };

  #search(): SearchResult | undefined {
    return this._services.names?.search(this.query);
  }

  #select(ratio: Ratio): void {
    emit(this, 'xc-select', { ratio });
    this.close();
  }

  override updated(changed: PropertyValues<this>): void {
    if (changed.has('query') && this._list !== null) {
      this._list.scrollTop = 0;
    }
  }

  #renderResult(result: SearchResult): TemplateResult {
    const [shown, spoken] = [formatSearchStatus(result), speakSearchStatus(result)];
    const status =
      shown === spoken ? shown : html`<span aria-hidden="true">${shown}</span><span class="spoken">${spoken}</span>`;
    const list = this.#renderList(result);
    return html`
      <p role="status">${status}</p>
      ${list === undefined ? nothing : html`<div class="list">${list}</div>`}
    `;
  }

  /** What scrolls below the status, or nothing if nothing was found. */
  #renderList(result: SearchResult): TemplateResult | undefined {
    switch (result.kind) {
      case 'tooLong':
        return undefined;
      case 'text': {
        const { text, intervals } = result;
        const find = matchFinder(text);
        const rows = intervals.map((interval) => ({ interval, find, isSorted: true }));
        return rows.length === 0 ? undefined : this.#renderRows(rows);
      }
      case 'integer':
        return result.groups.length === 0
          ? undefined
          : html`${result.groups.map((group, i) => this.#renderGroup(group, result.integer, i === 0))}`;
      case 'ratio': {
        const { ratio, match } = result;
        const isAsTyped = match !== undefined && hasSameNumbers(ratio, match.interval.ratio);
        return html`
          ${match === undefined ? nothing : this.#renderRows([{ interval: match.interval }])}
          ${
            isAsTyped
              ? nothing
              : html`<button
                  type="button"
                  class="use"
                  aria-label=${`Use ${speakRatio(ratio)}`}
                  @click=${() => this.#select(ratio)}
                >
                  Use ${formatShortRatio(ratio)}
                </button>`
          }
        `;
      }
    }
  }

  #renderGroup({ reason, intervals }: SearchGroup, integer: bigint, isFirst: boolean): TemplateResult {
    const find = matchFinder(`${integer}`);
    const rows = intervals.map((interval) => ({
      interval,
      find,
      isSorted: reason === 'name',
      ...(reason === 'number' && { number: integer }),
      ...(reason === 'prime' && { prime: integer }),
    }));
    return html`
      <h3 id=${reason}>${intervals.length}${isFirst ? '' : ' more'} with ${describeGroup(reason, integer)}</h3>
      ${this.#renderRows(rows, reason)}
    `;
  }

  /** `headingId` is the heading that labels the list. */
  #renderRows(rows: readonly Row[], headingId?: string): TemplateResult {
    return html`<ul role="list" aria-labelledby=${headingId ?? nothing}>
      ${rows.map((row) => this.#renderRow(row))}
    </ul>`;
  }

  #renderRow({ interval: { ratio, names }, find, isSorted = false, number, prime }: Row): TemplateResult {
    const { unit } = this._settings;
    const cents = centsOf(ratio);
    const results = names.map((name) => ({ name, match: find?.(name) }));
    const sorted = isSorted
      ? [...results.filter(({ match }) => match !== undefined), ...results.filter(({ match }) => match === undefined)]
      : results;
    const multiple = prime === undefined ? undefined : numberWithPrime(ratio, prime);
    const factors = multiple === undefined ? undefined : { n: multiple, factorization: factorize(multiple) };
    const label = [
      speakRatio(ratio),
      ...sorted.map(({ name }) => name),
      ...(factors === undefined ? [] : [speakFactors(factors.n, factors.factorization)]),
      speakSize(cents, unit),
    ].join(', ');
    const value = { numerator: `${ratio.numerator}`, denominator: `${ratio.denominator}` };
    const lines = formatSize(cents, unit).split(' ');
    return html`
      <li>
        <button type="button" aria-label=${label} @click=${() => this.#select(ratio)}>
          <xc-fraction .value=${value} .stressed=${number}></xc-fraction>
          <span>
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
            ${factors === undefined ? nothing : html`<span class="factors">${renderFactors(factors.n, factors.factorization, prime)}</span>`}
          </span>
          <span class="size">${lines.map((line) => html`<span class="line">${line}</span> `)}</span>
        </button>
      </li>
    `;
  }

  override render() {
    const result = this._isOpen ? this.#search() : undefined;
    return html`
      <xc-sheet heading="Find an interval" tall @xc-sheet-close=${this.#onSheetClose}>
        <div class=${classMap({ search: true, keyboard: this._isKeyboardOpen })}>
          <xc-text-field
            label="Name, ratio, number or prime factor"
            label-hidden
            placeholder="For example: third, 3/2, 7"
            .value=${this.query}
            @xc-change=${this.#onFieldChange}
            @keydown=${this.#onFieldKeydown}
          ></xc-text-field>
          ${result === undefined ? nothing : this.#renderResult(result)}
        </div>
      </xc-sheet>
    `;
  }
}

function describeGroup(reason: SearchGroup['reason'], integer: bigint): string {
  switch (reason) {
    case 'number':
      return `${formatShortInteger(integer)} as numerator or denominator`;
    case 'prime':
      return `${formatShortInteger(integer)} as a prime factor`;
    case 'name':
      return `“${integer}” in a name`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-name-search-sheet': XcNameSearchSheet;
  }
}
