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
import { formatShortInteger, speakInteger } from '../core/format.ts';
import { parseInteger, type RatioText } from '../core/input.ts';
import { baseStyles } from './styles.ts';

const MISSING = '?';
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
        border-bottom: 2px solid;
      }

      .number {
        padding: 1px 3px 0;
      }

      .long {
        font-stretch: 75%;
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

  override render() {
    const numbers = [this.value.numerator, this.value.denominator].map(integerOf);
    const isLong = numbers.some((n) => n !== undefined && n.toString().length >= MIN_LONG_DIGITS);
    const classes = classMap({ number: true, long: isLong });
    return html`${numbers.map(
        (n) =>
          html`<span class=${classes} aria-hidden="true">${n === undefined ? MISSING : formatShortInteger(n)}</span>`,
      )}<span class="spoken">${numbers.map((n) => (n === undefined ? MISSING : speakInteger(n))).join('/')}</span>`;
  }
}

/** Results may be longer than what can be typed. */
function integerOf(text: string): bigint | undefined {
  const parsed = parseInteger(text);
  if (parsed.ok) {
    return parsed.value;
  }
  return parsed.error === 'tooLong' ? BigInt(text) : undefined;
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-fraction': XcFraction;
  }
}
