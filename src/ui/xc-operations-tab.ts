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

import { html, LitElement } from 'lit';
import { customElement } from 'lit/decorators.js';
import { baseStyles, tabStyles } from './styles.ts';

@customElement('xc-operations-tab')
export class XcOperationsTab extends LitElement {
  static override styles = [baseStyles, tabStyles];

  override render() {
    return html`<div class="scroller"></div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-operations-tab': XcOperationsTab;
  }
}
