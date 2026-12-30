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
import { css, html, LitElement, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { formatLongInteger, speakRatio, speakSize } from '../core/format.ts';
import { centsOf } from '../core/interval-size.ts';
import type { Ratio } from '../core/ratio.ts';
import type { Settings, TabId } from '../core/state/app-state.ts';
import { keyboardContext, settingsContext } from './contexts.ts';
import { ignoreHeldEnter } from './held-enter.ts';
import { SpokenText } from './spoken-text.ts';
import { baseStyles, ONLY_BOX, VERY_LOW, VISUALLY_HIDDEN } from './styles.ts';
import './xc-fraction.ts';
import './xc-icon.ts';
import './xc-ratio-sheet.ts';
import type { XcRatioSheet, XcRatioSheetPlay } from './xc-ratio-sheet.ts';
import './xc-ruler.ts';
import './xc-size-button.ts';
import type { XcSizeButton } from './xc-size-button.ts';

/**
 * A calculated ratio after an equals sign, or what is missing for it. While the on-screen keyboard is open, it is one
 * line, for the bottom edge of what is visible.
 */
@customElement('xc-result-ratio')
export class XcResultRatio extends LitElement {
  static override styles = [
    baseStyles,
    css`
      :host {
        position: relative;
        display: block;
      }

      .container {
        container: result / inline-size;
      }

      .result {
        display: grid;
        grid-template:
          '. numerator numerator numerator' minmax(44px, auto)
          'equals ruler ruler ruler' auto
          '. denominator denominator denominator' minmax(44px, auto)
          '. . size menu' auto / 28px 48px minmax(0, 1fr) 48px;
        align-items: center;
      }

      .equals {
        grid-area: equals;
        font-size: calc(26 * var(--xc-u));
        font-weight: 700;
        line-height: 1;
        transform: translateY(-0.08em); /* the sign is a little under the middle of its line */
      }

      .frame {
        grid-area: numerator / numerator / denominator / denominator;
        align-self: stretch;
        border: 1px solid var(--xc-line);
        border-radius: var(--xc-r-body);
      }

      /* Its digits follow the width that it has */
      .number {
        padding: 4px 14px;
        container-type: inline-size;
        text-align: center;
      }

      .number span {
        /* 0.58 of the font size for each digit, or 0.48 over 6 digits, which are narrower; and 15% for the spaces */
        --digit-width: calc(clamp(0.48, 6.58 - var(--digits), 0.58) * 1.15);

        display: block;
        font-size: clamp(18px, calc((100cqi - 2px) / (var(--digits) * var(--digit-width))), 32px);
        font-weight: 550;
        font-stretch: clamp(75%, calc((7 - var(--digits)) * 100%), 100%);
        letter-spacing: -0.01em;
        line-height: 1.15;
      }

      .numerator {
        grid-area: numerator;
      }

      .denominator {
        grid-area: denominator;
      }

      xc-ruler {
        grid-area: ruler;
        margin: 0 15px;
      }

      .size {
        grid-area: size;
        justify-self: center;
        margin-top: 4px;
      }

      .menu {
        display: grid;
        grid-area: menu;
        place-items: center;
        justify-self: end;
        width: var(--xc-touch);
        height: var(--xc-touch);
        margin-top: 4px;
      }

      .missing {
        grid-area: ruler;
        margin: 0;
        color: var(--xc-ink-2);
      }

      .spoken {
        ${VISUALLY_HIDDEN}
      }

      .line {
        grid-template: 'equals fraction size menu' minmax(56px, auto) / auto auto minmax(0, 1fr) auto;
        column-gap: 12px;
        padding: 0 max(16px, var(--xc-safe-right)) 0 max(16px, var(--xc-safe-left));
        background: var(--xc-surface);
      }

      .line xc-fraction {
        grid-area: fraction;
      }

      .line .missing {
        grid-area: fraction / fraction / menu / menu;
      }

      .line .size {
        justify-self: end;
        margin-top: 0;
      }

      .line .menu {
        margin: 0 0 0 -12px;
      }

      /*
       * Makes the size as narrow as in a narrow ratio: on two lines in an EDO. 24em are 360 px, or more with larger text,
       * which needs more room.
       */
      @container result (width < 24em) {
        .line xc-fraction {
          font-size: 18px; /* with larger text, a long fraction would leave no room for the size */
        }

        .line .size {
          width: min(140px, 100%);
          container: ratio / inline-size;
        }

        .line xc-size-button {
          display: grid;
          justify-content: end;
        }
      }

      @container app ${VERY_LOW} {
        .line {
          grid-template-rows: 44px;
        }

        .line xc-fraction {
          font-size: min(calc(16 * var(--xc-u)), 17px);
        }

        /* With "Too high to play" under it, the size is as high as the line at most */
        .line .size {
          --xc-text-l: min(calc(17 * var(--xc-u)), 21px);
          --xc-text-s: min(calc(13 * var(--xc-u)), 17px);
        }
      }

      /* Hidden only from the eye: a menu that closes while the keyboard is open returns the focus to its button */
      @container app ${ONLY_BOX} {
        .keyboard {
          ${VISUALLY_HIDDEN}
        }
      }
    `,
  ];

  /** Reduced. Its numbers can be longer than those that can be typed. */
  @property({ attribute: false }) ratio: Ratio | undefined;
  /** What is shown while there is no ratio. */
  @property() missing = '';
  @property() label = 'Result';
  /** The tabs that the menu offers to send the ratio to. */
  @property({ attribute: false }) targets: readonly TabId[] = [];

  /** Whether nothing is announced for the change that brought the current value, because the parent does it. */
  @property({ type: Boolean, attribute: 'quiet' }) isQuiet = false;

  @consume({ context: settingsContext, subscribe: true })
  @state()
  private _settings!: Settings;

  @consume({ context: keyboardContext, subscribe: true })
  @state()
  private _isKeyboardOpen = false;

  @query('xc-size-button') private readonly _sizeButton!: XcSizeButton;
  @query('xc-ratio-sheet') private readonly _menu!: XcRatioSheet;

  readonly #spoken = new SpokenText(this);

  readonly #openMenu = (event: Event): void => this._menu.show(event.currentTarget as HTMLElement);

  /** The size button plays, so that it shows and stops the sound after the menu has closed. */
  readonly #onMenuPlay = (event: XcRatioSheetPlay): void => {
    event.stopPropagation();
    this._sizeButton.play(event.detail.mode);
  };

  override willUpdate(changed: PropertyValues<this>): void {
    const { ratio, label } = this;
    const text =
      ratio === undefined ? '' : `${label} ${speakRatio(ratio)}, ${speakSize(centsOf(ratio), this._settings.unit)}`;
    if (this.isQuiet && (changed.has('ratio') || changed.has('isQuiet'))) {
      this.#spoken.skip(text);
    } else {
      this.#spoken.follow(text);
    }
  }

  /** The parts that both forms have stay the same elements, so that the sound and the focus stay when they change. */
  #renderRatio(ratio: Ratio): TemplateResult {
    const cents = centsOf(ratio);
    return html`
      ${this._isKeyboardOpen ? renderFraction(ratio) : renderNumbers(ratio, cents)}
      <div class="size"><xc-size-button .cents=${cents} name=${speakRatio(ratio)}></xc-size-button></div>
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
      <xc-ratio-sheet .ratio=${ratio} .targets=${this.targets} @xc-play=${this.#onMenuPlay}></xc-ratio-sheet>
    `;
  }

  override render() {
    return html`
      <div class=${classMap({ container: true, keyboard: this._isKeyboardOpen })} role="group" aria-label=${this.label}>
        <div class=${classMap({ result: true, line: this._isKeyboardOpen })}>
          <span class="equals" aria-hidden="true">=</span>
          ${this.ratio === undefined ? html`<p class="missing">${this.missing}</p>` : this.#renderRatio(this.ratio)}
        </div>
        <span class="spoken" aria-live="polite">${this.#spoken.current}</span>
      </div>
    `;
  }
}

function renderFraction({ numerator, denominator }: Ratio): TemplateResult {
  return html`<xc-fraction .value=${{ numerator: `${numerator}`, denominator: `${denominator}` }}></xc-fraction>`;
}

function renderNumbers(ratio: Ratio, cents: number): TemplateResult {
  const { numerator, denominator } = ratio;
  const digits = `${numerator > denominator ? numerator : denominator}`.length;
  return html`
    <div class="frame"></div>
    <div class="number numerator" aria-hidden="true" style="--digits: ${digits}">
      <span>${formatLongInteger(numerator)}</span>
    </div>
    <xc-ruler .cents=${cents}></xc-ruler>
    <div class="number denominator" aria-hidden="true" style="--digits: ${digits}">
      <span>${formatLongInteger(denominator)}</span>
    </div>
    <span class="spoken">${speakRatio(ratio)}</span>
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-result-ratio': XcResultRatio;
  }
}
