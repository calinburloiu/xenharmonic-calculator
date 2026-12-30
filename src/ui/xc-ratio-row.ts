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
import { customElement, property, query } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { formatSignedCents, speakRatio, speakRatioText, speakSignedCents } from '../core/format.ts';
import { parseRatioText, type RatioText } from '../core/input.ts';
import { centsOf } from '../core/interval-size.ts';
import type { PlayRequest } from '../platform/ports.ts';
import { emit } from './emit.ts';
import { ignoreHeldEnter } from './held-enter.ts';
import { baseStyles } from './styles.ts';
import { SwipeToRemove } from './swipe.ts';
import './xc-fraction.ts';
import './xc-icon.ts';
import './xc-ruler.ts';
import './xc-size-button.ts';
import type { XcSizeButton } from './xc-size-button.ts';

/** From here on, the fraction is smaller in a narrow list. */
const MIN_LONG_DIGITS = 8;

/**
 * A ratio on one line of a list: a candidate with its error, or a ratio of a chord, which may be unfinished. Both have a
 * ruler and the size, which plays them. The rest of the line is a button that asks to open the row with `xc-toggle`.
 * While it is open, it shows its slot below the line.
 */
@customElement('xc-ratio-row')
export class XcRatioRow extends LitElement {
  static override styles = [
    baseStyles,
    css`
      :host {
        display: block;
        position: relative; /* for .area */
      }

      :host([open]) .row {
        background: var(--xc-surface);
      }

      /* Up and down is a scroll, sideways a swipe */
      .swipeable {
        touch-action: pan-y pinch-zoom;
      }

      /* Beside a swiped row, and cut off where the list ends. Around .remove, because the list would otherwise scroll
         sideways */
      .area {
        position: absolute;
        inset: 0;
        overflow: hidden;
        pointer-events: none;
      }

      .remove {
        height: 100%;
        background: var(--xc-control);
      }

      .far {
        background: var(--xc-error);
        color: var(--xc-on-accent);
      }

      .label {
        display: flex;
        align-items: center;
        gap: 8px;
        padding-left: 16px;
        font-size: var(--xc-text-m);
        font-weight: 600;
      }

      .sliding {
        transition: transform 150ms;
      }

      /* xc-size-button follows its width, too */
      .container {
        container: row / inline-size;
      }

      /* Where there is no room for all, the size breaks into more lines */
      .line {
        display: grid;
        grid-template-columns: minmax(min-content, 1fr) auto;
        align-items: center;
      }

      .main {
        display: grid;
        grid-template-columns: 20px max-content minmax(min-content, 1fr);
        align-items: center;
        gap: 10px;
        min-height: 60px;
        padding-left: 4px;
        scroll-margin-top: 6px; /* its focus ring */
      }

      @container row (width < 360px) {
        .main {
          gap: 8px;
        }
      }

      /* Beside the scroll bar of a computer */
      @container row (width < 288px) {
        .main {
          gap: 6px;
          padding-left: 2px;
        }
      }

      .main xc-icon {
        color: var(--xc-ink-2);
      }

      :host([open]) .main xc-icon {
        transform: rotate(180deg);
      }

      @media (prefers-reduced-motion: no-preference) {
        .main xc-icon {
          transition: transform 150ms;
        }
      }

      /* Not in the columns of .main: with minmax(44px, auto), a wider fraction wouldn't count, and the size wouldn't break */
      .fraction {
        display: grid;
        justify-items: center;
        min-width: 44px;
      }

      xc-fraction {
        font-size: min(calc(18 * var(--xc-u)), 6.25cqi);
      }

      /* As wide as a number gets, or almost: cut in the middle, it has 8 digits. Some px of the line stay free, because
         other systems draw the font a little wider than a Mac */
      .long {
        font-size: min(calc(18 * var(--xc-u)), 5.6cqi);
      }

      @container row (width < 360px) {
        .long {
          font-size: min(16.5px, 5.2cqi);
        }
      }

      @container row (width < 288px) {
        .long {
          font-size: 4.8cqi;
        }
      }

      .meter {
        display: grid;
        gap: 1px;
        min-width: 60px;
      }

      xc-ruler {
        height: 14px;
        margin: 0 6px;
      }

      .error {
        font-size: min(var(--xc-text-m), 5.5cqi);
        font-weight: 600;
        text-align: center;
        white-space: nowrap;
      }
    `,
  ];

