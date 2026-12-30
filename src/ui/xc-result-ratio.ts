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
import { formatLongInteger, formatOctaves, speakMove, speakRatio, speakSize } from '../core/format.ts';
import { centsOf } from '../core/interval-size.ts';
import type { Move } from '../core/operations.ts';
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

/** From here on, the number of octaves is narrower while the on-screen keyboard is open. */
const MIN_LONG_OCTAVES = 10000;

/** Declarations for the size, with all the room that it can use: it is narrow in a container under 260 px. */
const NARROW_SIZE = css`
  --xc-beside-size: 26px;

  display: grid;
  width: min(259px, 100%);
  container: ratio / inline-size;
`;

/**
 * A calculated ratio after an equals sign, or what is missing for it. While the on-screen keyboard is open, it is one
 * line, for the bottom edge of what is visible. The slot `lead` is for a button beside the size, hidden in that line.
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
          '. numerator numerator numerator' minmax(calc(8px + 32px * 1.15), auto)
          'equals ruler ruler ruler' minmax(26px, auto)
          '. denominator denominator denominator' minmax(calc(8px + 32px * 1.15), auto)
          'lead lead size menu' auto / 28px auto minmax(0, 1fr) 48px;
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

      .lead {
        grid-area: lead;
        justify-self: start;
        margin: 8px 8px 0 0;
      }

      .size {
        grid-area: size;
        align-self: end;
        justify-content: center;
        justify-self: center;
        margin-top: 4px; /* it only gets this close to the numbers with "Too high to play" on two lines */
      }

      .menu {
        display: grid;
        grid-area: menu;
        place-items: center;
        justify-self: end;
        width: var(--xc-touch);
        height: var(--xc-touch);
        margin-top: 8px;
      }

      /* As high as the numbers would be, so that nothing below it moves */
      .missing {
        grid-area: numerator / numerator / denominator / denominator;
        margin: 0;
        color: var(--xc-ink-2);
      }

      .spoken {
        ${VISUALLY_HIDDEN}
      }

      /* Below the result, it would make what is around it scroll */
      .spoken[aria-live] {
        top: 0;
      }

      .line {
        grid-template: 'equals fraction size menu' minmax(56px, auto) / auto auto minmax(0, 1fr) auto;
        column-gap: 12px;
        padding: 0 max(16px, var(--xc-safe-right)) 0 max(16px, var(--xc-safe-left));
        background: var(--xc-surface);
      }

      /* "oct." gets a line of its own only when the size is as small as it gets: 60 px in cents, 66 px in an EDO */
      .line:where(.has-moved) {
        grid-template-areas: 'equals fraction moved size menu';
        grid-template-columns: auto auto auto minmax(60px, 1fr) auto;
      }

      .line:where(.has-moved.in-edo) {
        grid-template-columns: auto auto auto minmax(66px, 1fr) auto;
      }

      .line xc-fraction {
        grid-area: fraction;
        min-width: max-content;
      }

      .moved {
        position: relative;
        grid-area: moved;
        font-size: min(var(--xc-text-s), 15px);
        font-weight: 600;
        line-height: 1.15;
      }

      .moved .long {
        font-stretch: 75%;
      }

      .moved .part {
        display: inline-block;
        white-space: nowrap;
      }

      .line .missing {
        grid-area: fraction / fraction / menu / menu;
      }

      .line .size {
        align-self: center;
        justify-content: end;
        justify-self: end;
        margin-top: 0;
      }

      .line .menu {
        margin: 0 0 0 -12px;
      }

      /* The size is as in a narrow ratio, on two lines in an EDO, where it would not fit beside the button otherwise */
      @container result (width < 22em) {
        .size {
          ${NARROW_SIZE}
        }
      }

      /* With larger text, a long fraction would leave no room for the size. 24em are 360 px, or more with larger text */
      @container result (width < 24em) {
        .line xc-fraction {
          font-size: 18px;
        }

        .line .size {
          ${NARROW_SIZE}
        }
      }

      @container result (width < 30em) {
        .line:where(.has-moved) xc-fraction {
          font-size: 18px;
        }

        .line:where(.has-moved) .size {
          ${NARROW_SIZE}
        }
      }

      @container result (width < 360px) {
        .line:where(.has-moved) {
          column-gap: 6px;
        }

        .line:where(.has-moved) .equals {
          font-size: 26px;
        }

        .line:where(.has-moved) xc-fraction {
          font-size: 16px;
        }
      }

      /* Beside the text are the icon, a gap and a padding, and the last one only from here on */
      @container ratio (width < 136px) {
        xc-size-button {
          --xc-beside-size: 16px;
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
          --xc-text-m: min(calc(15 * var(--xc-u)), 18px); /* on two lines */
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
  /** How the ratio was brought inside an octave, if it was. */
  @property({ attribute: false }) moved: Move | undefined;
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
    const { ratio, moved, label } = this;
    const text =
      ratio === undefined
        ? ''
        : [
            `${label} ${speakRatio(ratio)}, ${speakSize(centsOf(ratio), this._settings.unit)}`,
            ...(moved === undefined ? [] : [speakMove(moved)]),
          ].join('. ');
    if (this.isQuiet && (changed.has('ratio') || changed.has('isQuiet'))) {
      this.#spoken.skip(text);
    } else {
      this.#spoken.follow(text);
    }
  }

  override render() {
    const { ratio, moved, label } = this;
    const isLine = this._isKeyboardOpen;
    const classes = classMap({
      result: true,
      line: isLine,
      'has-moved': moved !== undefined,
      'in-edo': this._settings.unit.kind === 'edo',
    });
    // The parts that both forms have stay the same elements, so that the sound and the focus stay when they change
    return html`
      <div class=${classMap({ container: true, keyboard: isLine })} role="group" aria-label=${label}>
        <div class=${classes}>
          <span class="equals" aria-hidden="true">=</span>
          ${ratio === undefined ? html`<p class="missing">${this.missing}</p>` : nothing}
          ${ratio === undefined || isLine ? nothing : renderNumbers(ratio)}
          ${ratio === undefined || !isLine ? nothing : renderFraction(ratio)}
          ${moved === undefined || !isLine ? nothing : renderMoved(moved)}
          ${isLine ? nothing : html`<div class="lead"><slot name="lead"></slot></div>`}
          ${ratio === undefined ? nothing : this.#renderControls(ratio)}
        </div>
        <span class="spoken" aria-live="polite">${this.#spoken.current}</span>
      </div>
    `;
  }

  #renderControls(ratio: Ratio): TemplateResult {
    return html`
      <div class="size"><xc-size-button .cents=${centsOf(ratio)} name=${speakRatio(ratio)}></xc-size-button></div>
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
}

/** "moved" above "−1 oct.", in which only the space before "oct." may break. */
function renderMoved(move: Move): TemplateResult {
  const parts = formatOctaves(move.octaves).split(' ');
  const isLong = Math.abs(move.octaves) >= MIN_LONG_OCTAVES;
  return html`
    <div class="moved">
      <span aria-hidden="true"
        >moved<br />${parts.map((part) => html`<span class=${classMap({ part: true, long: isLong })}>${part}</span> `)}</span
      >
      <span class="spoken">${speakMove(move)}</span>
    </div>
  `;
}

function renderFraction({ numerator, denominator }: Ratio): TemplateResult {
  return html`<xc-fraction .value=${{ numerator: `${numerator}`, denominator: `${denominator}` }}></xc-fraction>`;
}

function renderNumbers(ratio: Ratio): TemplateResult {
  const { numerator, denominator } = ratio;
  const digits = `${numerator > denominator ? numerator : denominator}`.length;
  return html`
    <div class="frame"></div>
    <div class="number numerator" aria-hidden="true" style="--digits: ${digits}">
      <span>${formatLongInteger(numerator)}</span>
    </div>
    <xc-ruler .cents=${centsOf(ratio)}></xc-ruler>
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
