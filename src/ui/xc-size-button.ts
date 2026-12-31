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
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { formatSize, speakSize } from '../core/format.ts';
import { audibility, baseFrequencyOf, chordFrequencies } from '../core/notes.ts';
import type { Settings } from '../core/state/app-state.ts';
import type { PlayRequest } from '../platform/ports.ts';
import { servicesContext, settingsContext, type Services } from './contexts.ts';
import { ignoreHeldEnter } from './held-enter.ts';
import { baseStyles } from './styles.ts';
import './xc-icon.ts';

/** From here on, the characters are narrower where the ratio is. */
const MIN_LONG_CHARACTERS = 8;

const REASONS = { tooHigh: 'Too high to play', tooLow: 'Too low to play' } as const;

/** The size of an interval. Tapping it plays the interval, and stops it. */
@customElement('xc-size-button')
export class XcSizeButton extends LitElement {
  static override styles = [
    baseStyles,
    css`
      :host {
        display: block;
      }

      button {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: var(--xc-touch);
        padding: 0 12px;
        border-radius: 22px;
        font-size: var(--xc-text-l);
        font-weight: 600;
        line-height: 1.15;
      }

      button[aria-pressed='true'] {
        background: var(--xc-accent);
        color: var(--xc-on-accent);
      }

      button[aria-disabled] {
        color: var(--xc-ink-2);
        cursor: default;
      }

      /* It changes when the sound ends: a finger that swipes the row from here must not lose what it has touched */
      xc-icon {
        pointer-events: none;
      }

      button[aria-pressed='false'] xc-icon {
        color: var(--xc-accent);
      }

      /* A size in an EDO breaks between its steps and the offset */
      .line {
        display: inline-block;
        white-space: nowrap;
      }

      small {
        display: block;
        font-size: var(--xc-text-s);
        font-weight: 400;
      }

      /* The container has room for more than the text: 62 px where a ratio has its menu button beside the size */
      @container ratio (width < 260px) {
        button {
          --character-width: 0.56;

          gap: 6px;
          padding: 0 4px;
          font-size: clamp(
            11px,
            calc((100cqi - var(--xc-beside-size, 62px)) / (var(--characters) * var(--character-width))),
            var(--xc-text-m)
          );
          text-align: left;
        }

        .long {
          --character-width: 0.49;

          font-stretch: 75%;
        }

        .line {
          display: block;
        }
      }

      @container ratio (width < 136px) {
        button {
          gap: 4px;
          padding: 0;
        }
      }

      /* In a list, see xc-ratio-row. Beside the text there are up to 245 px, or some more with larger text and 5 digits:
         then the size breaks into more lines */
      @container row (width > 0) {
        button {
          --character-width: 0.56;
          --beside: 245px;

          min-width: 98px;
          padding: 4px 8px;
          font-size: clamp(
            11px,
            calc((100cqi - var(--beside)) / (var(--characters) * var(--character-width))),
            min(var(--xc-text-m), 5.5cqi)
          );
          text-align: left;
        }
      }

      @container row (width < 360px) {
        button {
          --beside: 208px;
        }

        .long {
          --character-width: 0.49;

          font-stretch: 75%;
        }

        .line {
          display: block;
        }
      }
    `,
  ];

  @property({ type: Number }) cents = 0;
  /** The ratio, for screen readers. Empty if the size doesn't come from one. */
  @property() name = '';

  @query('button') private readonly _button!: HTMLButtonElement;

  @consume({ context: servicesContext })
  private _services!: Services;

  @consume({ context: settingsContext, subscribe: true })
  @state()
  private _settings!: Settings;

  #unsubscribe: (() => void) | undefined;

  override connectedCallback(): void {
    super.connectedCallback();
    this.#unsubscribe = this._services.player.subscribe(() => this.requestUpdate());
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#unsubscribe?.();
    this._services.player.stop(this);
  }

  override focus(options?: FocusOptions): void {
    this._button.focus(options);
  }

  /** Does nothing if the interval isn't audible. */
  play(mode: PlayRequest['mode']): void {
    const frequencies = this.#frequencies();
    if (audibility(frequencies) === 'audible') {
      this._services.player.play(this, { frequencies, mode });
    }
  }

  #frequencies(): readonly number[] {
    return chordFrequencies(baseFrequencyOf(this._settings.baseNote), [this.cents]);
  }

  #isPlaying(): boolean {
    return this._services.player.current === this;
  }

  readonly #onClick = (): void => {
    if (this.#isPlaying()) {
      this._services.player.stop(this);
    } else {
      this.play(this._settings.playMode);
    }
  };

  /** Keeps the focus in the box, so that the on-screen keyboard stays open. */
  readonly #keepFocus = (event: Event): void => event.preventDefault();

  override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('cents') || changed.has('name')) {
      this._services.player.stop(this);
    }
  }

  override render() {
    const heard = audibility(this.#frequencies());
    const reason = heard === 'audible' ? undefined : REASONS[heard];
    const lines = formatSize(this.cents, this._settings.unit).split(' ');
    const characters = Math.max(...lines.map((line) => line.length));
    const size = speakSize(this.cents, this._settings.unit);
    const spoken = this.name === '' ? size : `${this.name}, ${size}`;
    const isPlaying = this.#isPlaying();
    // Not `disabled`, which drops the focus: a stepper can make the interval inaudible while this has the focus
    return html`
      <button
        type="button"
        class=${classMap({ long: characters >= MIN_LONG_CHARACTERS })}
        style="--characters: ${characters}"
        aria-label=${reason === undefined ? `Play ${spoken}` : `${spoken}, ${reason.toLowerCase()}`}
        aria-pressed=${reason === undefined ? isPlaying : nothing}
        aria-disabled=${reason === undefined ? nothing : 'true'}
        @mousedown=${this.#keepFocus}
        @keydown=${ignoreHeldEnter}
        @click=${this.#onClick}
      >
        ${reason === undefined ? html`<xc-icon name=${isPlaying ? 'stop' : 'play'}></xc-icon>` : nothing}
        <span>
          ${lines.map((line) => html`<span class="line">${line}</span> `)}
          ${reason === undefined ? nothing : html`<small>${reason}</small>`}
        </span>
      </button>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-size-button': XcSizeButton;
  }
}
