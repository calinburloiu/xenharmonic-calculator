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
import { factorizeRatio, type Factorization, type RatioFactorization } from '../core/factorization.ts';
import type { Ratio } from '../core/ratio.ts';
import { powerStyles, renderFactors, speakFactors } from './prime-factors.ts';
import { baseStyles, VISUALLY_HIDDEN } from './styles.ts';

/** The prime factors of the numerator and of the denominator. The ratio isn't reduced for it. */
@customElement('xc-factorization')
export class XcFactorization extends LitElement {
  static override styles = [
    baseStyles,
    powerStyles,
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

      .spoken {
        ${VISUALLY_HIDDEN}
      }
    `,
  ];

  @property({ attribute: false }) ratio!: Ratio;
  /** Those of the ratio, if they are known already: finding them takes too long for a large power. */
  @property({ attribute: false }) factors: RatioFactorization | undefined;
  /** The level of its heading. */
  @property({ type: Number }) level: 2 | 3 = 2;

  override render() {
    const { numerator, denominator } = this.ratio;
    const factors = this.factors ?? factorizeRatio(this.ratio);
    return html`
      ${this.level === 2 ? html`<h2>Prime factors</h2>` : html`<h3>Prime factors</h3>`}
      ${renderLine(numerator, factors.numerator)}${renderLine(denominator, factors.denominator)}
    `;
  }
}

/** One text for the eye, and one for screen readers, which don't read powers and long numbers well. */
function renderLine(n: bigint, factorization: Factorization): TemplateResult {
  return html`
    <p>
      <span aria-hidden="true">${renderFactors(n, factorization)}</span
      ><span class="spoken">${speakFactors(n, factorization)}</span>
    </p>
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-factorization': XcFactorization;
  }
}
