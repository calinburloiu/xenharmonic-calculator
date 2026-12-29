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

import { css, html, LitElement, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { factorize, type Factorization } from '../core/factorization.ts';
import { formatInteger, speakInteger } from '../core/format.ts';
import type { Ratio } from '../core/ratio.ts';
import { baseStyles, VISUALLY_HIDDEN } from './styles.ts';

/** The prime factors of the numerator and of the denominator. The ratio isn't reduced for it. */
@customElement('xc-factorization')
export class XcFactorization extends LitElement {
  static override styles = [
    baseStyles,
    css`
      :host {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 4px;
      }

      h2,
      h3,
      p {
        margin: 0;
      }

      h2,
      h3 {
        font-size: var(--xc-text-m);
        font-weight: 600;
      }

      p {
        position: relative; /* for .spoken */
        font-size: var(--xc-text-l);
      }

      sup {
        margin-left: 1px;
        font-size: 0.68em;
        line-height: 0;
        vertical-align: 0.5em;
      }

      .spoken {
        ${VISUALLY_HIDDEN}
      }
    `,
  ];

  @property({ attribute: false }) ratio!: Ratio;
  /** The level of its heading. */
  @property({ type: Number }) level: 2 | 3 = 2;

  override render() {
    return html`
      ${this.level === 2 ? html`<h2>Prime factors</h2>` : html`<h3>Prime factors</h3>`}
      ${[this.ratio.numerator, this.ratio.denominator].map(renderLine)}
    `;
  }
}

/** One text for the eye, and one for screen readers, which don't read powers and long numbers well. */
function renderLine(n: bigint): TemplateResult {
  const factorization = factorize(n);
  const shown = partsOf(n, factorization, formatInteger, (base, exponent) => html`${base}<sup>${exponent}</sup>`);
  const spoken =
    n === factorization.rest
      ? `${speakInteger(n)} (not factored)` // not "60-digit number = 60-digit number"
      : partsOf(n, factorization, speakInteger, (base, exponent) => `${base} to the power of ${exponent}`);
  return html`<p><span aria-hidden="true">${shown}</span><span class="spoken">${spoken}</span></p>`;
}

/** The parts of a line, such as "45 = 3² · 5". */
function partsOf<T>(
  n: bigint,
  { factors, rest }: Factorization,
  format: (n: bigint) => string,
  formatPower: (base: string, exponent: number) => T,
): readonly (T | string)[] {
  const number = format(n);
  if (n === 1n) {
    return [`${number} has no prime factors`];
  }
  if (n === factors[0]?.prime) {
    return [`${number} is prime`];
  }
  const parts = factors.map(({ prime, exponent }) =>
    exponent === 1 ? format(prime) : formatPower(format(prime), exponent),
  );
  if (rest !== undefined) {
    parts.push(`${format(rest)} (not factored)`);
  }
  return [`${number} = `, ...parts.flatMap((part, i) => (i === 0 ? [part] : [' · ', part]))];
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-factorization': XcFactorization;
  }
}
