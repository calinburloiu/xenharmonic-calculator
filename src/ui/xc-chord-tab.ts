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
import { customElement, property, query, queryAll, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { keyed } from 'lit/directives/keyed.js';
import { repeat } from 'lit/directives/repeat.js';
import { formatRatioText, speakRatioText } from '../core/format.ts';
import type { RatioText } from '../core/input.ts';
import { MAX_CHORD_RATIOS } from '../core/limits.ts';
import type { AppState } from '../core/state/app-state.ts';
import { keyboardContext } from './contexts.ts';
import { DoubleClickGuard } from './double-click.ts';
import { emit } from './emit.ts';
import { ignoreHeldEnter } from './held-enter.ts';
import { isKeyboardInUse } from './last-input.ts';
import { keepInPlace, OpenRow } from './open-row.ts';
import { showFocusedBox } from './show-box.ts';
import { baseStyles, LOW, ONE_LINE, tabStyles, VISUALLY_HIDDEN, WIDE } from './styles.ts';
import { targetsFrom } from './tabs.ts';
import './xc-chord-ratio.ts';
import './xc-icon.ts';
import './xc-ratio-row.ts';
import type { XcRatioRow } from './xc-ratio-row.ts';
import './xc-ratio.ts';
import type { XcRatio, XcRatioChange } from './xc-ratio.ts';

type Chord = AppState['chord'];

export type XcChordTabChange = CustomEvent<{ readonly value: Chord }>;

interface Removed {
  readonly ratio: RatioText;
  readonly key: number;
  /** Where it was. */
  readonly index: number;
  /** For screen readers. Otherwise Undo has the focus, and is read with it. */
  readonly isAnnounced: boolean;
}

const TARGETS = targetsFrom('chord');

const NEW_RATIO: RatioText = { numerator: '1', denominator: '1' };

@customElement('xc-chord-tab')
export class XcChordTab extends LitElement {
  static override styles = [
    baseStyles,
    tabStyles,
    css`
      .tab {
        flex: 1;
        display: grid;
        grid-template: minmax(0, 1fr) auto / minmax(0, 1fr);
        position: relative; /* for .spoken */
        min-height: 0;
      }

      /* Only the list scrolls, once it is higher than the room that Add ratio leaves */
      .list {
        display: flex;
        flex-direction: column;
        min-height: 0;
      }

      .scroller {
        flex: 0 1 auto;
        padding-bottom: 5px; /* the focus ring of the last control */
      }

      .add {
        flex: none;
        padding: 6px max(16px, var(--xc-safe-right)) 8px max(16px, var(--xc-safe-left));
      }

      p,
      ul {
        margin: 0;
      }

      .origin {
        padding: 4px 0 10px;
        color: var(--xc-ink-2);
      }

      .origin b {
        color: var(--xc-ink);
      }

      .keyboard .origin {
        display: none;
      }

      .advice {
        padding: 12px 0;
      }

      ul {
        padding: 0;
        border-top: 1px solid var(--xc-control);
        list-style: none;
      }

      li {
        border-bottom: 1px solid var(--xc-control);
      }

      xc-ratio-row {
        scroll-margin-top: 6px; /* the focus ring of its line */
      }

      xc-ratio {
        padding: 0 8px 8px;
      }

      .bin {
        display: grid;
        place-items: center;
        width: var(--xc-touch);
        height: var(--xc-touch);
      }

      .removed {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        position: relative; /* for .spoken */
        min-height: 61px; /* as a row with its border */
        padding: 4px 4px 4px 34px; /* below the fraction of a row */
      }

      #removed {
        min-width: 0;
        overflow-wrap: anywhere;
      }

      .spoken {
        ${VISUALLY_HIDDEN}
      }

      .button {
        display: flex;
        flex: none;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: var(--xc-touch);
        padding: 4px min(14px, 3.4cqi);
        background: var(--xc-control);
        font-weight: 600;
        line-height: 1.15;
      }

      .add .button {
        width: 100%;
      }

      .primary {
        background: var(--xc-accent);
        color: var(--xc-on-accent);
      }

      .button[aria-disabled] {
        color: var(--xc-ink-2);
        cursor: default;
      }

      @container app ${WIDE} {
        .tab:not(.keyboard) {
          grid-template: minmax(0, 1fr) / minmax(0, 644fr) minmax(0, 396fr);
          column-gap: clamp(20px, 3cqi, 32px);
          width: 100%;
          max-width: 1088px;
          margin-inline: auto;
          padding: 0 max(24px, var(--xc-safe-right)) 0 max(24px, var(--xc-safe-left));
        }

        /* As wide as Add ratio, with room for the focus rings */
        .tab:not(.keyboard) .scroller {
          margin-inline: -6px;
          padding-inline: 6px;
        }

        .tab:not(.keyboard) .add {
          padding-inline: 0;
        }

        .add {
          padding-bottom: 24px;
        }

        /* Level with the text above the list */
        .tab:not(.keyboard) xc-chord-ratio {
          align-self: start;
          max-height: 100%;
          padding-top: 24px;
        }

        @container app ${LOW} {
          .tab:not(.keyboard) xc-chord-ratio {
            padding-top: 8px;
          }
        }
      }

      /* The line with the chord ratio has a button for it */
      .keyboard .add {
        display: none;
      }

      @container app ${ONE_LINE} {
        .add {
          display: none;
        }
      }
    `,
  ];

  @property({ attribute: false }) value!: Chord;

  @consume({ context: keyboardContext, subscribe: true })
  @state()
  private _isKeyboardOpen = false;

  /** The last ratio that was removed, and where it was. Undo brings it back until another one is added or removed. */
  @state() private _removed: Removed | undefined;

  @query('.scroller') private readonly _scroller!: HTMLElement;
  /** Of the open row. */
  @query('xc-ratio') private readonly _editor!: XcRatio | null;
  @query('.removed button') private readonly _undo!: HTMLButtonElement;
  @queryAll('xc-ratio-row') private readonly _rows!: NodeListOf<XcRatioRow>;

  /**
   * One for each ratio, so that its row stays the same when others come and go: a box keeps the focus, and a swipe its
   * ratio. The ratios can't be the keys, because they can be equal, and typing replaces them.
   */
  #keys: readonly number[] = [];
  #nextKey = 0;

  /** It is around the whole tab: whatever is under the list moves with its height. */
  readonly #doubleClick = new DoubleClickGuard();
  readonly #openRow = new OpenRow(this, this.#doubleClick, () => [this._scroller]);

  /** Scrolls to the last ratio, for one that was sent here. It stays closed, and the focus stays where it is. */
  async showLast(): Promise<void> {
    await this.updateComplete;
    const row = [...this._rows].at(-1);
    await row?.updateComplete;
    row?.show();
  }

  /**
   * Call it before changing the state of this tab: the parent is then the first to render, so that the next update of
   * the tab has both the new value and the new state.
   */
  #change(ratios: readonly RatioText[]): void {
    emit(this, 'xc-change', { value: { ratios } });
  }

  #onRatioChange(index: number, event: XcRatioChange): void {
    event.stopPropagation(); // the change of this tab is another one
    this.#change(this.value.ratios.map((ratio, i) => (i === index ? event.detail.value : ratio)));
  }

  /** Keeps the focus in the box, so that the on-screen keyboard stays open. */
  readonly #keepFocus = (event: Event): void => event.preventDefault();

  /** The focus must not be lost with the ratio that closes. From a box it goes to the next one: the keyboard stays open. */
  async #toggle(index: number, event: Event): Promise<void> {
    const line = event.composedPath()[0] as HTMLElement;
    const hasFocus = this._editor?.matches(':focus-within') ?? false;
    const isTyping = this._editor?.isTyping ?? false;
    const toggled = this.#openRow.toggle(index, event);
    if (hasFocus && isTyping && this.#openRow.index !== undefined) {
      await this.#edit();
      await toggled;
      showFocusedBox(); // there may be no room for the line above it
    } else if (hasFocus) {
      line.focus({ focusVisible: isKeyboardInUse() });
    }
  }

  /**
   * Shows the open ratio, and focuses its numerator. This has to happen within the tap, or iOS doesn't open the keyboard:
   * so wait for nothing but updates.
   */
  async #edit(): Promise<void> {
    await this.updateComplete;
    const row = this._rows[this.#openRow.index!]!;
    await row.updateComplete;
    await this._editor!.updateComplete;
    row.show();
    this._editor!.focus({ preventScroll: true }); // the box scrolls by itself
  }

  /** `button` is the one that was pressed: under the list, or in the line with the chord ratio. */
  #add(button: HTMLElement): void {
    const { ratios } = this.value;
    if (ratios.length >= MAX_CHORD_RATIOS) {
      return;
    }
    this.#doubleClick.start(button.getBoundingClientRect());
    this.#change([...ratios, NEW_RATIO]);
    this._removed = undefined;
    this.#openRow.index = ratios.length;
    void this.#edit();
  }

  /**
   * The row with Undo takes its place, and gets the focus. Only a number of another row keeps it, so that the on-screen
   * keyboard stays open.
   */
  async #remove(key: number): Promise<void> {
    const index = this.#keys.indexOf(key);
    if (index < 0) {
      return; // it was removed in another way while it was sliding out
    }
    const { ratios } = this.value;
    const { top } = this._rows[index]!.getBoundingClientRect();
    const open = this.#openRow.index;
    const isTypingElsewhere = open !== index && (this._editor?.isTyping ?? false);
    this.#change(ratios.filter((_, i) => i !== index));
    this.#keys = this.#keys.filter((other) => other !== key);
    this._removed = { ratio: ratios[index]!, key, index, isAnnounced: isTypingElsewhere };
    this.#openRow.index = open === index ? undefined : open !== undefined && open > index ? open - 1 : open;
    if (!this.isConnected) {
      return; // the user has left the tab while it was sliding out
    }
    await this.updateComplete;
    if (!isTypingElsewhere) {
      this._undo.focus({ preventScroll: true, focusVisible: isKeyboardInUse() });
    }
    const row = this._undo.parentElement!;
    await new Promise(requestAnimationFrame); // the rows above may have another height
    keepInPlace(row, top, [this._scroller]);
    if (!isTypingElsewhere) {
      row.scrollIntoView({ block: 'nearest' }); // otherwise it could move the box out of view
    }
  }

  #onBin(key: number, event: Event): void {
    this.#doubleClick.start((event.currentTarget as HTMLElement).getBoundingClientRect());
    void this.#remove(key);
  }

  readonly #restore = async (event: Event): Promise<void> => {
    const { ratios } = this.value;
    const { ratio, key, index } = this._removed!;
    const open = this.#openRow.index;
    this.#doubleClick.start((event.currentTarget as HTMLElement).getBoundingClientRect());
    this.#change([...ratios.slice(0, index), ratio, ...ratios.slice(index)]);
    this.#keys = [...this.#keys.slice(0, index), key, ...this.#keys.slice(index)];
    this._removed = undefined;
    this.#openRow.index = open !== undefined && open >= index ? open + 1 : open;
    await this.updateComplete;
    this._rows[index]!.focus({ focusVisible: isKeyboardInUse() });
  };

  /** A ratio that was added, here or in another tab, is the last one. */
  override willUpdate(): void {
    const { length } = this.value.ratios;
    if (this.#keys.length !== length) {
      this.#keys = Array.from({ length }, (_, index) => this.#keys[index] ?? this.#nextKey++);
    }
  }

  /** Before the ratio that has this position now. */
  #renderRemoved(index: number): TemplateResult | typeof nothing {
    if (this._removed?.index !== index) {
      return nothing;
    }
    const { ratio } = this._removed;
    return html`
      <li class="removed" data-unsaved>
        <span id="removed">
          <span aria-hidden="true">Removed ${formatRatioText(ratio)}</span>
          <span class="spoken">Removed ${speakRatioText(ratio)}</span>
        </span>
        <button
          type="button"
          class="button"
          aria-describedby="removed"
          @mousedown=${this.#keepFocus}
          @keydown=${ignoreHeldEnter}
          @click=${this.#restore}
        >
          Undo
        </button>
      </li>
    `;
  }

  #renderRow(ratio: RatioText, index: number): TemplateResult {
    const isOpen = index === this.#openRow.index;
    const key = this.#keys[index]!;
    return html`
      <li>
        <xc-ratio-row
          .value=${ratio}
          ?open=${isOpen}
          removable
          @xc-toggle=${(event: Event) => void this.#toggle(index, event)}
          @xc-remove=${() => void this.#remove(key)}
          >${
            isOpen
              ? html`
                  <xc-ratio
                    .value=${ratio}
                    .targets=${TARGETS}
                    @xc-change=${(event: XcRatioChange) => this.#onRatioChange(index, event)}
                  >
                    <button
                      slot="lead"
                      type="button"
                      class="bin"
                      aria-label="Remove from chord"
                      @mousedown=${this.#keepFocus}
                      @click=${(event: Event) => this.#onBin(key, event)}
                    >
                      <xc-icon name="bin"></xc-icon>
                    </button>
                  </xc-ratio>
                `
              : nothing
          }</xc-ratio-row
        >
      </li>
    `;
  }

  #renderList(): TemplateResult {
    const { ratios } = this.value;
    return html`
      <ul role="list">
        ${repeat(
          ratios,
          (_, index) => this.#keys[index],
          (ratio, index) => [this.#renderRemoved(index), this.#renderRow(ratio, index)],
        )}
        ${this.#renderRemoved(ratios.length)}
      </ul>
    `;
  }

  #renderAdd(): TemplateResult {
    const { length } = this.value.ratios;
    const isFull = length >= MAX_CHORD_RATIOS;
    // Not `disabled`, which would drop the focus
    return html`
      <div class="add">
        <button
          type="button"
          class=${classMap({ button: true, primary: length === 0 })}
          aria-disabled=${isFull ? 'true' : nothing}
          @mousedown=${this.#keepFocus}
          @click=${(event: Event) => this.#add(event.currentTarget as HTMLElement)}
        >
          ${isFull ? `${MAX_CHORD_RATIOS} ratios is the most` : html`<xc-icon name="plus"></xc-icon>Add ratio`}
        </button>
      </div>
    `;
  }

  /** The live region stays, and its content is new for each ratio: the same text twice would be announced only once. */
  #renderStatus(): TemplateResult {
    const removed = this._removed;
    return html`
      <div class="spoken" role="status">
        ${
          removed?.isAnnounced === true
            ? keyed(removed.key, html`<p>Removed ${speakRatioText(removed.ratio)}</p>`)
            : nothing
        }
      </div>
    `;
  }

  override render() {
    const isEmpty = this.value.ratios.length === 0;
    return html`
      <div class=${classMap({ tab: true, keyboard: this._isKeyboardOpen })} @click=${this.#doubleClick}>
        <div class="list">
          <div class="scroller">
            <p class="origin">Measured from <b>1/1</b>, which is always in the chord.</p>
            ${isEmpty && this._removed === undefined ? nothing : this.#renderList()}
            ${
              isEmpty
                ? html`<p class="advice">Add ratios to build a chord. For a major triad, add 5/4 and 3/2.</p>`
                : nothing
            }
          </div>
          ${this.#renderAdd()}
        </div>
        <xc-chord-ratio
          .ratios=${this.value.ratios}
          @xc-add=${(event: Event) => this.#add(event.composedPath()[0] as HTMLElement)}
        ></xc-chord-ratio>
        ${this.#renderStatus()}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-chord-tab': XcChordTab;
  }
}
