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

import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { live } from 'lit/directives/live.js';
import { emit } from './emit.ts';
import { showBox, showNewError } from './show-box.ts';
import { baseStyles, LOWEST, VISUALLY_HIDDEN } from './styles.ts';

export type XcTextFieldChange = CustomEvent<{ readonly value: string }>;

/**
 * A box with its label and its error, which is also the part `error`. Its slot is for what stands beside the box, such as
 * a button.
 */
@customElement('xc-text-field')
export class XcTextField extends LitElement {
  static override styles = [
    baseStyles,
    css`
      :host {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 8px;
        position: relative; /* for a hidden label */
      }

      label {
        align-self: end; /* where a field beside it has a higher one */
        font-weight: 600;
      }

      .hidden {
        ${VISUALLY_HIDDEN}
      }

      div {
        display: flex;
        gap: 8px;
      }

      input {
        flex: 1;
        min-width: 0;
        min-height: var(--xc-touch);
        margin: 0;
        padding: 0 12px;
        border: 1px solid var(--xc-line);
        border-radius: var(--xc-r-control);
        background: var(--xc-surface);
        font-size: var(--xc-text-l);
        scroll-margin: 6px; /* the focus ring */
      }

      input[aria-invalid='true'] {
        border-color: var(--xc-error);
      }

      input::placeholder {
        color: var(--xc-ink-2);
        opacity: 1;
      }

      p {
        margin: 0;
        color: var(--xc-error);
        font-weight: 600;
        scroll-margin: 6px;
      }

      /* The error takes the place of an optional label, which is then only for screen readers */
      @container app ${LOWEST} {
        .optional {
          ${VISUALLY_HIDDEN}
        }

        .optional ~ p {
          order: -1;
        }
      }
    `,
  ];

  @property() value = '';
  @property() label = '';
  @property() mode: 'numeric' | 'decimal' | 'text' = 'text';
  @property() placeholder = '';
  @property() error: string | undefined;
  /** Hides it from the eye, where a heading already says what to type. Screen readers still get it. */
  @property({ type: Boolean, attribute: 'label-hidden' }) isLabelHidden = false;

  /** In a very low app, the error takes its place. Not for fields that stand together, which need their labels. */
  @property({ type: Boolean, attribute: 'label-optional' }) isLabelOptional = false;

  @query('input') private readonly _input!: HTMLInputElement;

  /** Takes the focus. */
  select(): void {
    this._input.focus();
    this._input.select();
  }

  readonly #onInput = (): void => emit(this, 'xc-change', { value: this._input.value });

  /** WebKit leaves the box partly cut off when the focus comes with the Tab key. */
  readonly #onFocus = (): void => showBox(this._input);

  /** The error may come outside of what is visible. */
  override updated(changed: PropertyValues<this>): void {
    if (changed.has('error') && changed.get('error') === undefined) {
      showNewError(this._input);
    }
  }

  override render() {
    const isWrong = this.error !== undefined;
    return html`
      <label for="input" class=${classMap({ hidden: this.isLabelHidden, optional: this.isLabelOptional })}
        >${this.label}</label
      >
      <div>
        <input
          id="input"
          type="text"
          inputmode=${this.mode}
          autocapitalize="none"
          autocomplete="off"
          autocorrect="off"
          spellcheck="false"
          placeholder=${this.placeholder || nothing}
          aria-invalid=${isWrong}
          aria-describedby=${isWrong ? 'error' : nothing}
          .value=${live(this.value)}
          @input=${this.#onInput}
          @focus=${this.#onFocus}
        />
        <slot></slot>
      </div>
      ${isWrong ? html`<p id="error" part="error" role="alert">${this.error}</p>` : nothing}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-text-field': XcTextField;
  }
}
