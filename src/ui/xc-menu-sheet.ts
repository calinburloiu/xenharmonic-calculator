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

import { html, LitElement } from 'lit';
import { customElement, query } from 'lit/decorators.js';
import { emit } from './emit.ts';
import { baseStyles, listStyles } from './styles.ts';
import './xc-sheet.ts';
import type { XcSheet } from './xc-sheet.ts';

export type MenuItem = 'settings' | 'help' | 'about' | 'licenses';
/** Comes from the row itself, so that the parent finds its place. */
export type XcMenuSheetChoose = CustomEvent<{ readonly value: MenuItem }>;

const ITEMS: readonly (readonly [item: MenuItem, name: string])[] = [
  ['settings', 'Settings'],
  ['help', 'Help'],
  ['about', 'About'],
  ['licenses', 'Credits and licenses'],
];

/** The menu of the app. The parent opens what is chosen in its place. */
@customElement('xc-menu-sheet')
export class XcMenuSheet extends LitElement {
  static override styles = [baseStyles, listStyles];

  @query('xc-sheet') private readonly _sheet!: XcSheet;

  show(opener: HTMLElement, place?: DOMRect): void {
    this._sheet.show(opener, place);
  }

  close(): void {
    this._sheet.close();
  }

  override render() {
    return html`
      <xc-sheet heading="Menu">
        <ul role="list">
          ${ITEMS.map(
            ([value, name]) => html`
              <li>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  @click=${(event: Event) => emit(event.currentTarget!, 'xc-choose', { value })}
                >
                  ${name}
                </button>
              </li>
            `,
          )}
        </ul>
      </xc-sheet>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-menu-sheet': XcMenuSheet;
  }
}
