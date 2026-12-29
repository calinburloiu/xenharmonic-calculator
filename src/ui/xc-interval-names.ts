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
import { css, html, LitElement, nothing, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { NameMatch } from '../core/interval-names.ts';
import { formatRatio, type Ratio } from '../core/ratio.ts';
import { servicesContext, type Services } from './contexts.ts';
import { baseStyles, linkStyles } from './styles.ts';
import './xc-icon.ts';

/** The names of an interval, with a link to its page on the Xenharmonic Wiki. */
@customElement('xc-interval-names')
export class XcIntervalNames extends LitElement {
  static override styles = [
    baseStyles,
    linkStyles,
    css`
      :host {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        justify-items: start;
        gap: 4px;
        overflow-wrap: anywhere;
      }

      h2,
      h3,
      p,
      ul {
        margin: 0;
      }

      h2,
      h3 {
        font-size: var(--xc-text-m);
        font-weight: 600;
      }

      p {
        color: var(--xc-ink-2);
      }

      ul {
        display: grid;
        gap: 2px;
        padding: 0;
        list-style: none;
      }

      li:first-child {
        font-size: var(--xc-text-l);
        font-weight: 600;
      }
    `,
  ];

  @property({ attribute: false }) ratio!: Ratio;
  /** The level of its heading. */
  @property({ type: Number }) level: 2 | 3 = 2;

  @consume({ context: servicesContext })
  private _services!: Services;

  override render() {
    const { names } = this._services;
    return html`
      ${this.level === 2 ? html`<h2>Names</h2>` : html`<h3>Names</h3>`}
      ${
        names === undefined
          ? html`<p>The interval names could not be loaded. Open the app again to retry.</p>`
          : renderMatch(names.lookUp(this.ratio))
      }
    `;
  }
}

function renderMatch(match: NameMatch | undefined): TemplateResult {
  const { names = [], pageUrl } = match?.interval ?? {};
  const line =
    match === undefined || names.length === 0 ? 'No name in the Xenharmonic Wiki’s gallery.' : relationOf(match);
  return html`
    ${line === undefined ? nothing : html`<p>${line}</p>`}
    ${
      names.length === 0
        ? nothing
        : html`<ul role="list">
            ${names.map((name) => html`<li>${name}</li>`)}
          </ul>`
    }
    ${
      match === undefined || pageUrl === undefined
        ? nothing
        : html`<a class="external" href=${pageUrl} target="_blank" rel="noreferrer">
            ${formatRatio(match.interval.ratio)} on the Xenharmonic Wiki<xc-icon name="external"></xc-icon>
          </a>`
    }
  `;
}

/** How the ratio relates to the interval that has the names, or nothing if it is the same interval. */
function relationOf({ interval, octaves, descending }: NameMatch): string | undefined {
  const ratio = formatRatio(interval.ratio);
  if (descending) {
    return `${ratio}${octaves === 0 ? '' : ` and ${octaveCount(octaves)}`}, going down:`;
  }
  return octaves === 0 ? undefined : `${capitalize(octaveCount(octaves))} above ${ratio}:`;
}

function octaveCount(octaves: number): string {
  return octaves === 1 ? 'an octave' : `${octaves} octaves`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-interval-names': XcIntervalNames;
  }
}
