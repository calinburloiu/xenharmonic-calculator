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
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { live } from 'lit/directives/live.js';
import { changeSign, stepInteger } from '../core/input.ts';
import { keyboardContext } from './contexts.ts';
import { emit } from './emit.ts';
import { showBox, showNewError } from './show-box.ts';
import { baseStyles, VERY_LOW } from './styles.ts';
import './xc-icon.ts';

export type XcStepperFieldChange = CustomEvent<{ readonly value: string }>;

/** 1 for `+`, -1 for `−`. */
type Direction = 1 | -1;

/** Up to here, every number fits in its box. */
const MAX_WIDE_DIGITS = 6;

/** How long a stepper is held until it steps again, in ms, after a number of steps. */
function holdDelay(steps: number): number {
  if (steps === 0) {
    return 400;
  }
  return steps <= 20 ? 100 : 30; // 20 steps take 2 s
}

/**
 * A box for an integer between its steppers. Under 260 px, they are above the box, or below it. The digits get smaller
 * with their number, or with `--xc-digits` if that is set: for fields that stand together, the digits of the longest.
 */
@customElement('xc-stepper-field')
export class XcStepperField extends LitElement {
  static override styles = [
    baseStyles,
    css`
      :host {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
      }

      .container {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        container: stepper-field / inline-size;
      }

      .field {
        --min-size: 17px;
        --max-size: 32px;
        --room: calc(100cqi - 14px);
        --row: 44px;
        --digits: var(--xc-digits, var(--own-digits));
        /* 0.58 of the font size for each digit, or 0.48 over 6 digits, which are narrower */
        --digit-width: clamp(0.48, 6.58 - var(--digits), 0.58);
        /* Above 0 only if the digits don't fit at the smallest size. That depends on the digits of this box alone */
        --overflow: calc((var(--own-digits) * 0.48 * var(--min-size) - var(--room)) * 1000);

        display: grid;
        grid-template: 'decrease increase' var(--xc-touch) 'box box' minmax(var(--row), 1fr) / 1fr 1fr;
      }

      .below {
        grid-template: 'box box' minmax(var(--row), 1fr) 'decrease increase' var(--xc-touch) / 1fr 1fr;
      }

      .signed {
        --max-size: 40px;

        grid-template:
          'decrease increase' var(--xc-touch)
          'box box' minmax(var(--row), 1fr)
          'sign sign' var(--xc-touch) / 1fr 1fr;
      }

      @container stepper-field (width >= 260px) {
        .field {
          --min-size: 20px;
          --max-size: 40px;
          --room: calc(100cqi - 112px);
          --row: 60px;

          grid-template: 'decrease box increase' minmax(var(--row), 1fr) / 48px minmax(0, 1fr) 48px;
        }

        .signed {
          grid-template:
            'decrease box increase' minmax(var(--row), 1fr)
            'sign sign sign' 48px / 48px minmax(0, 1fr) 48px;
        }

        @container app ${VERY_LOW} {
          .keyboard {
            --row: 44px;
          }

          .keyboard.signed {
            grid-template: 'decrease box increase sign' minmax(var(--row), 1fr) / 48px minmax(0, 1fr) 48px 48px;
          }
        }
      }

      button {
        display: grid;
        place-items: center;
        color: var(--xc-accent);
        -webkit-touch-callout: none;
        -webkit-user-select: none;
        user-select: none;
      }

      /* Or the icon captures the finger, and not the button */
      button xc-icon {
        pointer-events: none;
      }

      /* Not the button, or its focus ring fades too */
      button[aria-disabled] xc-icon {
        opacity: 0.4;
      }

      .decrease {
        grid-area: decrease;
      }

      .increase {
        grid-area: increase;
      }

      .sign {
        grid-area: sign;
        font-size: var(--xc-text-xl);
        font-weight: 600;
      }

      .box {
        position: relative;
        grid-area: box;
      }

      /* Out of the flow, because its line may be higher than the row */
      input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        /* In a row of 44 px, the number moves up to make room for its count */
        padding: 0 6px clamp(0px, var(--overflow), (60px - var(--row)) * 0.625);
        border: 0;
        border-radius: var(--xc-r-control);
        background: none;
        font-size: clamp(var(--min-size), calc(var(--room) / (var(--digits) * var(--digit-width))), var(--max-size));
        font-weight: 550;
        font-stretch: clamp(75%, calc((7 - var(--digits)) * 100%), 100%);
        letter-spacing: -0.01em;
        text-align: center;
      }

      input:focus {
        outline: 3px solid var(--xc-accent);
        outline-offset: -5px;
        scroll-margin: 0; /* the ring is inside */
      }

      input[aria-invalid='true'] {
        outline: 2px dashed var(--xc-error);
        outline-offset: -6px;
        color: var(--xc-error);
      }

      input[aria-invalid='true']:focus {
        outline: 3px solid var(--xc-error);
        outline-offset: -5px;
      }

      /* It has a width only if the digits don't fit */
      .count {
        position: absolute;
        right: 8px;
        bottom: 3px;
        max-width: clamp(0px, var(--overflow), 100%);
        overflow: hidden;
        color: var(--xc-ink-2);
        font-size: min(calc(11 * var(--xc-u)), 13px);
        font-stretch: 75%;
        white-space: nowrap;
        pointer-events: none;
      }
    `,
  ];

