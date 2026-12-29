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
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { live } from 'lit/directives/live.js';
import { keyboardContext } from './contexts.ts';
import { emit } from './emit.ts';
import { SelectOnFocus } from './select-on-focus.ts';
import { showBox, showNewError } from './show-box.ts';
import { baseStyles, numberBoxStyles, VERY_LOW } from './styles.ts';

export type XcNumberFieldChange = CustomEvent<{ readonly value: string }>;

/** A large box for a number without steppers. The digits get smaller with their number. */
@customElement('xc-number-field')
export class XcNumberField extends LitElement {
  static override styles = [
    baseStyles,
    numberBoxStyles,
    css`
      :host {
        display: block;
      }

      .field {
        --max-size: 32px;
        --side: 12px;

        position: relative;
        height: 60px;
        border-radius: var(--xc-r-body);
        background: var(--xc-surface);
        container: number-field / inline-size;
      }

      .with-unit {
        --side: 44px;
      }

      input {
        --ring-inset: 3px;

        display: block;
        width: 100%;
        height: 100%;
        margin: 0;
        padding: 0;
        /* Not padding: a long number that is scrolled would show through under the unit */
        border: solid transparent;
        border-width: 0 var(--side);
        border-radius: var(--xc-r-body);
        font-size: clamp(20px, calc((100cqi - 2 * var(--side)) / (var(--characters) * 0.58)), var(--max-size));
      }

      .unit {
        position: absolute;
        inset-block: 0;
        right: 0;
        display: grid;
        place-items: center;
        width: var(--side);
        color: var(--xc-ink-2);
        font-size: 24px;
        font-weight: 550;
        pointer-events: none;
      }

      @container app ${VERY_LOW} {
        .keyboard {
          --max-size: 28px;

          height: 44px;
        }
      }
    `,
  ];

  @property() value = '';
  @property() label = '';
  @property() mode: 'numeric' | 'decimal' = 'numeric';
  /** Shown in the box, after the number. The label says it to screen readers. */
  @property() unit = '';
  /** Only for screen readers: whoever uses the field shows it. */
  @property() error: string | undefined;

  @consume({ context: keyboardContext, subscribe: true })
  @state()
  private _isKeyboardOpen = false;

  @query('input') private readonly _input!: HTMLInputElement;

  readonly #selection = new SelectOnFocus();
  #isErrorNew = false;

  readonly #onInput = (): void => emit(this, 'xc-change', { value: this._input.value });

  readonly #onFocus = (event: Event): void => {
    this.#selection.onFocus(event);
    showBox(this._input);
  };

  override willUpdate(changed: PropertyValues<this>): void {
    this.#isErrorNew = this.hasUpdated && changed.has('error') && changed.get('error') === undefined;
  }

  /** A new error may come outside of what is visible. One that the field has from the start changes nothing. */
  override updated(): void {
    if (this.#isErrorNew) {
      showNewError(this._input);
    }
  }

  override render() {
    const isWrong = this.error !== undefined;
    const classes = { field: true, 'with-unit': this.unit !== '', keyboard: this._isKeyboardOpen };
    return html`
      <div class=${classMap(classes)}>
        <input
          type="text"
          inputmode=${this.mode}
          autocomplete="off"
          aria-label=${this.label}
          aria-invalid=${isWrong}
          aria-describedby=${isWrong ? 'error' : nothing}
          style="--characters: ${Math.max(this.value.trim().length, 1)}"
          .value=${live(this.value)}
          @input=${this.#onInput}
          @focus=${this.#onFocus}
          @pointerdown=${this.#selection.onPointerDown}
          @mouseup=${this.#selection.onMouseUp}
        />
        ${this.unit === '' ? nothing : html`<span class="unit" aria-hidden="true">${this.unit}</span>`}
      </div>
      ${isWrong ? html`<span id="error" hidden>${this.error}</span>` : nothing}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-number-field': XcNumberField;
  }
}
