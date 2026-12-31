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

import { html, LitElement } from 'lit';
import { customElement, query } from 'lit/decorators.js';
import { baseStyles, linkStyles, sectionStyles } from './styles.ts';
import './xc-icon.ts';
import './xc-sheet.ts';
import type { XcSheet } from './xc-sheet.ts';

/** What the screen doesn't explain itself, and a link to the user guide. */
@customElement('xc-help-sheet')
export class XcHelpSheet extends LitElement {
  static override styles = [baseStyles, linkStyles, sectionStyles];

  @query('xc-sheet') private readonly _sheet!: XcSheet;

  show(opener: HTMLElement, place?: DOMRect): void {
    this._sheet.show(opener, place);
  }

  close(): void {
    this._sheet.close();
  }

  override render() {
    return html`
      <xc-sheet heading="Help">
        <section>
          <h3>The ruler</h3>
          <p>
            The bar of a fraction is a ruler from 1/1 to 2/1, and the needle shows where the ratio is. In cents, the
            marks are the harmonics 8 to 16. In an EDO, they are its steps, if there is room for them.
          </p>
          <p>If the ratio is outside this octave, the needle stays at the end and points outward.</p>
          <p>
            In the list of To Ratio, the middle of the ruler is the size you are looking for, and the needle shows how
            far off the ratio is.
          </p>
        </section>
        <section>
          <a
            class="external"
            href="https://github.com/calinburloiu/xenharmonic-calculator#what-it-does"
            target="_blank"
            rel="noreferrer"
            >User guide<xc-icon name="external"></xc-icon
          ></a>
        </section>
      </xc-sheet>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-help-sheet': XcHelpSheet;
  }
}
