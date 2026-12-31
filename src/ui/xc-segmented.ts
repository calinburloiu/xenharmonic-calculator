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

import { css, html, LitElement, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { live } from 'lit/directives/live.js';
import { emit } from './emit.ts';
import { baseStyles, FOCUS_RING } from './styles.ts';

export type XcSegmentedChange = CustomEvent<{ readonly value: string }>;

export interface SegmentedOption {
  readonly value: string;
  /** The name for screen readers. */
  readonly label: string;
  /** What is shown: a word or a symbol. */
  readonly content: string | TemplateResult;
}

/** A radio group that looks like buttons, one below the other, or `horizontal`: beside each other, for words. */
@customElement('xc-segmented')
export class XcSegmented extends LitElement {
  static override styles = [
    baseStyles,
    css`
      :host {
        display: block;
      }

      div {
        display: grid;
        gap: 2px;
        padding: 2px;
        border-radius: 12px;
        background: var(--xc-control);
      }

      .horizontal {
        grid-auto-columns: minmax(0, 1fr);
        grid-auto-flow: column;
      }

      .horizontal label {
        padding: 4px;
        font-size: var(--xc-text-m);
        line-height: 1.15;
        text-align: center;
      }

      label {
        position: relative;
        display: grid;
        place-items: center;
        min-height: var(--xc-touch);
        color: var(--xc-ink);
        font-size: var(--xc-text-xl);
        font-weight: 600;
        line-height: 1;
        touch-action: manipulation;
      }

      /* The button itself, under what is shown in it */
      input {
        position: absolute;
        inset: 0;
        width: 100%; /* inset alone doesn't stretch it on iOS */
        height: 100%;
        margin: 0;
        border: 0;
        border-radius: var(--xc-r-control);
        appearance: none;
      }

      input:checked {
        background: var(--xc-accent);
      }

      span {
        position: relative;
        pointer-events: none;
      }

      input:checked + span {
        color: var(--xc-on-accent);
      }

      .arrows input:focus {
        ${FOCUS_RING}
      }

      /* The focus ring lies over the other buttons */
      label:focus-within {
        z-index: 1;
      }

      sup {
        font-size: 0.65em;
        line-height: 0;
      }
    `,
  ];

  @property({ attribute: false }) options: readonly SegmentedOption[] = [];
  @property() value = '';
  @property() label = '';
  @property({ type: Boolean, attribute: 'horizontal' }) isHorizontal = false;

  /**
   * Whether an arrow key was used after the last tap or click. In WebKit, the radio button that an arrow key moves the
   * focus to doesn't match `:focus-visible`, and isn't scrolled to if it is partly visible.
   */
  @state() private _usesArrows = false;

  readonly #onKeyDown = ({ key }: KeyboardEvent): void => {
    if (key.startsWith('Arrow')) {
      this._usesArrows = true;
    }
  };

  readonly #onPointerDown = (): void => {
    this._usesArrows = false;
  };

  readonly #onFocus = (event: Event): void => {
    const input = event.currentTarget as HTMLElement;
    if (this._usesArrows || input.matches(':focus-visible')) {
      input.scrollIntoView({ block: 'nearest' });
    }
  };

  override render() {
    return html`
      <div
        class=${classMap({ arrows: this._usesArrows, horizontal: this.isHorizontal })}
        role="radiogroup"
        aria-label=${this.label}
        @keydown=${this.#onKeyDown}
        @pointerdown=${this.#onPointerDown}
      >
        ${this.options.map(
          ({ value, label, content }) => html`
            <label>
              <input
                type="radio"
                name="option"
                aria-label=${label}
                .checked=${live(value === this.value)}
                @change=${() => emit(this, 'xc-change', { value })}
                @focus=${this.#onFocus}
              />
              <span aria-hidden="true">${content}</span>
            </label>
          `,
        )}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-segmented': XcSegmented;
  }
}