  @property({ attribute: false }) value!: RatioText;
  /** In cents, as the tolerance, which is the largest one that the ruler shows. Without it, the ruler is an octave. */
  @property({ type: Number }) error: number | undefined;
  @property({ type: Number }) tolerance: number | undefined;
  @property({ type: Boolean, reflect: true }) open = false;
  /** Swiping its line to the left asks to remove it, with `xc-remove`. */
  @property({ type: Boolean }) removable = false;

  @query('.line') private readonly _line!: HTMLElement;
  @query('.main') private readonly _opener!: HTMLButtonElement;
  @query('xc-size-button') private readonly _sizeButton!: XcSizeButton | null;

  readonly #swipe = new SwipeToRemove(this, () => emit(this, 'xc-remove'));

  /** The focus goes to the first control. */
  override focus(options?: FocusOptions): void {
    this._opener.focus(options);
  }

  /** Scrolls to the row as far as there is room, its line first: the row may be higher than the visible part. */
  show(): void {
    this.scrollIntoView({ block: 'nearest' });
    this._opener.scrollIntoView({ block: 'nearest' });
  }

  /** For the menu of the ratio, which closes: the size button shows and stops the sound. */
  play(mode: PlayRequest['mode']): void {
    this._sizeButton?.play(mode);
  }

  /** From the button itself, so that the parent knows its place. */
  readonly #toggle = (event: Event): void => emit(event.currentTarget!, 'xc-toggle');

  /** Keeps the focus in the box, so that the on-screen keyboard stays open. */
  readonly #keepFocus = (event: Event): void => event.preventDefault();

  #nameOf(isFinished: boolean): string {
    const name = speakRatioText(this.value);
    if (!isFinished) {
      return `${name}, unfinished`;
    }
    return this.error === undefined ? name : `${name}, error ${speakSignedCents(this.error)}`;
  }

  #renderMeter(cents: number): TemplateResult {
    return html`
      <span class="meter">
        <xc-ruler .cents=${cents} .error=${this.error} .tolerance=${this.tolerance}></xc-ruler>
        ${this.error === undefined ? nothing : html`<span class="error">${formatSignedCents(this.error)}</span>`}
      </span>
    `;
  }

  /** What comes in at the right of a swiped row. */
  #renderArea(shift: number): TemplateResult {
    const { isFar, isSliding } = this.#swipe;
    return html`
      <div class="area" aria-hidden="true">
        <div
          class=${classMap({ remove: true, far: isFar, sliding: isSliding })}
          style="transform: translateX(calc(100% - ${shift}px))"
        >
          <div class="label" style="height: ${this._line.offsetHeight}px"><xc-icon name="bin"></xc-icon>Remove</div>
        </div>
      </div>
    `;
  }

  override render() {
    const { shift, isSliding, isZoomed } = this.#swipe;
    const ratio = parseRatioText(this.value);
    const cents = ratio.ok ? centsOf(ratio.value) : undefined;
    const isLong = Object.values(this.value).some((text: string) => text.trim().length >= MIN_LONG_DIGITS);
    return html`
      <div
        class=${classMap({ row: true, sliding: isSliding })}
        style=${shift === undefined ? nothing : `transform: translateX(${-shift}px)`}
      >
        <div class="container">
          <div
            class=${classMap({ line: true, swipeable: this.removable && !isZoomed })}
            @pointerdown=${this.removable ? this.#swipe.onPointerDown : nothing}
            @click=${this.#swipe.clicks}
          >
            <button
              type="button"
              class="main"
              aria-label=${this.#nameOf(ratio.ok)}
              aria-expanded=${this.open}
              @mousedown=${this.#keepFocus}
              @keydown=${ignoreHeldEnter}
              @click=${this.#toggle}
            >
              <xc-icon name="chevron"></xc-icon>
              <span class="fraction"
                ><xc-fraction class=${classMap({ long: isLong })} .value=${this.value}></xc-fraction
              ></span>
              ${cents === undefined ? nothing : this.#renderMeter(cents)}
            </button>
            ${
              ratio.ok
                ? html`<xc-size-button .cents=${cents!} name=${speakRatio(ratio.value)}></xc-size-button>`
                : nothing
            }
          </div>
        </div>
        ${this.open ? html`<slot></slot>` : nothing}
      </div>
      ${shift === undefined ? nothing : this.#renderArea(shift)}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-ratio-row': XcRatioRow;
  }
}
