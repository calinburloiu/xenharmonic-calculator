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
import { unitName } from '../core/format.ts';
import type { Settings } from '../core/state/app-state.ts';
import { settingsContext } from './contexts.ts';
import { emit } from './emit.ts';
import { ignoreHeldEnter } from './held-enter.ts';
import { baseStyles, LOW, WIDE } from './styles.ts';
import './xc-icon.ts';

/** The bar at the top. Its slot is for the tabs, which take the place of the heading where the app is wide. */
@customElement('xc-toolbar')
export class XcToolbar extends LitElement {
  static override styles = [
    baseStyles,
    css`
      header {
        display: flex;
        align-items: center;
        gap: 4px;
        min-height: calc(var(--xc-safe-top) + 52px);
        padding: calc(var(--xc-safe-top) + 4px) max(8px, var(--xc-safe-right)) 4px max(16px, var(--xc-safe-left));
      }

      h1 {
        min-width: 0;
        margin: 0;
        overflow: hidden;
        font-size: min(var(--xc-text-xl), 6.1cqi);
        font-weight: 600;
        letter-spacing: -0.01em;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      strong {
        display: none;
      }

      button {
        display: flex;
        flex: none;
        align-items: center;
        justify-content: center;
        gap: 4px;
        min-width: var(--xc-touch);
        min-height: var(--xc-touch);
        padding: 0 10px;
        font-weight: 600;
        white-space: nowrap;
      }

      .unit {
        margin-left: auto;
      }

      /* Inside the button: outside, the window would cut the ring off */
      button:focus-visible {
        outline-offset: -3px;
      }

      @container app ${WIDE} {
        header {
          gap: 8px;
          min-height: calc(var(--xc-safe-top) + 64px);
          padding-inline: max(24px, var(--xc-safe-left)) max(24px, var(--xc-safe-right));
        }

        h1 {
          position: absolute;
          width: 1px;
          height: 1px;
          clip-path: inset(50%);
        }
      }

      @container app (width >= 960px) {
        strong {
          display: block;
          margin-right: 16px;
          font-size: var(--xc-text-l);
          font-weight: 700;
          white-space: nowrap;
        }
      }

      @container app ${LOW} {
        header {
          min-height: calc(var(--xc-safe-top) + 48px);
          padding-block: calc(var(--xc-safe-top) + 2px) 2px;
        }
      }
    `,
  ];

  @property() heading = '';

  @consume({ context: settingsContext, subscribe: true })
  @state()
  private _settings!: Settings;

  @query('h1') private readonly _heading!: HTMLElement;

  /** Waits for a new `heading` first, so that a screen reader doesn't read the old one. */
  async focusHeading(): Promise<void> {
    await this.updateComplete;
    this._heading.focus();
  }

  /** Both come from the button itself, because the focus returns there when the sheet closes. */
  readonly #openUnit = (event: Event): void => emit(event.currentTarget!, 'xc-open-unit');
  readonly #openSettings = (event: Event): void => emit(event.currentTarget!, 'xc-open-settings');

  override render() {
    const unit = unitName(this._settings.unit);
    return html`
      <header>
        <strong>Xenharmonic Calculator</strong>
        <slot></slot>
        <h1 tabindex="-1">${this.heading}</h1>
        <button
          type="button"
          class="unit"
          aria-label="Interval size unit: ${unit}"
          aria-haspopup="dialog"
          @keydown=${ignoreHeldEnter}
          @click=${this.#openUnit}
        >
          ${unit}<xc-icon name="chevron"></xc-icon>
        </button>
        <button
          type="button"
          aria-label="Settings"
          aria-haspopup="dialog"
          @keydown=${ignoreHeldEnter}
          @click=${this.#openSettings}
        >
          <xc-icon name="settings"></xc-icon>
        </button>
      </header>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-toolbar': XcToolbar;
  }
}
