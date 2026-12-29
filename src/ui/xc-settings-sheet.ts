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
import { customElement, query } from 'lit/decorators.js';
import { version } from '../../package.json';
import { baseStyles, linkStyles } from './styles.ts';
import './xc-icon.ts';
import './xc-sheet.ts';
import type { XcSheet } from './xc-sheet.ts';

/** The settings. At their end is what the app has to say about itself, with the credits that the names need (NAME-5). */
@customElement('xc-settings-sheet')
export class XcSettingsSheet extends LitElement {
  static override styles = [
    baseStyles,
    linkStyles,
    css`
      section {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        justify-items: start;
        gap: 8px;
      }

      h3,
      p {
        margin: 0;
      }

      h3 {
        font-size: var(--xc-text-m);
        font-weight: 600;
      }

      .version {
        color: var(--xc-ink-2);
      }
    `,
  ];

  @query('xc-sheet') private readonly _sheet!: XcSheet;

  show(opener: HTMLElement): void {
    this._sheet.show(opener);
  }

  close(): void {
    this._sheet.close();
  }

  override render() {
    return html`
      <xc-sheet heading="Settings">
        <section>
          <h3>About</h3>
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
          <p class="version">
            Version ${version}. The code is under the Apache License 2.0. The typeface, Archivo, is under the SIL Open
            Font License 1.1.
          </p>
          <a
            class="external"
            href="https://github.com/calinburloiu/xenharmonic-calculator"
            target="_blank"
            rel="noreferrer"
            >Source code<xc-icon name="external"></xc-icon
          ></a>
        </section>
      </xc-sheet>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-settings-sheet': XcSettingsSheet;
  }
}
