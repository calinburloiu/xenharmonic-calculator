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
import { findCandidates, type Candidate, type SearchTarget } from '../core/approximation.ts';
import { formatInteger, formatSearch, speakRatio, speakSearch, speakSteps } from '../core/format.ts';
import type { Parsed } from '../core/input.ts';
import { targetOf, type TargetError } from '../core/search-target.ts';
import type { AppState } from '../core/state/app-state.ts';
import { keyboardContext } from './contexts.ts';
import { DoubleClickGuard } from './double-click.ts';
import { emit } from './emit.ts';
import { ignoreHeldEnter } from './held-enter.ts';
import { isKeyboardInUse } from './last-input.ts';
import { SpokenText } from './spoken-text.ts';
import { baseStyles, columnStyles, errorStyles, ONLY_BOX, tabStyles, VERY_LOW, VISUALLY_HIDDEN } from './styles.ts';
import { targetsFrom } from './tabs.ts';
import './xc-candidate-details.ts';
import './xc-icon.ts';
import './xc-number-field.ts';
import type { XcNumberFieldChange } from './xc-number-field.ts';
import './xc-ratio-row.ts';
import type { XcRatioRow } from './xc-ratio-row.ts';
import type { XcRatioSheetPlay } from './xc-ratio-sheet.ts';
import './xc-ratio.ts';
import type { XcRatioChange } from './xc-ratio.ts';
import './xc-search-settings.ts';
import type { XcSearchSettings, XcSearchSettingsChange } from './xc-search-settings.ts';
import './xc-segmented.ts';
import type { SegmentedOption, XcSegmentedChange } from './xc-segmented.ts';
import './xc-size-button.ts';

type Input = AppState['to'];

export type XcToTabChange = CustomEvent<{ readonly value: Input }>;

const KINDS: readonly (SegmentedOption & { readonly value: Input['kind'] })[] = [
  { value: 'cents', label: 'Cents', content: 'Cents' },
  { value: 'edo', label: 'EDO steps', content: 'EDO steps' },
  { value: 'ratio', label: 'Ratio', content: 'Ratio' },
];

const TARGETS = targetsFrom('to');

/** How many candidates are shown at first, and how many more each time: a search can find thousands. */
const PAGE = 50;

@customElement('xc-to-tab')
export class XcToTab extends LitElement {
  static override styles = [
    baseStyles,
    tabStyles,
    columnStyles,
    errorStyles,
    css`
      .steps {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
        align-items: center;
        gap: 8px;
        font-size: 24px;
        font-weight: 550;
      }

      .line {
        display: grid;
        align-items: center;
        justify-items: center;
        min-height: var(--xc-touch);
        margin-top: 8px;
      }

      /* The least that can be scrolled to: see #keepSettingsInPlace */
      .results::after {
        content: '';
        position: absolute;
        top: calc(var(--end, 1px) - 1px);
        width: 1px;
        height: 1px;
      }

      h2,
      p,
      ul {
        margin: 0;
      }

      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        position: relative; /* for .spoken */
        scroll-margin-top: 6px; /* the focus ring of its button */
      }

      .header div {
        min-width: 0;
        overflow-wrap: anywhere;
      }

      .header button {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: var(--xc-touch);
        padding: 4px min(14px, 3.4cqi);
        background: var(--xc-control);
        font-weight: 600;
        line-height: 1.15;
      }

      h2 {
        font-size: var(--xc-text-m);
        font-weight: 600;
      }

      .settings {
        color: var(--xc-ink-2);
        font-size: var(--xc-text-s);
      }

      .spoken {
        ${VISUALLY_HIDDEN}
      }

      ul {
        padding: 0;
        border-top: 1px solid var(--xc-control);
        list-style: none;
      }

      xc-ratio-row {
        scroll-margin-top: 6px; /* the focus ring of its line */
      }

      li {
        border-bottom: 1px solid var(--xc-control);
      }

      .more {
        min-height: var(--xc-touch);
        padding: 4px 14px;
        background: var(--xc-control);
        font-weight: 600;
        line-height: 1.15;
      }

      @container app ${VERY_LOW} {
        .keyboard xc-segmented {
          ${VISUALLY_HIDDEN}
        }

        .keyboard .line {
          margin-top: 0;
        }
      }

      @container app ${ONLY_BOX} {
        .keyboard .line {
          ${VISUALLY_HIDDEN}
          min-height: 0;
        }
      }
    `,
  ];

  @property({ attribute: false }) value!: Input;

  @consume({ context: keyboardContext, subscribe: true })
  @state()
  private _isKeyboardOpen = false;

  @state() private _shown = PAGE;
  /** The position of the candidate that is open. */
  @state() private _open: number | undefined;

