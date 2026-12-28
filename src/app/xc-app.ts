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

import { provide } from '@lit/context';
import { css, html, LitElement, type TemplateResult } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import type { TabId } from '../core/state/app-state.ts';
import { servicesContext, type Services } from '../ui/contexts.ts';
import { baseStyles, WIDE } from '../ui/styles.ts';
import { TABS, tabById } from '../ui/tabs.ts';
import '../ui/xc-chord-tab.ts';
import '../ui/xc-from-tab.ts';
import '../ui/xc-operations-tab.ts';
import '../ui/xc-tab-bar.ts';
import '../ui/xc-to-tab.ts';
import '../ui/xc-toolbar.ts';
import type { XcToolbar } from '../ui/xc-toolbar.ts';
import { Navigation } from './navigation.ts';
import type { Store } from './store.ts';

/** The shell of the app. Set `store` and `services` before adding it to the page. */
@customElement('xc-app')
export class XcApp extends LitElement {
  static override styles = [
    baseStyles,
    css`
      :host {
        position: fixed;
        inset: 0;
        overflow: hidden;
        background: var(--xc-ground);
        color: var(--xc-ink);
        font:
          400 var(--xc-text-m) / 1.35 'Archivo Variable',
          system-ui,
          sans-serif;
        font-variant-numeric: tabular-nums lining-nums;
      }

      /* Not on the host: Safari 27.3 doesn't find a container named there from nested shadow roots */
      .app {
        display: flex;
        flex-direction: column;
        height: 100%;
        container: app / size;
      }

      main {
        flex: 1;
        display: grid;
        grid-template: minmax(0, 1fr) / minmax(0, 1fr);
        min-height: 0;
      }

      /* The tabs are at the bottom, or in the toolbar where the app is wide */
      xc-toolbar xc-tab-bar {
        display: none;
      }

      @container app ${WIDE} {
        xc-toolbar xc-tab-bar {
          display: block;
        }

        main + xc-tab-bar {
          display: none;
        }
      }
    `,
  ];

  @property({ attribute: false }) store!: Store;

  @provide({ context: servicesContext })
  @property({ attribute: false })
  services!: Services;

  @query('xc-toolbar') private readonly _toolbar!: XcToolbar;

  #navigation!: Navigation;
  #disconnect: (() => void)[] = [];

  override connectedCallback(): void {
    super.connectedCallback();
    this.#navigation = new Navigation(this.store);
    this.#disconnect = [
      this.store.subscribe(() => this.requestUpdate()),
      this.#navigation.start(() => void this.#focusHeading()),
    ];
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#disconnect.forEach((disconnect) => disconnect());
  }

  /** Otherwise the focus is lost with the old tab. */
  async #focusHeading(): Promise<void> {
    await this.updateComplete;
    await this._toolbar.focusHeading();
  }

  /** A tap on a tab is handled here and not by the browser, so that it can be told from Back, which moves the focus. */
  readonly #onTabBarClick = (event: MouseEvent): void => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return; // opens a new window, for example
    }
    const link = event.composedPath().find((target) => target instanceof HTMLAnchorElement);
    const tab = TABS.find(({ href }) => href === link?.hash);
    if (tab !== undefined) {
      event.preventDefault();
      this.#navigation.open(tab.id);
    }
  };

  #renderTab(tab: TabId): TemplateResult {
    switch (tab) {
      case 'from':
        return html`<xc-from-tab></xc-from-tab>`;
      case 'to':
        return html`<xc-to-tab></xc-to-tab>`;
      case 'operations':
        return html`<xc-operations-tab></xc-operations-tab>`;
      case 'chord':
        return html`<xc-chord-tab></xc-chord-tab>`;
    }
  }

  override render() {
    const { tab } = this.store.state;
    const tabBar = html`<xc-tab-bar current=${tab} @click=${this.#onTabBarClick}></xc-tab-bar>`;
    return html`
      <div class="app">
        <xc-toolbar heading=${tabById(tab).name}>${tabBar}</xc-toolbar>
        <main>${this.#renderTab(tab)}</main>
        ${tabBar}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-app': XcApp;
  }
}
