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
import { css, html, LitElement, nothing } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { speakRatio, speakSize } from '../core/format.ts';
import { type NumberError, parseInteger, parsePastedRatio, parseRatioText, type RatioText } from '../core/input.ts';
import { centsOf } from '../core/interval-size.ts';
import type { Settings } from '../core/state/app-state.ts';
import { keyboardContext, settingsContext } from './contexts.ts';
import { emit } from './emit.ts';
import { ignoreHeldEnter } from './held-enter.ts';
import { baseStyles, ONLY_BOX, VERY_LOW, VISUALLY_HIDDEN } from './styles.ts';
import './xc-icon.ts';
import './xc-ratio-sheet.ts';
import type { XcRatioSheet, XcRatioSheetChange, XcRatioSheetPlay } from './xc-ratio-sheet.ts';
import './xc-ruler.ts';
import './xc-size-button.ts';
import type { XcSizeButton } from './xc-size-button.ts';
import './xc-stepper-field.ts';
import type { XcStepperField, XcStepperFieldChange } from './xc-stepper-field.ts';

export type XcRatioChange = CustomEvent<{ readonly value: RatioText }>;

const ERRORS: Record<NumberError, string> = {
  empty: 'Enter a number.',
  zero: 'Must be above 0.',
  notDigits: 'Use digits only.',
  tooLong: 'At most 60 digits.',
};

/** In ms. While a stepper is held, a screen reader would otherwise read every size. */
const SPEAK_DELAY = 500;

/**
 * A ratio that can be edited, with its size, which plays it, and its menu. If it gets less height than it needs while
 * the on-screen keyboard is open, its numbers scroll, and the line with the size stays.
 */
