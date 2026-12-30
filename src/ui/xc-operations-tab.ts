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
import { customElement, property, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { keyed } from 'lit/directives/keyed.js';
import type { RatioFactorization } from '../core/factorization.ts';
import { formatMove, speakMove, speakRatio, speakRatioText, speakSize } from '../core/format.ts';
import { type IntegerError, parseIntegerInRange, type Parsed, parseRatioText } from '../core/input.ts';
import { centsOf } from '../core/interval-size.ts';
import { MAX_EXPONENT } from '../core/limits.ts';
import { calculate, factorizeResult, type Move, type Operand, type Result } from '../core/operations.ts';
import type { AppState, Settings } from '../core/state/app-state.ts';
import { keyboardContext, settingsContext } from './contexts.ts';
import { emit } from './emit.ts';
import { ignoreHeldEnter } from './held-enter.ts';
import { keepPlace, keepPlaceStyles } from './keep-place.ts';
import {
  baseStyles,
  errorStyles,
  LOW,
  ONLY_BOX,
  tabStyles,
  toggleStyles,
  VERY_LOW,
  VISUALLY_HIDDEN,
  WIDE,
} from './styles.ts';
import { SEND_TARGETS, targetsFrom } from './tabs.ts';
import './xc-factorization.ts';
import './xc-icon.ts';
import './xc-interval-names.ts';
import './xc-ratio.ts';
import type { XcRatioChange } from './xc-ratio.ts';
import './xc-result-ratio.ts';
import './xc-segmented.ts';
import type { SegmentedOption, XcSegmentedChange } from './xc-segmented.ts';
import './xc-stepper-field.ts';
import type { XcStepperFieldChange } from './xc-stepper-field.ts';

type Operations = AppState['operations'];
type Operation = Operations['operation'];

export type XcOperationsTabChange = CustomEvent<{ readonly value: Operations }>;

const OPERATIONS: readonly (SegmentedOption & { readonly value: Operation; readonly meaning: string })[] = [
  {
    value: 'multiply',
    label: 'Multiply: add the intervals',
    content: '×',
    meaning: 'Multiplying adds the intervals.',
  },
  {
    value: 'divide',
    label: 'Divide: subtract the intervals',
    content: '÷',
    meaning: 'Dividing subtracts the second interval from the first.',
  },
  {
    value: 'power',
    label: 'Power: repeat the interval',
    content: html`x<sup>n</sup>`,
    meaning: 'A power repeats the interval, downward if negative.',
  },
];

const MISSING: Record<Operand, string> = {
  first: 'Complete the first ratio.',
  second: 'Complete the second ratio.',
  exponent: 'Complete the exponent.',
};

const EXPONENT_ERRORS: Partial<Record<IntegerError, string>> = {
  empty: 'Enter a number.',
  notDigits: 'Use digits only.',
  outOfRange: `Use \u2212${MAX_EXPONENT} to ${MAX_EXPONENT}.`,
};

const OPERAND_TARGETS = targetsFrom('operations');

@customElement('xc-operations-tab')
export class XcOperationsTab extends LitElement {
  static override styles = [
    baseStyles,
    tabStyles,
    keepPlaceStyles,
    errorStyles,
    toggleStyles,
    css`
      .input {
        position: relative; /* for what is visually hidden in it */
      }

      .container {
        max-width: 760px;
        margin-inline: auto;
        container: operands / inline-size;
      }

      .operands {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 48px minmax(0, 1fr);
        gap: 6px;
        align-items: start;
      }

      /* As high as the numbers of the ratios, so that its middle is level with their rulers */
      .operation {
        display: grid;
        align-content: center;
        height: 198px;
      }

      /* Level with the sizes of the ratios */
      .swap {
        display: grid;
        place-items: center;
        width: 48px;
        height: var(--xc-touch);
        margin-top: 4px;
        background: var(--xc-control);
      }

      .spoken {
        ${VISUALLY_HIDDEN}
      }

      .exponent {
        container: ratio / inline-size;
      }

      .box {
        display: grid;
        height: 146px;
        border-radius: var(--xc-r-body);
        background: var(--xc-surface);
      }

      .line {
        display: grid;
        align-items: center;
        justify-items: center;
        min-height: var(--xc-touch);
        margin-top: 4px;
      }

      @container ratio (width < 260px) {
        .box {
          height: 198px;
        }

        .line {
          justify-items: start;
        }
      }

      /* Both ratios are 260 px wide then */
      @container operands (width >= 580px) {
        .operation {
          height: 146px;
        }
      }

      .meaning {
        position: relative; /* for what is visually hidden in it */
        max-width: 760px;
        margin: 16px auto;
        color: var(--xc-ink-2);
        text-align: center;
      }

      .moved {
        color: var(--xc-ink);
        font-weight: 600;
        text-wrap: balance;
      }

      /* The first one can be a long number: it breaks between its groups only if it doesn't fit in a line of its own */
      .word {
        display: inline-block;
      }

      .normalize {
        padding: 0 12px;
      }

      xc-result-ratio {
        max-width: 760px;
        margin-inline: auto;
      }

      .details {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 16px;
        max-width: 760px;
        margin: 16px auto 0;
      }

      /* Only the operands scroll then, and the result stays below them */
      .keyboard {
        display: flex;
        flex-direction: column;
        overflow: hidden;
        padding: 0;
      }

      .keyboard .input {
        flex: 1;
        min-height: 0;
        overflow: auto;
        padding: 5px max(16px, var(--xc-safe-right)) 8px max(16px, var(--xc-safe-left));
      }

      .keyboard xc-result-ratio {
        flex: none;
        width: 100%;
        max-width: none;
      }

      @container app ${WIDE} {
        .keyboard .input {
          padding-top: 24px;
        }
      }

      @container app ${LOW} {
        .keyboard .input {
          padding-top: 8px;
        }
      }

      /* The rows are lower then, and the exponent needs no more than them: the box in use has to be visible */
      @container app ${VERY_LOW} {
        .keyboard .operation,
        .keyboard .box {
          height: auto;
        }

        .keyboard .line {
          margin-top: 0;
        }

        .keyboard .swap {
          display: none;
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

  @property({ attribute: false }) value!: Operations;

  @consume({ context: settingsContext, subscribe: true })
  @state()
  private _settings!: Settings;

  @consume({ context: keyboardContext, subscribe: true })
  @state()
  private _isKeyboardOpen = false;

  #result!: Parsed<Result, Operand>;
  /** Of the result, while they are shown. */
  #factors: RatioFactorization | undefined;
  /** What the last swap has asked for. While it is the value, the swap is the last change. */
  #swapped: Operations | undefined;

  #change(changed: Partial<Operations>): void {
    emit(this, 'xc-change', { value: { ...this.value, ...changed } });
  }

  readonly #onFirstChange = (event: XcRatioChange): void => {
    event.stopPropagation(); // the change of this tab is another one
    this.#change({ first: event.detail.value });
  };

  readonly #onSecondChange = (event: XcRatioChange): void => {
    event.stopPropagation();
    this.#change({ second: event.detail.value });
  };

  readonly #onExponentChange = (event: XcStepperFieldChange): void => {
    event.stopPropagation();
    this.#change({ exponent: event.detail.value });
  };

  readonly #onOperationChange = (event: XcSegmentedChange): void => {
    event.stopPropagation();
    this.#change({ operation: event.detail.value as Operation });
  };

  /** The ratios stay as they were typed. */
  readonly #onSwap = (): void => {
    const { first, second } = this.value;
    const value = { ...this.value, first: second, second: first };
    this.#swapped = value;
    emit(this, 'xc-change', { value });
  };

  readonly #onNormalize = (): void => this.#change({ normalize: !this.value.normalize });

  /** Keeps the focus in the box, so that the on-screen keyboard stays open. */
  readonly #keepFocus = (event: Event): void => event.preventDefault();

  #renderSwap(): TemplateResult {
    return html`
      <button
        type="button"
        class="swap"
        aria-label="Swap the ratios"
        @mousedown=${this.#keepFocus}
        @keydown=${ignoreHeldEnter}
        @click=${this.#onSwap}
      >
        <xc-icon name="swap"></xc-icon>
      </button>
    `;
  }

  /** The only text that is announced for a swap. */
  #speakSwap(): string {
    const { first } = this.value;
    return [
      'Swapped.',
      `First ratio: ${speakRatioText(first)}${parseRatioText(first).ok ? '' : ', unfinished'}.`,
      this.#speakResult(),
    ].join(' ');
  }

  #speakResult(): string {
    if (!this.#result.ok) {
      return MISSING[this.#result.error];
    }
    const { ratio, moved } = this.#result.value;
    const result = `Result ${speakRatio(ratio)}, ${speakSize(centsOf(ratio), this._settings.unit)}.`;
    return moved === undefined ? result : `${result} ${speakMove(moved)}`;
  }

  #renderNormalize(): TemplateResult {
    return html`
      <button
        slot="lead"
        type="button"
        class="toggle normalize"
        aria-pressed=${this.value.normalize}
        @mousedown=${this.#keepFocus}
        @keydown=${ignoreHeldEnter}
        @click=${this.#onNormalize}
      >
        Normalize
      </button>
    `;
  }

  #renderSecond(isSwapped: boolean): TemplateResult {
    return html`
      <xc-ratio
        label="Second ratio"
        .value=${this.value.second}
        .targets=${OPERAND_TARGETS}
        ?quiet=${isSwapped}
        @xc-change=${this.#onSecondChange}
      ></xc-ratio>
    `;
  }

  #renderExponent(): TemplateResult {
    const parsed = parseIntegerInRange(this.value.exponent, -MAX_EXPONENT, MAX_EXPONENT);
    const error = parsed.ok ? undefined : EXPONENT_ERRORS[parsed.error];
    return html`
      <div class="exponent" role="group" aria-label="Exponent">
        <div class="box">
          <xc-stepper-field
            label="Exponent"
            signed
            .min=${-MAX_EXPONENT}
            .max=${MAX_EXPONENT}
            .value=${this.value.exponent}
            .error=${error}
            @xc-change=${this.#onExponentChange}
          ></xc-stepper-field>
        </div>
        <div class="line">
          ${
            error === undefined
              ? nothing
              : html`<p class="error" role="alert"><xc-icon name="warning"></xc-icon>${error}</p>`
          }
        </div>
      </div>
    `;
  }

  override willUpdate(changed: PropertyValues): void {
    keepPlace(this.renderRoot, changed.has('_isKeyboardOpen'));
    // Only then, because a power of long numbers takes some milliseconds
    if (changed.has('value')) {
      this.#result = calculate(this.value);
    }
    if (changed.has('value') || changed.has('_isKeyboardOpen')) {
      const result = this.#result;
      this.#factors = result.ok && !this._isKeyboardOpen ? factorizeResult(this.value, result.value.ratio) : undefined;
    }
    if (changed.has('_settings')) {
      this.#swapped = undefined; // the unit can be another one now, and that is a change of its own
    }
  }

  override render() {
    const { first, operation } = this.value;
    const result = this.#result;
    const { ratio, moved } = result.ok ? result.value : {};
    const isSwapped = this.value === this.#swapped;
    // The live region stays, and its content is new after each swap: the same text is then announced again
    return html`
      <div class=${classMap({ scroller: true, keyboard: this._isKeyboardOpen })}>
        <div class="input">
          <div class="container">
            <div class="operands">
              <xc-ratio
                label="First ratio"
                .value=${first}
                .targets=${OPERAND_TARGETS}
                ?quiet=${isSwapped}
                @xc-change=${this.#onFirstChange}
              ></xc-ratio>
              <div>
                <div class="operation">
                  <xc-segmented
                    label="Operation"
                    .options=${OPERATIONS}
                    .value=${operation}
                    @xc-change=${this.#onOperationChange}
                  ></xc-segmented>
                </div>
                ${operation === 'power' ? nothing : this.#renderSwap()}
                <div class="spoken" role="status">
                  ${isSwapped ? keyed(this.value, html`<p>${this.#speakSwap()}</p>`) : nothing}
                </div>
              </div>
              ${operation === 'power' ? this.#renderExponent() : this.#renderSecond(isSwapped)}
            </div>
          </div>
        </div>
        ${
          this._isKeyboardOpen
            ? nothing
            : renderMeaning(OPERATIONS.find(({ value }) => value === operation)!.meaning, moved)
        }
        <xc-result-ratio
          .ratio=${ratio}
          .moved=${moved}
          .missing=${result.ok ? '' : MISSING[result.error]}
          .targets=${SEND_TARGETS}
          ?quiet=${isSwapped}
          >${this.#renderNormalize()}</xc-result-ratio
        >
        ${
          ratio === undefined || this.#factors === undefined
            ? nothing
            : html`
                <div class="details">
                  <xc-factorization .ratio=${ratio} .factors=${this.#factors}></xc-factorization>
                  <xc-interval-names .ratio=${ratio}></xc-interval-names>
                </div>
              `
        }
      </div>
    `;
  }
}

/**
 * What the operation does, or how the result was moved. Both have the same nodes, in which only the texts change: with
 * new ones, an iPhone scrolls. See docs/architecture/ui.md.
 */
function renderMeaning(meaning: string, move: Move | undefined): TemplateResult {
  const text = move === undefined ? meaning : formatMove(move);
  const end = text.indexOf(' ');
  return html`
    <p class=${classMap({ meaning: true, moved: move !== undefined })}>
      <span aria-hidden="true"><span class="word">${text.slice(0, end)}</span>${text.slice(end)}</span>
      <span class="spoken">${move === undefined ? meaning : speakMove(move)}</span>
    </p>
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-operations-tab': XcOperationsTab;
  }
}
