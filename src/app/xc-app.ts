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
import { customElement, property, query, state } from 'lit/decorators.js';
import { baseFrequencyOf } from '../core/notes.ts';
import type { Settings, TabId } from '../core/state/app-state.ts';
import { MAX_CHORD_RATIOS } from '../core/limits.ts';
import { chordFullContext, keyboardContext, servicesContext, settingsContext, type Services } from '../ui/contexts.ts';
import { isBoxFocused, showFocusedBox, showLastBox } from '../ui/show-box.ts';
import { baseStyles, VERY_LOW, WIDE } from '../ui/styles.ts';
import { TABS, tabById } from '../ui/tabs.ts';
import '../ui/xc-chord-tab.ts';
import type { XcChordTab, XcChordTabChange } from '../ui/xc-chord-tab.ts';
import '../ui/xc-from-tab.ts';
import type { XcFromTabChange } from '../ui/xc-from-tab.ts';
import '../ui/xc-operations-tab.ts';
import type { XcOperationsTabChange } from '../ui/xc-operations-tab.ts';
import type { XcRatioSheetSend } from '../ui/xc-ratio-sheet.ts';
import '../ui/xc-about-sheet.ts';
import '../ui/xc-help-sheet.ts';
import '../ui/xc-licenses-sheet.ts';
import '../ui/xc-menu-sheet.ts';
import type { MenuItem, XcMenuSheet, XcMenuSheetChoose } from '../ui/xc-menu-sheet.ts';
import '../ui/xc-settings-sheet.ts';
import type { XcSettingsSheetChange } from '../ui/xc-settings-sheet.ts';
import type { XcSheet } from '../ui/xc-sheet.ts';
import '../ui/xc-tab-bar.ts';
import '../ui/xc-to-tab.ts';
import type { XcToTabChange } from '../ui/xc-to-tab.ts';
import '../ui/xc-toolbar.ts';
import type { XcToolbar } from '../ui/xc-toolbar.ts';
import '../ui/xc-unit-sheet.ts';
import type { XcUnitSheet, XcUnitSheetChange } from '../ui/xc-unit-sheet.ts';
import { Navigation } from './navigation.ts';
import { showFocusOnTab } from './show-focus.ts';
import type { Store } from './store.ts';
import { VisibleAreaWatch, type VisibleArea } from './visible-area.ts';

/** What each item of the menu opens. */
const SHEET_OF = {
  settings: 'xc-settings-sheet',
  help: 'xc-help-sheet',
  about: 'xc-about-sheet',
  licenses: 'xc-licenses-sheet',
} as const satisfies Record<MenuItem, string>;

/** The shell of the app. Set `store` and `services` before adding it to the page. */
@customElement('xc-app')
export class XcApp extends LitElement {
  static override styles = [
    baseStyles,
    css`
      :host {
        position: fixed;
        inset: 0 0 auto;
        height: var(--xc-visible-height);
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

      :host([data-keyboard]) main + xc-tab-bar {
        display: none;
      }

      /* Hidden only from the eye: a sheet that is closed while the keyboard is open returns the focus to its button */
      @container app ${VERY_LOW} {
        :host([data-keyboard]) xc-toolbar {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
        }

        :host([data-keyboard]) main {
          padding-top: var(--xc-safe-top);
        }
      }
    `,
  ];

  @property({ attribute: false }) store!: Store;

  @provide({ context: servicesContext })
  @property({ attribute: false })
  services!: Services;

  @provide({ context: settingsContext })
  @state()
  private _settings!: Settings;

  @provide({ context: chordFullContext })
  @state()
  private _isChordFull = false;

  @provide({ context: keyboardContext })
  @state()
  private _isKeyboardOpen = false;

  @query('xc-unit-sheet') private readonly _unitSheet!: XcUnitSheet;
  @query('xc-menu-sheet') private readonly _menuSheet!: XcMenuSheet;
  /** Only while the tab is open. */
  @query('xc-chord-tab') private readonly _chordTab!: XcChordTab | null;
  @query('xc-toolbar') private readonly _toolbar!: XcToolbar;

  #navigation!: Navigation;
  #menuButton!: HTMLElement;
  #visibleArea!: VisibleAreaWatch;
  #disconnect: (() => void)[] = [];

