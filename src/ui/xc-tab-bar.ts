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

import { css, html, LitElement, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { TabId } from '../core/state/app-state.ts';
import { baseStyles, LOW, WIDE } from './styles.ts';
import { TABS } from './tabs.ts';
import './xc-icon.ts';

/** The links to the tabs: a bar with icons, or a row of buttons where the app is wide. */
@customElement('xc-tab-bar')
export class XcTabBar extends LitElement {
  static override styles = [
    baseStyles,
    css`
      nav {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        padding: 4px max(4px, var(--xc-safe-right)) calc(var(--xc-safe-bottom) + 4px) max(4px, var(--xc-safe-left));
        border-top: 1px solid var(--xc-control);
        background: var(--xc-surface);
      }

      a {
        display: grid;
        place-content: center;
        justify-items: center;
        gap: 3px;
        min-height: 52px;
        border-radius: var(--xc-r-control);
        color: var(--xc-ink-2);
        font-size: min(var(--xc-text-xs), 3.9cqi);
        font-weight: 600;
        text-decoration: none;
        white-space: nowrap;
        touch-action: manipulation;
      }

      /* Inside the link, because the window would cut the ring off */
      a:focus-visible {
        outline-offset: -3px;
      }

      a[aria-current] {
        color: var(--xc-accent);
      }

      a[aria-current] xc-icon {
        stroke-width: 2.6;
      }

      @container app ${WIDE} {
        nav {
          display: flex;
          gap: 2px;
          padding: 0;
          border: 0;
          background: none;
        }

        a {
          min-height: var(--xc-touch);
          padding: 0 14px;
          font-size: var(--xc-text-m);
        }

        a:focus-visible {
          outline-offset: 2px;
        }

        a[aria-current] {
          background: var(--xc-accent);
          color: var(--xc-on-accent);
        }

        xc-icon {
          display: none;
        }
      }

      @container app (${WIDE} and ${LOW}) {
        a:focus-visible {
          outline-offset: -5px;
        }

        a[aria-current]:focus-visible {
          outline-color: var(--xc-on-accent);
        }
      }
    `,
  ];

  @property() current: TabId = 'from';

  override render() {
    return html`
      <nav aria-label="Tabs">
        ${TABS.map(
          ({ id, name, href }) => html`
            <a href=${href} aria-current=${id === this.current ? 'page' : nothing}>
              <xc-icon name=${id}></xc-icon>${name}
            </a>
          `,
        )}
      </nav>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-tab-bar': XcTabBar;
  }
}