@customElement('xc-ratio')
export class XcRatio extends LitElement {
  static override styles = [
    baseStyles,
    css`
      :host {
        display: flex;
        flex-direction: column;
        min-height: 0;
      }

      .ratio {
        position: relative;
        display: flex;
        flex-direction: column;
        min-height: 0;
        container: ratio / inline-size;
      }

      /* It doesn't cut off what sticks out: the focus ring of the steppers */
      .numbers {
        flex: none;
        border-radius: var(--xc-r-body);
        background: var(--xc-surface);
      }

      xc-ruler {
        margin: 0 14px;
      }

      .line {
        display: grid;
        grid-template-columns: 48px minmax(0, 1fr) 48px;
        flex: none;
        align-items: center;
        justify-items: center;
        min-height: var(--xc-touch);
        margin-top: 4px;
      }

      .line > :first-child {
        grid-column: 2;
      }

      .menu {
        display: grid;
        place-items: center;
        justify-self: end;
        width: var(--xc-touch);
        height: var(--xc-touch);
      }

      p {
        display: flex;
        align-items: center;
        gap: 6px;
        margin: 0;
        color: var(--xc-error);
        font-weight: 600;
        line-height: 1.2;
      }

      .spoken {
        ${VISUALLY_HIDDEN}
      }

      @container ratio (width < 260px) {
        xc-ruler {
          height: 22px;
          margin: 0 10px;
        }

        .line {
          grid-template-columns: minmax(0, 1fr) 44px;
          justify-items: start;
        }

        .line > :first-child {
          grid-column: 1;
        }

        p {
          font-size: var(--xc-text-s);
        }
      }

      @container ratio (width < 136px) {
        p xc-icon {
          display: none;
        }
      }

      @container app ${VERY_LOW} {
        .keyboard .numbers {
          flex: 0 1 auto;
          min-height: 44px;
          overflow: auto;
        }

        .keyboard xc-ruler {
          height: 22px;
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

  @property({ attribute: false }) value!: RatioText;
  @property() label = 'Ratio';

  @consume({ context: settingsContext, subscribe: true })
  @state()
  private _settings!: Settings;

  @consume({ context: keyboardContext, subscribe: true })
  @state()
  private _isKeyboardOpen = false;

  /** The size that screen readers have been told. */
  @state() private _spoken = '';

  @query('#denominator') private readonly _denominator!: XcStepperField;
  /** Only while the ratio is valid. */
  @query('xc-size-button') private readonly _sizeButton!: XcSizeButton | null;
  @query('xc-ratio-sheet') private readonly _menu!: XcRatioSheet;

  /** The size as a screen reader says it, or nothing if the ratio isn't valid. */
  #size = '';
  #speakTimer: ReturnType<typeof setTimeout> | undefined;

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.#speakTimer);
  }

  #change(changed: Partial<RatioText>): void {
    emit(this, 'xc-change', { value: { ...this.value, ...changed } });
  }

  readonly #onNumeratorChange = (event: XcStepperFieldChange): void => {
    event.stopPropagation(); // the change of this ratio is another one
    this.#change({ numerator: event.detail.value });
  };

  readonly #onDenominatorChange = (event: XcStepperFieldChange): void => {
    event.stopPropagation();
    this.#change({ denominator: event.detail.value });
  };

  /** "/" was typed. In the denominator it does nothing. */
  readonly #onSeparator = (): void => this._denominator.focus();

  /** A ratio fills both numbers. Any other text is left to the browser, and the box says what is wrong with it. */
  readonly #onPaste = (event: ClipboardEvent): void => {
    const pasted = parsePastedRatio(event.clipboardData?.getData('text') ?? '');
    if (pasted.ok) {
      event.preventDefault();
      this.#change(pasted.value);
    }
  };

  readonly #openMenu = (event: Event): void => this._menu.show(event.currentTarget as HTMLElement);

  readonly #onMenuChange = (event: XcRatioSheetChange): void => {
    event.stopPropagation();
    this.#change(event.detail.value);
  };

  /** The size button plays, so that it shows and stops the sound after the menu has closed. */
  readonly #onMenuPlay = (event: XcRatioSheetPlay): void => {
    event.stopPropagation();
    this._sizeButton?.play(event.detail.mode);
  };

  override willUpdate(): void {
    const parsed = parseRatioText(this.value);
    const size = parsed.ok ? speakSize(centsOf(parsed.value), this._settings.unit) : '';
    if (size !== this.#size) {
      this.#size = size;
      if (this.hasUpdated) {
        clearTimeout(this.#speakTimer);
        this.#speakTimer = setTimeout(() => (this._spoken = size), SPEAK_DELAY);
      }
    }
  }

  override render() {
    const { numerator, denominator } = this.value;
    const parsed = parseRatioText(this.value);
    const cents = parsed.ok ? centsOf(parsed.value) : undefined;
    const digits = Math.max(numerator.trim().length, denominator.trim().length, 1);
    return html`
      <div
        class=${classMap({ ratio: true, keyboard: this._isKeyboardOpen })}
        role="group"
        aria-label=${this.label}
        style="--xc-digits: ${digits}"
      >
        <div class="numbers" @paste=${this.#onPaste}>
          <xc-stepper-field
            label="Numerator"
            .value=${numerator}
            .error=${errorOf(numerator)}
            @xc-change=${this.#onNumeratorChange}
            @xc-separator=${this.#onSeparator}
          ></xc-stepper-field>
          <xc-ruler .cents=${cents}></xc-ruler>
          <xc-stepper-field
            id="denominator"
            label="Denominator"
            steppers-below
            .value=${denominator}
            .error=${errorOf(denominator)}
            @xc-change=${this.#onDenominatorChange}
          ></xc-stepper-field>
        </div>
        <div class="line">
          ${
            parsed.ok
              ? html`<xc-size-button .cents=${cents!} name=${speakRatio(parsed.value)}></xc-size-button>`
              : html`<p role="alert"><xc-icon name="warning"></xc-icon>${ERRORS[parsed.error.error]}</p>`
          }
          <button
            type="button"
            class="menu"
            aria-label="Ratio menu"
            aria-haspopup="dialog"
            @keydown=${ignoreHeldEnter}
            @click=${this.#openMenu}
          >
            <xc-icon name="menu"></xc-icon>
          </button>
        </div>
        <span class="spoken" aria-live="polite">${this._spoken || nothing}</span>
      </div>
      <xc-ratio-sheet
        .value=${this.value}
        @xc-change=${this.#onMenuChange}
        @xc-play=${this.#onMenuPlay}
      ></xc-ratio-sheet>
    `;
  }
}

function errorOf(text: string): string | undefined {
  const parsed = parseInteger(text);
  return parsed.ok ? undefined : ERRORS[parsed.error];
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-ratio': XcRatio;
  }
}
