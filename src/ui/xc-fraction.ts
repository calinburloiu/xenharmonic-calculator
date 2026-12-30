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
import { customElement, property } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { formatShortInteger, formatTyped, speakRatioText } from '../core/format.ts';
import type { RatioText } from '../core/input.ts';
import { baseStyles } from './styles.ts';

/** From here on, both numbers are narrower. */
const MIN_LONG_DIGITS = 6;

/** A small fraction that can't be edited. It shows `?` for a number that is missing or wrong. */
@customElement('xc-fraction')
export class XcFraction extends LitElement {
  static override styles = [
    baseStyles,
    css`
      :host {
        display: inline-grid;
        position: relative;
        min-width: 26px;
        font-size: calc(18 * var(--xc-u));
        font-weight: 600;
        line-height: 1.15;
        text-align: center;
        white-space: nowrap;
      }

      .number:first-child {
        padding: 0 3px 1px;
        border-bottom: 2px solid var(--xc-ink);
      }

      .number {
        padding: 1px 3px 0;
      }

      .long {
        font-stretch: 75%;
      }

      .light {
        color: var(--xc-ink-2);
        font-weight: 400;
      }

      .stressed {
        font-weight: 700;
      }

      .spoken {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
    `,
  ];

  @property({ attribute: false }) value!: RatioText;
  /** This number is bolder, and another one lighter. */
  @property({ attribute: false }) stressed: bigint | undefined;

  override render() {
    const { numerator, denominator } = this.value;
    const numbers = [numerator, denominator];
    const isLong = numbers.some((text) => formatTyped(text, String).length >= MIN_LONG_DIGITS);
    const classesOf = (text: string) => {
      const isStressed = this.stressed !== undefined && text === `${this.stressed}`;
      const isLight = this.stressed !== undefined && !isStressed;
      return classMap({ number: true, long: isLong, light: isLight, stressed: isStressed });
    };
    return html`${numbers.map(
        (text) =>
          html`<span class=${classesOf(text)} aria-hidden="true">${formatTyped(text, formatShortInteger)}</span>`,
      )}<span class="spoken">${speakRatioText(this.value)}</span>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-fraction': XcFraction;
  }
}
