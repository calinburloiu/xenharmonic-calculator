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

import { consume } from '@lit/context';
import { css, html, LitElement, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { centsOf, centsOfSteps } from '../core/interval-size.ts';
import { ratio } from '../core/ratio.ts';
import type { Settings, SizeUnit } from '../core/state/app-state.ts';
import { settingsContext } from './contexts.ts';

const OCTAVE = 1200;
/** In px. */
const MIN_STEP_WIDTH = 4;
/** The harmonics 8 to 16 without both ends, as sizes over the 8th. */
const HARMONICS = [9, 10, 11, 12, 13, 14, 15].map((harmonic) => centsOf(ratio(harmonic, 8)));

/** Vertical parts of the marks, on a height of 26. */
const TICK = '7V19';
const OCTAVE_END = '3V23';
const NO_ERROR = '2V24';

/**
 * The bar of a fraction: an octave with a needle at `cents`. With a `tolerance`, it goes from minus to plus that instead,
 * and the needle is at `error`. Without a size it has no needle.
 *
 * Whoever uses it can set another height, and leaves 9 px at both sides for the arrowhead.
 */
@customElement('xc-ruler')
export class XcRuler extends LitElement {
  static override styles = css`
    :host {
      display: block;
      height: 26px;
    }

    div {
      position: relative;
      height: 100%;
    }

    svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      overflow: visible;
    }

    path {
      fill: none;
      stroke: var(--xc-ink);
      stroke-width: 1;
      vector-effect: non-scaling-stroke;
    }

    .bar {
      stroke-width: 2;
    }

    .needle {
      position: absolute;
      inset-block: 0;
      width: 3px;
      margin-left: -1.5px;
      border-radius: 2px;
      background: var(--xc-needle);
    }

    .over::after,
    .under::after {
      position: absolute;
      top: calc(50% - 6px);
      border: 6px solid transparent;
      content: '';
    }

    .over::after {
      left: 3px;
      border-left-color: var(--xc-needle);
    }

    .under::after {
      right: 3px;
      border-right-color: var(--xc-needle);
    }
  `;

  /** The size of the interval. */
  @property({ type: Number }) cents: number | undefined;
  /** In cents, as `tolerance`. */
  @property({ type: Number }) error: number | undefined;
  @property({ type: Number }) tolerance: number | undefined;

  @consume({ context: settingsContext, subscribe: true })
  @state()
  private _settings!: Settings;

  @state() private _width = 0;

  /** Reports before the frame is painted, so no marks appear late. */
  readonly #observer = new ResizeObserver(([entry]) => (this._width = entry!.contentRect.width));

  override connectedCallback(): void {
    super.connectedCallback();
    this.#observer.observe(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#observer.disconnect();
  }

  override render() {
    return this.tolerance === undefined
      ? this.#renderScale(0, OCTAVE, this.cents, [
          ...marks([0, OCTAVE], OCTAVE_END),
          ...marks(ticksOf(this._settings.unit, this._width), TICK),
        ])
      : this.#renderScale(-this.tolerance, this.tolerance, this.error, [
          ...marks([-this.tolerance, this.tolerance], TICK),
          ...marks([0], NO_ERROR),
        ]);
  }

  #renderScale(min: number, max: number, value: number | undefined, marks: readonly string[]) {
    return html`
      <div aria-hidden="true">
        <svg viewBox="${min} 0 ${max - min} 26" preserveAspectRatio="none">
          <path d=${marks.join('')} />
          <path class="bar" d="M${min} 13H${max}" />
        </svg>
        ${value === undefined ? nothing : this.#renderNeedle((value - min) / (max - min))}
      </div>
    `;
  }

  /** The place is 0 at the left end and 1 at the right one. */
  #renderNeedle(place: number) {
    const isOctave = this.tolerance === undefined; // an error is over the tolerance only by rounding
    const classes = classMap({ needle: true, over: isOctave && place > 1, under: isOctave && place < 0 });
    return html`<i class=${classes} style="left: ${100 * Math.min(Math.max(place, 0), 1)}%"></i>`;
  }
}

/** Between the ends of the octave, in cents. */
function ticksOf(unit: SizeUnit, width: number): readonly number[] {
  if (unit.kind === 'cents') {
    return HARMONICS;
  }
  const { edo } = unit;
  return width / edo < MIN_STEP_WIDTH ? [] : Array.from({ length: edo - 1 }, (_, i) => centsOfSteps(i + 1, edo));
}

/** For the `d` of a path. */
function marks(places: readonly number[], vertical: string): string[] {
  return places.map((place) => `M${place} ${vertical}`);
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-ruler': XcRuler;
  }
}
