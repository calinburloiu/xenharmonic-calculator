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

import { css, html, LitElement, svg, type SVGTemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { TabId } from '../core/state/app-state.ts';

type SolidIconName = 'play' | 'stop';
export type IconName =
  | TabId
  | SolidIconName
  | 'bin'
  | 'check'
  | 'chevron'
  | 'close'
  | 'copy'
  | 'external'
  | 'main-menu'
  | 'menu'
  | 'minus'
  | 'plus'
  | 'search'
  | 'settings'
  | 'swap'
  | 'warning';

/** Drawn on 28×24. */
const TAB_ICONS: Record<TabId, SVGTemplateResult> = {
  from: svg`
    <rect x="3.5" y="2.5" width="5" height="5" rx="1" />
    <path d="M1.5 12h9" />
    <rect x="3.5" y="16.5" width="5" height="5" rx="1" />
    <path d="M15.5 12H26M21.5 7.5L26 12l-4.5 4.5" />`,
  to: svg`
    <path d="M2 12h10.5M8 7.5l4.5 4.5L8 16.5M17.5 12h9" />
    <rect x="19.5" y="2.5" width="5" height="5" rx="1" />
    <rect x="19.5" y="16.5" width="5" height="5" rx="1" />`,
  operations: svg`
    <path d="M3 8l8 8M11 8l-8 8M16 12h10" />
    <path d="M21 6.6h.01M21 17.4h.01" stroke-width="3.4" />`,
  chord: svg`
    <g fill="currentColor" stroke="none">
      <ellipse cx="11" cy="20" rx="5" ry="2.2" />
      <ellipse cx="11" cy="13" rx="5" ry="2.2" />
      <ellipse cx="11" cy="6" rx="5" ry="2.2" />
    </g>
    <path d="M16.4 2v18" />`,
};

/** Drawn on 12×14. */
const SOLID_ICONS: Record<SolidIconName, SVGTemplateResult> = {
  play: svg`<path d="M1 1l11 6-11 6z" />`,
  stop: svg`<rect x="1" y="2" width="10" height="10" />`,
};

/** Drawn on 24×24. */
const ICONS: Record<Exclude<IconName, TabId | SolidIconName>, SVGTemplateResult> = {
  bin: svg`<path d="M4 7h16M10 4h4M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />`,
  check: svg`<path d="M4 12.5l5 5L20 6.5" />`,
  chevron: svg`<path d="M6 9l6 6 6-6" />`,
  close: svg`<path d="M6 6l12 12M18 6L6 18" />`,
  copy: svg`
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V6a2 2 0 0 1 2-2h8" />`,
  external: svg`<path d="M9 5H5v14h14v-4M13 5h6v6M19 5l-8 8" />`,
  'main-menu': svg`<path d="M4 6.5h16M4 12h16M4 17.5h16" />`,
  menu: svg`<path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="3.4" />`,
  minus: svg`<path d="M5 12h14" />`,
  plus: svg`<path d="M5 12h14M12 5v14" />`,
  search: svg`<circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" />`,
  settings: svg`
    <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
    <circle cx="16" cy="7" r="3" />
    <circle cx="8" cy="17" r="3" />`,
  swap: svg`<path d="M4 8h16M16 4l4 4-4 4M20 16H4M8 12l-4 4 4 4" />`,
  warning: svg`<path d="M12 3.5L22 20H2z" /><path d="M12 10v4.5M12 17.2h.01" />`,
};

function isTabIcon(name: IconName): name is TabId {
  return name in TAB_ICONS;
}

function isSolidIcon(name: IconName): name is SolidIconName {
  return name in SOLID_ICONS;
}

/** An icon in the colour of the text. Whoever uses it can set another `stroke-width`. */
@customElement('xc-icon')
export class XcIcon extends LitElement {
  static override styles = css`
    :host {
      display: block;
      flex: none;
      stroke-width: 2;
    }

    svg {
      display: block;
      fill: none;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    .solid {
      fill: currentColor;
      stroke: none;
    }
  `;

  @property() name!: IconName;

  override render() {
    const { name } = this;
    if (isTabIcon(name)) {
      return html`<svg width="28" height="24" viewBox="0 0 28 24" aria-hidden="true">${TAB_ICONS[name]}</svg>`;
    }
    if (isSolidIcon(name)) {
      return html`<svg class="solid" width="12" height="14" viewBox="0 0 12 14" aria-hidden="true">
        ${SOLID_ICONS[name]}
      </svg>`;
    }
    const size = name === 'warning' ? 18 : 20;
    return html`<svg width=${size} height=${size} viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-icon': XcIcon;
  }
}
