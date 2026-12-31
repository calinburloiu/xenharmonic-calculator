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
import { version } from '../../package.json';
import { baseStyles, linkStyles, sectionStyles } from './styles.ts';
import './xc-icon.ts';
import './xc-sheet.ts';
import type { XcSheet } from './xc-sheet.ts';

/** What the app is, its version, its copyright and license, and links to its source code and privacy policy. */
@customElement('xc-about-sheet')
export class XcAboutSheet extends LitElement {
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
      <xc-sheet heading="About">
        <section>
          <h3>Xenharmonic Calculator</h3>
          <p>A pocket calculator for composers of microtonal music: just intonation ratios, cents, EDOs and chords.</p>
          <p class="secondary">Version ${version}</p>
          <p class="secondary">© 2026 Călin-Andrei Burloiu</p>
          <p class="secondary">Open source, under the Apache License 2.0</p>
        </section>
        <section>
          <a
            class="external"
            href="https://github.com/calinburloiu/xenharmonic-calculator"
            target="_blank"
            rel="noreferrer"
            >Source code<xc-icon name="external"></xc-icon
          ></a>
          <a
            class="external"
            href="https://github.com/calinburloiu/xenharmonic-calculator/blob/main/PRIVACY.md"
            target="_blank"
            rel="noreferrer"
            >Privacy policy<xc-icon name="external"></xc-icon
          ></a>
        </section>
      </xc-sheet>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-about-sheet': XcAboutSheet;
  }
}
