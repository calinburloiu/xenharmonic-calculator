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

import { css, html, LitElement } from 'lit';
import { customElement, query } from 'lit/decorators.js';
import { LICENSE_TEXTS } from 'virtual:licenses';
import { isKeyboardInUse } from './last-input.ts';
import { baseStyles, linkStyles, sectionStyles } from './styles.ts';
import './xc-sheet.ts';
import type { XcSheet } from './xc-sheet.ts';

/** The credits that the interval names need (NAME-5), and the licenses of the app and of all that it contains. */
@customElement('xc-licenses-sheet')
export class XcLicensesSheet extends LitElement {
  static override styles = [
    baseStyles,
    linkStyles,
    sectionStyles,
    css`
      h4,
      pre {
        margin: 0;
        font-size: var(--xc-text-s);
        overflow-wrap: anywhere;
      }

      h4 {
        margin-top: 12px;
        font-weight: 600;
      }

      pre {
        color: var(--xc-ink-2);
        font-family: inherit;
        white-space: pre-wrap;
      }
    `,
  ];

  @query('xc-sheet') private readonly _sheet!: XcSheet;

  show(opener: HTMLElement, place?: DOMRect): void {
    this._sheet.show(opener, place);
  }

  close(): void {
    this._sheet.close();
  }

  /**
   * Browsers show the middle of a block that was out of view. Without a `relatedTarget`, the user has only come back to
   * the window, and goes on reading.
   */
  readonly #onTextsFocus = ({ currentTarget, relatedTarget }: FocusEvent): void => {
    if (isKeyboardInUse() && relatedTarget !== null) {
      (currentTarget as HTMLElement).scrollIntoView({ block: 'start' });
    }
  };

  /** The block with the texts can have the focus, so that the keyboard scrolls them. */
  override render() {
    return html`
      <xc-sheet heading="Credits and licenses">
        <section>
          <h3>Xenharmonic Calculator</h3>
          <p>
            © 2026 Călin-Andrei Burloiu. The code is under the Apache License 2.0. The interval names have their own
            license, described below.
          </p>
        </section>
        <section>
          <h3>Interval names</h3>
          <p>
            Interval names come from the
            <a href="https://en.xen.wiki/w/Gallery_of_just_intervals" target="_blank" rel="noreferrer"
              >Gallery of just intervals</a
            >
            by the contributors of the Xenharmonic Wiki, under
            <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer"
              >CC BY-NC-SA 4.0</a
            >. Changed: only ratios and names were kept.
          </p>
        </section>
        <section>
          <h3>Typeface and libraries</h3>
          <p>
            The typeface, Archivo, is under the SIL Open Font License 1.1. The license texts of the typeface and the
            libraries are below.
          </p>
        </section>
        <section tabindex="0" role="region" aria-label="License texts" @focus=${this.#onTextsFocus}>
          <h3>License texts</h3>
          ${LICENSE_TEXTS.map(
            ({ libraries, text }) => html`
              <h4>${libraries.join(', ')}</h4>
              <pre>${text}</pre>
            `,
          )}
        </section>
      </xc-sheet>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-licenses-sheet': XcLicensesSheet;
  }
}