  @property() value = '';
  @property() label = '';
  @property({ type: Number }) min = 1;
  /** Without it, the limit is 60 digits. */
  @property({ type: Number }) max: number | undefined;
  /** With a button that changes the sign. */
  @property({ type: Boolean }) signed = false;
  @property({ type: Boolean, attribute: 'steppers-below' }) steppersBelow = false;
  /** Only for screen readers: whoever uses the field shows it. */
  @property() error: string | undefined;

  @consume({ context: keyboardContext, subscribe: true })
  @state()
  private _isKeyboardOpen = false;

  @query('input') private readonly _input!: HTMLInputElement;

  #holdTimer: ReturnType<typeof setTimeout> | undefined;
  #holdPointer: number | undefined;
  #hasSteppedWhileHeld = false;
  #hadFocus = false;
  #isErrorNew = false;

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#stopHold();
  }

  /** The focus goes to the box, and not to the first stepper. */
  override focus(options?: FocusOptions): void {
    this._input.focus(options);
  }

  #next(by: Direction): string | undefined {
    return stepInteger(this.value, by, this.min, this.max);
  }

  /** Returns whether there was a next number. */
  #step(by: Direction): boolean {
    const next = this.#next(by);
    if (next === undefined) {
      return false;
    }
    this.#change(next);
    return true;
  }

  #change(value: string): void {
    emit(this, 'xc-change', { value });
  }

  readonly #onPointerDown = (event: PointerEvent, by: Direction): void => {
    this.#stopHold();
    this.#hasSteppedWhileHeld = false;
    if (event.button !== 0) {
      return;
    }
    // A finger is captured by the element that it touches, and then pointerleave comes only when it is lifted
    const button = event.currentTarget as HTMLElement;
    if (button.hasPointerCapture(event.pointerId)) {
      button.releasePointerCapture(event.pointerId);
    }
    this.#holdPointer = event.pointerId;
    this.#waitForStep(by, 0);
  };

  #waitForStep(by: Direction, steps: number): void {
    this.#holdTimer = setTimeout(() => {
      if (this.#step(by)) {
        this.#hasSteppedWhileHeld = true;
        this.#waitForStep(by, steps + 1);
      }
    }, holdDelay(steps));
  }

  #stopHold(): void {
    clearTimeout(this.#holdTimer);
  }

  /** Another finger, which was on a stepper before, doesn't stop the hold. */
  readonly #onPointerEnd = (event: PointerEvent): void => {
    if (event.pointerId === this.#holdPointer) {
      this.#stopHold();
    }
  };

  /** A tap steps when it ends, so that scrolling with a finger on a stepper changes nothing. */
  readonly #onStepperClick = (event: MouseEvent, by: Direction): void => {
    const isKey = event.detail === 0;
    if (isKey || !this.#hasSteppedWhileHeld) {
      this.#step(by);
    }
  };

  /** Keeps the focus in the box, so that the on-screen keyboard stays open. */
  readonly #keepFocus = (event: Event): void => event.preventDefault();

  readonly #onInput = (): void => this.#change(this._input.value);

  readonly #onBeforeInput = (event: InputEvent): void => {
    if (event.data === '/') {
      event.preventDefault();
      emit(this, 'xc-separator');
    }
  };

  readonly #onKeyDown = (event: KeyboardEvent): void => {
    const by = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : undefined;
    if (by !== undefined && !(event.shiftKey || event.altKey || event.ctrlKey || event.metaKey)) {
      event.preventDefault(); // or the cursor moves
      this.#step(by);
    }
  };

  readonly #onFocus = (): void => {
    this._input.select();
    showBox(this._input);
  };

  readonly #onBoxPointerDown = (): void => {
    this.#hadFocus = this.shadowRoot!.activeElement === this._input;
  };

  /** The press that brings the focus also places the cursor, some browsers only after this event. */
  readonly #onBoxMouseUp = (event: MouseEvent): void => {
    if (this.#hadFocus) {
      return;
    }
    event.preventDefault();
    if (this._input.selectionStart === this._input.selectionEnd) {
      this._input.select(); // unless a part was selected with the mouse
    }
  };

  override willUpdate(changed: PropertyValues<this>): void {
    this.#isErrorNew = this.hasUpdated && changed.has('error') && changed.get('error') === undefined;
  }

  /** A new error may come outside of what is visible. One that the field has from the start changes nothing. */
  override updated(): void {
    if (this.#isErrorNew) {
      showNewError(this._input);
    }
  }

  #renderStepper(by: Direction) {
    const name = by === 1 ? 'increase' : 'decrease';
    return html`
      <button
        type="button"
        class=${name}
        aria-label="${by === 1 ? 'Increase' : 'Decrease'} ${this.label.toLowerCase()}"
        aria-disabled=${this.#next(by) === undefined ? 'true' : nothing}
        @mousedown=${this.#keepFocus}
        @contextmenu=${this.#keepFocus}
        @pointerdown=${(event: PointerEvent) => this.#onPointerDown(event, by)}
        @pointerup=${this.#onPointerEnd}
        @pointerleave=${this.#onPointerEnd}
        @pointercancel=${this.#onPointerEnd}
        @click=${(event: MouseEvent) => this.#onStepperClick(event, by)}
      >
        <xc-icon name=${by === 1 ? 'plus' : 'minus'}></xc-icon>
      </button>
    `;
  }

  override render() {
    const isWrong = this.error !== undefined;
    const digits = this.value.trim().length;
    const isCounted = digits > MAX_WIDE_DIGITS && /^\d+$/.test(this.value.trim());
    const classes = { signed: this.signed, below: this.steppersBelow, keyboard: this._isKeyboardOpen };
    return html`
      <div class="container">
        <div class=${classMap({ field: true, ...classes })} style="--own-digits: ${Math.max(digits, 1)}">
          ${this.#renderStepper(-1)}
          <div class="box">
            <input
              type="text"
              inputmode="numeric"
              autocomplete="off"
              aria-label=${this.label}
              aria-invalid=${isWrong}
              aria-describedby=${isWrong ? 'error' : nothing}
              .value=${live(this.value)}
              @beforeinput=${this.#onBeforeInput}
              @input=${this.#onInput}
              @keydown=${this.#onKeyDown}
              @focus=${this.#onFocus}
              @pointerdown=${this.#onBoxPointerDown}
              @mouseup=${this.#onBoxMouseUp}
            />
            ${isCounted ? html`<span class="count" aria-hidden="true">${digits} digits</span>` : nothing}
          </div>
          ${this.#renderStepper(1)}
          ${
            this.signed
              ? html`
                  <button
                    type="button"
                    class="sign"
                    aria-label="Change sign"
                    @mousedown=${this.#keepFocus}
                    @click=${() => this.#change(changeSign(this.value))}
                  >
                    ±
                  </button>
                `
              : nothing
          }
        </div>
      </div>
      ${isWrong ? html`<span id="error" hidden>${this.error}</span>` : nothing}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-stepper-field': XcStepperField;
  }
}