  override connectedCallback(): void {
    super.connectedCallback();
    this.#navigation = new Navigation(this.store);
    this.#visibleArea = new VisibleAreaWatch(this.#onVisibleAreaChange);
    this.#disconnect = [
      this.store.subscribe(() => this.requestUpdate()),
      this.#navigation.start(() => void this.#focusHeading()),
      () => this.#visibleArea.stop(),
      showFocusOnTab(),
    ];
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#disconnect.forEach((disconnect) => disconnect());
  }

  readonly #onVisibleAreaChange = ({ height, isKeyboardOpen }: VisibleArea): void => {
    this.style.setProperty('--xc-visible-height', `${height}px`);
    this.toggleAttribute('data-keyboard', isKeyboardOpen);
    const isByKeyboard = isKeyboardOpen || this._isKeyboardOpen;
    requestAnimationFrame(isByKeyboard ? showLastBox : showFocusedBox); // the components have followed by then
    this._isKeyboardOpen = isKeyboardOpen;
  };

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

  readonly #onSheetOpen = (event: Event): void => {
    this.#navigation.sheetOpened(event.composedPath()[0] as XcSheet);
    // Otherwise the sheet would stand above the keyboard until that has closed, and then drop under the finger. The sheet
    // moves the focus to its box, if at all, in the same step
    queueMicrotask(() => {
      if (!isBoxFocused()) {
        this.#visibleArea.keyboardCloses();
      }
    });
  };

  readonly #onBoxFocus = (): void => this.#visibleArea.keyboardStays();

  readonly #onSheetClose = (): void => this.#navigation.sheetClosed();

  readonly #onOpenUnit = (event: Event): void => {
    this._unitSheet.show(event.composedPath()[0] as HTMLElement);
  };

  readonly #onOpenMenu = (event: Event): void => {
    this.#menuButton = event.composedPath()[0] as HTMLElement;
    this._menuSheet.show(this.#menuButton);
  };

  /** The sheet takes the place of the menu, so the focus returns to the button of the menu. */
  readonly #onChoose = (event: XcMenuSheetChoose): void => {
    const place = (event.composedPath()[0] as HTMLElement).getBoundingClientRect();
    const sheet = this.renderRoot.querySelector(SHEET_OF[event.detail.value])!;
    this.#navigation.replaceSheet(() => sheet.show(this.#menuButton, place));
  };

  /** What sounds stops when the base note changes, whatever plays it: it would go on from the old one. */
  readonly #onSettingsChange = (event: XcUnitSheetChange | XcSettingsSheetChange): void => {
    const settings = event.detail.value;
    const { player } = this.services;
    const isOther = baseFrequencyOf(settings.baseNote) !== baseFrequencyOf(this.store.state.settings.baseNote);
    if (isOther && player.current !== undefined) {
      player.stop(player.current);
    }
    this.store.update((state) => ({ ...state, settings }));
  };

  readonly #onFromChange = (event: XcFromTabChange): void => {
    this.store.update((state) => ({ ...state, from: event.detail.value }));
  };

  readonly #onToChange = (event: XcToTabChange): void => {
    this.store.update((state) => ({ ...state, to: event.detail.value }));
  };

  readonly #onOperationsChange = (event: XcOperationsTabChange): void => {
    this.store.update((state) => ({ ...state, operations: event.detail.value }));
  };

  readonly #onChordChange = (event: XcChordTabChange): void => {
    this.store.update((state) => ({ ...state, chord: event.detail.value }));
  };

  readonly #onSend = async (event: XcRatioSheetSend): Promise<void> => {
    const { ratio, target } = event.detail;
    if (this.#navigation.send(ratio, target)) {
      await this.#focusHeading();
      await this._chordTab?.showLast(); // the new ratio, which may be below the visible part
    }
  };

  #renderTab(tab: TabId): TemplateResult {
    switch (tab) {
      case 'from':
        return html`<xc-from-tab .value=${this.store.state.from} @xc-change=${this.#onFromChange}></xc-from-tab>`;
      case 'to':
        return html`<xc-to-tab .value=${this.store.state.to} @xc-change=${this.#onToChange}></xc-to-tab>`;
      case 'operations':
        return html`<xc-operations-tab
          .value=${this.store.state.operations}
          @xc-change=${this.#onOperationsChange}
        ></xc-operations-tab>`;
      case 'chord':
        return html`<xc-chord-tab .value=${this.store.state.chord} @xc-change=${this.#onChordChange}></xc-chord-tab>`;
    }
  }

  override willUpdate(): void {
    const { settings, chord } = this.store.state;
    this._settings = settings;
    this._isChordFull = chord.ratios.length >= MAX_CHORD_RATIOS;
  }

  override render() {
    const { tab, settings } = this.store.state;
    const tabBar = html`<xc-tab-bar current=${tab} @click=${this.#onTabBarClick}></xc-tab-bar>`;
    return html`
      <div
        class="app"
        @xc-sheet-open=${this.#onSheetOpen}
        @xc-sheet-close=${this.#onSheetClose}
        @xc-send=${this.#onSend}
        @xc-box-focus=${this.#onBoxFocus}
      >
        <xc-toolbar heading=${tabById(tab).name} @xc-open-unit=${this.#onOpenUnit} @xc-open-menu=${this.#onOpenMenu}
          >${tabBar}</xc-toolbar
        >
        <main>${this.#renderTab(tab)}</main>
        ${tabBar}
        <xc-unit-sheet .settings=${settings} @xc-change=${this.#onSettingsChange}></xc-unit-sheet>
        <xc-menu-sheet @xc-choose=${this.#onChoose}></xc-menu-sheet>
        <xc-settings-sheet .settings=${settings} @xc-change=${this.#onSettingsChange}></xc-settings-sheet>
        <xc-help-sheet></xc-help-sheet>
        <xc-about-sheet></xc-about-sheet>
        <xc-licenses-sheet></xc-licenses-sheet>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-app': XcApp;
  }
}