  @state() private _areSettingsOpen = false;

  @query('.scroller') private readonly _scroller!: HTMLElement;
  @query('.results') private readonly _results!: HTMLElement;

  @query('.header') private readonly _header!: HTMLElement | null;
  @query('xc-search-settings') private readonly _settings!: XcSearchSettings | null;

  #target!: Parsed<SearchTarget, TargetError>;
  #candidates: readonly Candidate[] = [];
  readonly #spoken = new SpokenText(this);
  /** For the rows, "Show 50 more" and the settings. It is around the whole tab: when the last row closes, all of it can move down. */
  readonly #doubleClick = new DoubleClickGuard();
  /** Where the search settings were before the update that is going on, if it is one of theirs. */
  #settingsTop: number | undefined;

  #change(changed: Partial<Input>): void {
    emit(this, 'xc-change', { value: { ...this.value, ...changed } });
  }

  readonly #onKindChange = (event: XcSegmentedChange): void => {
    event.stopPropagation(); // the change of this tab is another one
    this.#change({ kind: event.detail.value as Input['kind'] });
  };

  readonly #onCentsChange = (event: XcNumberFieldChange): void => {
    event.stopPropagation();
    this.#change({ cents: event.detail.value });
  };

  readonly #onStepsChange = (event: XcNumberFieldChange): void => {
    event.stopPropagation();
    this.#change({ steps: event.detail.value });
  };

  readonly #onEdoChange = (event: XcNumberFieldChange): void => {
    event.stopPropagation();
    this.#change({ edo: event.detail.value });
  };

  readonly #onRatioChange = (event: XcRatioChange): void => {
    event.stopPropagation();
    this.#change({ ratio: event.detail.value });
  };

  readonly #onSettingsChange = (event: XcSearchSettingsChange): void => {
    event.stopPropagation();
    this.#change({ search: event.detail.value });
  };

  /** An error that goes away moves the list up, to where the button was. */
  readonly #onRestore = (event: Event): void => {
    event.stopPropagation();
    this.#doubleClick.start((event.composedPath()[0] as HTMLElement).getBoundingClientRect());
  };

  /** Keeps the focus in the box: when the on-screen keyboard closes, the app scrolls to the box, away from the settings. */
  readonly #keepFocus = (event: Event): void => event.preventDefault();

  /** The button stays under the finger if there is room for the settings. */
  readonly #toggleSettings = async (event: Event): Promise<void> => {
    const button = event.currentTarget as HTMLElement;
    this.#doubleClick.start(button.getBoundingClientRect());
    if (this._settings?.matches(':focus-within')) {
      button.focus({ focusVisible: isKeyboardInUse() }); // its box goes away
    }
    this._areSettingsOpen = !this._areSettingsOpen;
    this.#removeRoom();
    await this.updateComplete;
    await this._settings?.updateComplete;
    if (this._areSettingsOpen) {
      this._settings?.scrollIntoView({ block: 'nearest' });
      this._header?.scrollIntoView({ block: 'nearest' }); // they may be higher than the visible part
    }
  };

  /** The focus goes to the first new row, because the button may go away. */
  readonly #showMore = async (event: Event): Promise<void> => {
    const place = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const first = this._shown;
    this._shown += PAGE;
    await this.updateComplete;
    this.#doubleClick.start(place);
    const row = this.shadowRoot!.querySelectorAll('xc-ratio-row')[first];
    await row?.updateComplete;
    row?.focus({ focusVisible: isKeyboardInUse() });
  };

  /** The line that was tapped stays under the finger if there is room for the details. */
  async #toggle(index: number, event: Event): Promise<void> {
    const row = event.currentTarget as XcRatioRow;
    const line = event.composedPath()[0] as HTMLElement;
    const { top } = row.getBoundingClientRect();
    const isOpening = this._open !== index;
    this._open = isOpening ? index : undefined;
    this.#doubleClick.start(line.getBoundingClientRect());
    await new Promise(requestAnimationFrame); // the details and what is in them have been rendered by then
    this.#keepInPlace(row, top);
    if (isOpening) {
      row.scrollIntoView({ block: 'nearest' });
      line.scrollIntoView({ block: 'nearest' }); // the row may be higher than the visible part, with its line cut off
    }
  }

  /** For something that has moved because what is above it has got higher or lower. Only one of the two areas scrolls: see `columnStyles`. */
  #keepInPlace(element: Element, top: number): void {
    for (const area of [this._results, this._scroller]) {
      area.scrollTop += element.getBoundingClientRect().top - top;
    }
  }

  /**
   * With every change, the line above the settings can break in another way, and the list below them get shorter. Another
   * prime would then be under the finger. Where scrolling can't make up for it, there is room for more of it.
   */
  #keepSettingsInPlace(settings: XcSearchSettings, top: number): void {
    this.#removeRoom();
    this.#keepInPlace(settings, top);
    const moved = Math.round(settings.getBoundingClientRect().top - top);
    if (moved < 0) {
      this._header!.style.paddingBottom = `${-moved}px`;
    } else if (moved > 0) {
      const results = this._results;
      const area = getComputedStyle(results).overflowY === 'visible' ? this._scroller : results;
      const end = area.getBoundingClientRect().bottom + moved - results.getBoundingClientRect().top + results.scrollTop;
      results.style.setProperty('--end', `${Math.ceil(end)}px`);
      this.#keepInPlace(settings, top);
    }
  }

  #removeRoom(): void {
    this._header?.style.removeProperty('padding-bottom');
    this._results.style.removeProperty('--end');
  }

  readonly #onMenuPlay = (event: XcRatioSheetPlay): void => {
    event.stopPropagation();
    (event.currentTarget as XcRatioRow).play(event.detail.mode);
  };

  /** Only for a new search, because one with the widest settings takes some milliseconds. */
  override willUpdate(changed: PropertyValues<this>): void {
    this.#settingsTop = undefined;
    if (changed.has('value')) {
      if (hasNewSearch(changed.get('value'), this.value)) {
        this.#settingsTop = this._settings?.getBoundingClientRect().top;
      }
      this.#target = targetOf(this.value);
      this.#candidates = this.#target.ok ? findCandidates(this.#target.value, this.value.search) : [];
      this._shown = PAGE;
      this._open = undefined;
      this.#spoken.follow(
        this.#target.ok ? this.#headingOf(this.#target.value, spokenInputOf(this.value, this.#target.value)) : '',
      );
    }
  }

  /**
   * For another input, the results start at the top: they scroll by themselves on a phone on its side while the keyboard
   * is open.
   */
  override updated(changed: PropertyValues<this>): void {
    if (this.#settingsTop !== undefined) {
      this.#keepSettingsInPlace(this._settings!, this.#settingsTop);
    } else if (changed.has('value')) {
      this.#removeRoom();
      this._results.scrollTop = 0;
    }
  }

  /** "10 ratios near 400¢", with the input as given. */
  #headingOf(target: SearchTarget, input: string): string {
    const { length } = this.#candidates;
    const count = length === 0 ? 'No' : formatInteger(BigInt(length));
    return `${count} ${'ratio' in target ? 'simpler ' : ''}${length > 1 ? 'ratios' : 'ratio'} near ${input}`;
  }

  #renderInput(): TemplateResult {
    const { kind, cents, steps, edo, ratio } = this.value;
    if (kind === 'ratio') {
      return html`<xc-ratio .value=${ratio} .targets=${TARGETS} @xc-change=${this.#onRatioChange}></xc-ratio>`;
    }
    const target = this.#target;
    const error = target.ok ? undefined : textOf(target.error);
    const wrong = target.ok ? undefined : target.error.box;
    return html`
      <div>
        ${
          kind === 'cents'
            ? html`
                <xc-number-field
                  label="Cents"
                  mode="decimal"
                  unit="¢"
                  .value=${cents}
                  .error=${error}
                  @xc-change=${this.#onCentsChange}
                ></xc-number-field>
              `
            : html`
                <div class="steps">
                  <xc-number-field
                    label="Steps"
                    .value=${steps}
                    .error=${wrong === 'steps' ? error : undefined}
                    @xc-change=${this.#onStepsChange}
                  ></xc-number-field>
                  <span aria-hidden="true">\\</span>
                  <xc-number-field
                    label="EDO"
                    .value=${edo}
                    .error=${wrong === 'edo' ? error : undefined}
                    @xc-change=${this.#onEdoChange}
                  ></xc-number-field>
                </div>
              `
        }
        <div class="line">
          ${
            target.ok && 'cents' in target.value
              ? html`<xc-size-button .cents=${target.value.cents}></xc-size-button>`
              : html`<p class="error" role="alert"><xc-icon name="warning"></xc-icon>${error}</p>`
          }
        </div>
      </div>
    `;
  }

  #renderHeader(target: SearchTarget): TemplateResult {
    const { search } = this.value;
    return html`
      <div class="header">
        <div>
          <h2>
            <span aria-hidden="true">${this.#headingOf(target, inputOf(this.value))}</span>
            <span class="spoken">${this.#headingOf(target, spokenInputOf(this.value, target))}</span>
          </h2>
          <p class="settings">
            <span aria-hidden="true">${formatSearch(search)}</span>
            <span class="spoken">${speakSearch(search)}</span>
          </p>
        </div>
        <button
          type="button"
          aria-expanded=${this._areSettingsOpen}
          @mousedown=${this.#keepFocus}
          @keydown=${ignoreHeldEnter}
          @click=${this.#toggleSettings}
        >
          <xc-icon name="settings"></xc-icon>Search settings
        </button>
      </div>
    `;
  }

  /** Without a valid input, open settings are only hidden, so that they keep a text that is wrong. */
  #renderResults(): TemplateResult {
    const target = this.#target.ok ? this.#target.value : undefined;
    return html`
      ${target === undefined ? nothing : this.#renderHeader(target)}
      ${
        this._areSettingsOpen
          ? html`<xc-search-settings
              ?hidden=${target === undefined}
              .value=${this.value.search}
              @xc-change=${this.#onSettingsChange}
              @xc-restore=${this.#onRestore}
            ></xc-search-settings>`
          : nothing
      }
      ${this.#renderCandidates(target)}
    `;
  }

  #renderCandidates(target: SearchTarget | undefined): TemplateResult {
    if (target === undefined) {
      return html`<p>Enter a size to see the ratios near it.</p>`;
    }
    return this.#candidates.length === 0 ? html`<p>${adviceFor(target)}</p>` : this.#renderList();
  }

  #renderList(): TemplateResult {
    return html`
      <ul role="list">
        ${this.#candidates.slice(0, this._shown).map(
          ({ ratio, error }, index) => html`
            <li>
              <xc-ratio-row
                .value=${{ numerator: `${ratio.numerator}`, denominator: `${ratio.denominator}` }}
                .error=${error}
                .tolerance=${this.value.search.tolerance}
                ?open=${index === this._open}
                @xc-toggle=${(event: Event) => void this.#toggle(index, event)}
                @xc-play=${this.#onMenuPlay}
                >${
                  index === this._open
                    ? html`<xc-candidate-details .ratio=${ratio} .targets=${TARGETS}></xc-candidate-details>`
                    : nothing
                }</xc-ratio-row
              >
            </li>
          `,
        )}
      </ul>
      ${
        this.#candidates.length > this._shown
          ? html`<button type="button" class="more" @click=${this.#showMore}>Show ${PAGE} more</button>`
          : nothing
      }
    `;
  }

  override render() {
    return html`
      <div class=${classMap({ scroller: true, keyboard: this._isKeyboardOpen })} @click=${this.#doubleClick}>
        <div class="columns">
          <div class="input">
            <xc-segmented
              horizontal
              label="Input"
              .options=${KINDS}
              .value=${this.value.kind}
              @xc-change=${this.#onKindChange}
            ></xc-segmented>
            ${this.#renderInput()}
          </div>
          <div class="results">
            <span class="spoken" aria-live="polite">${this.#spoken.current}</span>
            ${this.#renderResults()}
          </div>
        </div>
      </div>
    `;
  }
}

/** Whether the search settings have changed. */
function hasNewSearch(before: Input | undefined, now: Input): boolean {
  return before !== undefined && before.search !== now.search;
}

/** The input as it was typed, whatever the interval size unit is. */
function inputOf({ kind, cents, steps, edo, ratio }: Input): string {
  switch (kind) {
    case 'cents':
      return `${cents.trim()}¢`;
    case 'edo':
      return `${steps.trim()}\\${edo.trim()}`;
    case 'ratio':
      return `${ratio.numerator.trim()}/${ratio.denominator.trim()}`;
  }
}

/** The same for screen readers. The input has to be valid. */
function spokenInputOf({ kind, cents, steps, edo }: Input, target: SearchTarget): string {
  if ('ratio' in target) {
    return speakRatio(target.ratio);
  }
  return kind === 'cents' ? `${cents.trim()} cents` : speakSteps(Number(steps), Number(edo));
}

/** What is wrong with cents or steps. A ratio says it itself. */
function textOf(error: TargetError): string | undefined {
  switch (error.box) {
    case 'cents':
      return 'Enter 0 to 12000 cents.';
    case 'steps':
      return `Enter 0 to ${error.max} steps.`;
    case 'edo':
      return 'Enter an EDO from 1 to 9999.';
    case 'ratio':
      return undefined;
  }
}

/** When there is no candidate. */
function adviceFor(target: SearchTarget): string {
  if (!('ratio' in target)) {
    return 'Allow a larger tolerance, more primes or a higher maximum.';
  }
  const { numerator, denominator } = target.ratio;
  return numerator === denominator
    ? '1/1 is the simplest ratio.'
    : 'A larger tolerance, more primes or a higher maximum may find one.';
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-to-tab': XcToTab;
  }
}
