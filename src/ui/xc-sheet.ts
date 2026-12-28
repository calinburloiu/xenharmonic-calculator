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

import { css, html, LitElement } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import { emit } from './emit.ts';
import { baseStyles, LOW, WIDE } from './styles.ts';
import './xc-icon.ts';

/**
 * A modal sheet: at the bottom, or in the middle where the app is wide. Fires `xc-sheet-open`, and `xc-sheet-close`
 * however it was closed.
 */
@customElement('xc-sheet')
export class XcSheet extends LitElement {
  static override styles = [
    baseStyles,
    css`
      /* The dialog is as large as the window and darkens it: older browsers have no tokens in ::backdrop */
      dialog {
        width: 100%;
        max-width: none;
        height: 100%;
        max-height: none;
        padding: 0;
        border: 0;
        overflow: clip; /* unlike "hidden", never scrolled, not even by the focus on a sheet that still slides in */
        background: var(--xc-scrim);
        color: var(--xc-ink);
      }

      dialog[open] {
        display: grid;
        grid-template: minmax(0, 1fr) / minmax(0, 1fr);
        align-items: end;
      }

      dialog::backdrop {
        background: none;
      }

      section {
        display: grid;
        grid-template-rows: auto minmax(0, 1fr);
        max-height: calc(100% - var(--xc-safe-top) - 8px);
        padding: 8px max(16px, var(--xc-safe-right)) calc(var(--xc-safe-bottom) + 16px) max(16px, var(--xc-safe-left));
        border-radius: var(--xc-r-sheet) var(--xc-r-sheet) 0 0;
        background: var(--xc-ground);
      }

      header {
        position: relative; /* over the margin of the content */
        z-index: 1;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        min-height: 48px;
      }

      h2 {
        margin: 0;
        font-size: var(--xc-text-xl);
        font-weight: 600;
        line-height: 1.35;
      }

      header button {
        display: grid;
        flex: none;
        place-items: center;
        width: var(--xc-touch);
        height: var(--xc-touch);
      }

      /* The margin gives room to the focus rings, which the scroller would cut off */
      .content {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        align-content: start;
        gap: 16px;
        margin: -6px;
        padding: 6px;
        overflow: auto;
      }

      @media (prefers-reduced-motion: no-preference) {
        section {
          animation: slide-in 200ms ease-out;
        }
      }

      @keyframes slide-in {
        from {
          transform: translateY(100%);
        }
      }

      @container app ${WIDE} {
        dialog[open] {
          place-items: center;
        }

        section {
          width: 440px;
          max-height: min(720px, 100% - 48px);
          padding: 8px 16px 16px;
          border-radius: var(--xc-r-sheet);
        }
      }

      @container app ${LOW} {
        section {
          max-height: calc(100% - 16px);
        }
      }
    `,
  ];

  @property() heading = '';

  @query('header button') private readonly _closeButton!: HTMLButtonElement;
  @query('dialog') private readonly _dialog!: HTMLDialogElement;

  #opener: HTMLElement | undefined;
  #isPressedOutside = false;
  /** Whether the keyboard was used last, and not a tap or the mouse. */
  #isFocusShown = false;

  /** The focus returns to `opener`. */
  show(opener: HTMLElement): void {
    this.#opener = opener;
    // Whether the browser would show the focus now: after a key it does, after a tap it doesn't
    opener.blur();
    opener.focus();
    this.#isFocusShown = opener.matches(':focus-visible');
    // WebKit always shows the focus that a dialog moves. So don't let it return the focus, and focus Close once more
    opener.blur();
    this._dialog.showModal();
    if (!this.#isFocusShown) {
      this._closeButton.blur();
      this._closeButton.focus({ focusVisible: false });
    }
    emit(this, 'xc-sheet-open');
  }

  /** Does nothing if the sheet is closed. */
  close(): void {
    this._dialog.close();
  }

  /** Comes after every way to close, Escape included. */
  readonly #onClose = (): void => {
    this.#opener?.focus(this.#isFocusShown ? {} : { focusVisible: false }); // engines guess differently here
    this.#opener = undefined;
    emit(this, 'xc-sheet-close');
  };

  readonly #onPointerDown = (event: Event): void => {
    this.#isPressedOutside = event.target === this._dialog;
    this.#isFocusShown = false;
  };

  /** Also for `cancel`, which is Escape, because after a tap the key may go to the page instead of the dialog. */
  readonly #onKeyDown = (): void => {
    this.#isFocusShown = true;
  };

  /** Selecting text with the mouse may end outside, and then the target of the click is the dialog, too. */
  readonly #onClick = (event: Event): void => {
    if (this.#isPressedOutside && event.target === this._dialog) {
      this.close();
    }
  };

  override render() {
    return html`
      <dialog
        aria-labelledby="heading"
        @close=${this.#onClose}
        @cancel=${this.#onKeyDown}
        @keydown=${this.#onKeyDown}
        @pointerdown=${this.#onPointerDown}
        @click=${this.#onClick}
      >
        <section>
          <header>
            <h2 id="heading">${this.heading}</h2>
            <button type="button" aria-label="Close" @click=${() => this.close()}>
              <xc-icon name="close"></xc-icon>
            </button>
          </header>
          <div class="content"><slot></slot></div>
        </section>
      </dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-sheet': XcSheet;
  }
}
