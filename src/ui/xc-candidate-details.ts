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
import { keyed } from 'lit/directives/keyed.js';
import { speakRatio } from '../core/format.ts';
import { formatRatio, type Ratio } from '../core/ratio.ts';
import type { TabId } from '../core/state/app-state.ts';
import { servicesContext, type Services } from './contexts.ts';
import { ignoreHeldEnter } from './held-enter.ts';
import { pressEnd } from './last-input.ts';
import { baseStyles, VISUALLY_HIDDEN } from './styles.ts';
import './xc-factorization.ts';
import './xc-icon.ts';
import './xc-interval-names.ts';
import './xc-ratio-sheet.ts';
import type { XcRatioSheet } from './xc-ratio-sheet.ts';

/** How long "Copied" is shown, in ms. */
const COPIED_FOR = 1500;

/** What the last copy has led to. */
type Feedback = { readonly isCopied: boolean } | undefined;

/** What an open candidate shows below its line. The `xc-play` of its menu is left to the parent, which has the line. */
@customElement('xc-candidate-details')
export class XcCandidateDetails extends LitElement {
  static override styles = [
    baseStyles,
    css`
      :host {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 12px;
        padding: 4px 8px 12px 34px; /* below the fraction of the row */
      }

      .buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        position: relative; /* for the status */
      }

      button {
        display: grid;
        align-items: center;
        min-height: var(--xc-touch);
        padding: 4px min(14px, 3.4cqi);
        background: var(--xc-control);
        font-weight: 600;
        line-height: 1.15;
      }

      /* Both texts have the same place, so that the button is always as wide as the wider one */
      button span {
        display: flex;
        grid-area: 1 / 1;
        align-items: center;
        justify-content: center;
        gap: 8px;
      }

      .done {
        color: var(--xc-accent);
      }

      button:not(.copied) .done,
      .copied span:not(.done) {
        visibility: hidden;
      }

      [role='status'] {
        ${VISUALLY_HIDDEN}
      }

      /* Without a row of its own, which would bring a gap */
      xc-ratio-sheet {
        position: absolute;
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
    `,
  ];

  @property({ attribute: false }) ratio!: Ratio;
  /** The tabs that the menu offers to send the ratio to. */
  @property({ attribute: false }) targets: readonly TabId[] = [];

  @consume({ context: servicesContext })
  private _services!: Services;

  @state() private _feedback: Feedback;

  @query('xc-ratio-sheet') private readonly _menu!: XcRatioSheet;
  @query('p') private readonly _error!: HTMLElement | null;

  #timer: ReturnType<typeof setTimeout> | undefined;
  /** Counts the tries: an answer of the clipboard may come after the next one. */
  #try = 0;

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.#timer);
    this.#try++;
  }

  /** What the last try has led to stays until this one has an answer. */
  readonly #copy = async (): Promise<void> => {
    clearTimeout(this.#timer);
    const current = ++this.#try;
    const isCopied = await this._services.clipboard.writeText(formatRatio(this.ratio));
    if (!isCopied) {
      await pressEnd(); // the error moves the rows below
    }
    if (current !== this.#try) {
      return;
    }
    this._feedback = { isCopied };
    if (isCopied) {
      this.#timer = setTimeout(() => (this._feedback = undefined), COPIED_FOR);
    }
  };

  /** Keeps the focus in the box: when the on-screen keyboard closes, the app scrolls to the box, away from "Copied". */
  readonly #keepFocus = (event: Event): void => event.preventDefault();

  readonly #openMenu = (event: Event): void => this._menu.show(event.currentTarget as HTMLElement);

  override updated(changed: PropertyValues): void {
    if (changed.has('_feedback')) {
      this._error?.scrollIntoView({ block: 'nearest' });
    }
  }

  override render() {
    const name = speakRatio(this.ratio);
    const isCopied = this._feedback?.isCopied === true;
    return html`
      <xc-factorization level="3" .ratio=${this.ratio}></xc-factorization>
      <xc-interval-names level="3" .ratio=${this.ratio}></xc-interval-names>
      <div class="buttons">
        <button
          type="button"
          class=${classMap({ copied: isCopied })}
          aria-label="Copy ${name}"
          @mousedown=${this.#keepFocus}
          @click=${this.#copy}
        >
          <span><xc-icon name="copy"></xc-icon>Copy</span>
          <span class="done"><xc-icon name="check"></xc-icon>Copied</span>
        </button>
        <button
          type="button"
          aria-label="Send to…, ${name}"
          aria-haspopup="dialog"
          @keydown=${ignoreHeldEnter}
          @click=${this.#openMenu}
        >
          <span>Send to…</span>
        </button>
        <span role="status">${isCopied ? 'Copied' : nothing}</span>
      </div>
      ${
        this._feedback?.isCopied === false
          ? keyed(
              this._feedback, // a new element each time, or screen readers wouldn't announce the same error again
              html`<p role="alert"><xc-icon name="warning"></xc-icon>The ratio could not be copied.</p>`,
            )
          : nothing
      }
      <xc-ratio-sheet .ratio=${this.ratio} .targets=${this.targets}></xc-ratio-sheet>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-candidate-details': XcCandidateDetails;
  }
}
