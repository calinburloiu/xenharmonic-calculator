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
import { css, html, LitElement } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { keyboardContext } from './contexts.ts';
import { emit } from './emit.ts';
import { ignoreHeldEnter } from './held-enter.ts';
import { isKeyboardInUse } from './last-input.ts';
import { baseStyles, LOW, VERY_LOW, WIDE } from './styles.ts';
import './xc-icon.ts';

/** In milliseconds, as long as systems usually allow between the two clicks. */
export const DOUBLE_CLICK = 500;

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
        grid-template: var(--xc-visible-height, 100%) / minmax(0, 1fr); /* above the on-screen keyboard */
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
        overflow-wrap: anywhere;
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

      :host([tall]) section {
        height: calc(100% - var(--xc-safe-top) - 8px);
        padding-bottom: 0;
      }

      :host([tall]) .content {
        grid-template-rows: minmax(0, 1fr);
        align-content: stretch;
        overflow: clip;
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

        :host([tall]) section {
          height: 100%;
          padding-bottom: 8px;
        }
      }

      @container app ${LOW} {
        section {
          max-height: calc(100% - 16px);
        }
      }

      /* Close is beside the content, and the heading is only for screen readers */
      @container app ${VERY_LOW} {
        .keyboard {
          grid-template: minmax(0, 1fr) / minmax(0, 1fr) auto;
          gap: 8px;
          max-height: calc(100% - var(--xc-safe-top));
          padding-block: 6px; /* as far as the scroller reaches over the content */
        }

        .keyboard header {
          grid-area: 1 / 2;
          align-self: start;
          min-height: 0;
        }

        .keyboard h2 {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
        }

        .keyboard .content {
          grid-area: 1 / 1;
        }

        :host([tall]) .keyboard {
          width: 100%;
          height: 100%;
          padding: 6px max(16px, var(--xc-safe-right)) 0 max(16px, var(--xc-safe-left));
          border-radius: 0;
        }
      }
    `,
  ];

  @property() heading = '';
  /** As tall as the screen allows, whatever is in it. Then the content doesn't scroll as a whole, only parts of it. */
  @property({ type: Boolean, reflect: true }) tall = false;

  @consume({ context: keyboardContext, subscribe: true })
  @state()
  private _isKeyboardOpen = false;

  @query('header button') private readonly _closeButton!: HTMLButtonElement;
  @query('dialog') private readonly _dialog!: HTMLDialogElement;
  @query('.content') private readonly _content!: HTMLElement;

  /** Only while the sheet is open. */
  #opener: HTMLElement | undefined;
  #shownAt = 0;
  #isPressedOutside = false;

  constructor() {
    super();
    this.addEventListener('click', this.#ignoreDoubleClick, { capture: true });
  }

  /** The focus returns to `opener`. */
  show(opener: HTMLElement): void {
    this.#opener = opener;
    // WebKit always shows the focus that a dialog moves. So don't let it return the focus, and focus Close once more
    opener.blur();
    this._dialog.showModal();
    this._content.scrollTop = 0; // browsers bring back the old position; before showModal() this would do nothing
    this._closeButton.blur();
    this._closeButton.focus({ focusVisible: isKeyboardInUse() });
    this.#shownAt = performance.now();
    emit(this, 'xc-sheet-open');
  }

  /** Does nothing if the sheet is closed. The focus is back on `opener` afterwards, so the caller can move it on. */
  close(): void {
    this._dialog.close();
    this.#onClose(); // the event of the dialog comes later, maybe after the focus has moved on
  }

  /** Comes after every way to close, Escape included, and twice after `close()`. */
  readonly #onClose = (): void => {
    const opener = this.#opener;
    if (opener === undefined || this._dialog.open) {
      return; // reported already, and maybe shown again since then
    }
    this.#opener = undefined;
    opener.focus({ focusVisible: isKeyboardInUse() });
    emit(this, 'xc-sheet-close');
  };

  /** The second click of a double click on `opener` lands on the dialog, or on what the sheet has in that place. */
  readonly #ignoreDoubleClick = (event: MouseEvent): void => {
    const isByKeyboard = event.detail === 0; // the place then means nothing
    if (this.#opener === undefined || isByKeyboard || performance.now() - this.#shownAt >= DOUBLE_CLICK) {
      return;
    }
    const { left, right, top, bottom } = this.#opener.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    if (x >= left && x <= right && y >= top && y <= bottom) {
      event.stopPropagation();
    }
  };

  readonly #onPointerDown = (event: Event): void => {
    this.#isPressedOutside = event.target === this._dialog;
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
        @keydown=${ignoreHeldEnter}
        @pointerdown=${this.#onPointerDown}
        @click=${this.#onClick}
      >
        <section class=${classMap({ keyboard: this._isKeyboardOpen })}>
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
