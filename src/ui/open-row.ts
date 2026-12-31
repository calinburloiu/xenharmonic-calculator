/*
 * Copyright 2026 Călin-Andrei Burloiu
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

import type { ReactiveControllerHost } from 'lit';
import type { DoubleClickGuard } from './double-click.ts';
import type { XcRatioRow } from './xc-ratio-row.ts';

/** Which row of a list is open: at most one at a time. For the component that has the list. */
export class OpenRow {
  readonly #host: ReactiveControllerHost;
  readonly #doubleClick: DoubleClickGuard;
  readonly #areas: () => readonly Element[];
  #index: number | undefined;

  /** `areas` are those around the list that may scroll. The guard has to be around all that can move. */
  constructor(host: ReactiveControllerHost, doubleClick: DoubleClickGuard, areas: () => readonly Element[]) {
    this.#host = host;
    this.#doubleClick = doubleClick;
    this.#areas = areas;
  }

  /** Its position in the list. */
  get index(): number | undefined {
    return this.#index;
  }

  set index(index: number | undefined) {
    if (index !== this.#index) {
      this.#index = index;
      this.#host.requestUpdate();
    }
  }

  /**
   * For `xc-toggle` of the row at this position. The line that was tapped stays under the finger if there is room for the
   * details.
   */
  async toggle(index: number, event: Event): Promise<void> {
    const row = event.currentTarget as XcRatioRow;
    const { top } = row.getBoundingClientRect();
    const isOpening = this.index !== index;
    this.#doubleClick.start((event.composedPath()[0] as HTMLElement).getBoundingClientRect());
    this.index = isOpening ? index : undefined;
    await new Promise(requestAnimationFrame); // the details and what is in them have been rendered by then
    keepInPlace(row, top, this.#areas());
    if (isOpening) {
      row.show();
    }
  }
}

/** For something that has moved because what is above it has got higher or lower. Only one of the areas has to scroll. */
export function keepInPlace(element: Element, top: number, areas: readonly Element[]): void {
  for (const area of areas) {
    area.scrollTop += element.getBoundingClientRect().top - top;
  }
}
