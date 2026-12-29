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
import { customElement, property, query, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import { quote, speakRatio } from '../core/format.ts';
import { parsePastedRatio, parseRatioText, type RatioText } from '../core/input.ts';
import { centsOf } from '../core/interval-size.ts';
import { canBeInput, MAX_CHORD_RATIOS } from '../core/limits.ts';
import { audibility, baseFrequencyOf, chordFrequencies } from '../core/notes.ts';
import { formatRatio, invert, normalize, reduce, type Ratio } from '../core/ratio.ts';
import type { Settings, TabId } from '../core/state/app-state.ts';
import type { ClipboardRead, PlayRequest } from '../platform/ports.ts';
import { chordFullContext, servicesContext, settingsContext, type Services } from './contexts.ts';
import { emit } from './emit.ts';
import { pressEnd } from './last-input.ts';
import { baseStyles, listStyles } from './styles.ts';
import { tabById } from './tabs.ts';
import './xc-icon.ts';
import './xc-sheet.ts';
import type { XcSheet } from './xc-sheet.ts';

export type XcRatioSheetChange = CustomEvent<{ readonly value: RatioText }>;
export type XcRatioSheetSend = CustomEvent<{ readonly ratio: Ratio; readonly target: TabId }>;
export type XcRatioSheetPlay = CustomEvent<{ readonly mode: PlayRequest['mode'] }>;

/** A longer ratio doesn't fit in its line and is left out. */
const MAX_SHOWN_CHARACTERS = 24;

/** How long "Copied" is shown before the sheet closes, in ms. */
const COPIED_FOR = 900;

const TRANSFORMS = [
  ['Normalize', normalize],
  ['Simplify', reduce],
  ['Invert', invert],
] as const;

const PLAY_MODES = [
  ['Together', 'together'],
  ['One at a time', 'oneAtATime'],
] as const;

/** What the last choice has led to, if it didn't close the sheet at once. */
type Feedback =
  { readonly kind: 'copied' | 'notCopied' } | { readonly kind: 'notPasted'; readonly error: string } | undefined;

/** The menu of a ratio: of `value`, which it can change, or of `ratio`, which is read-only. */
@customElement('xc-ratio-sheet')
export class XcRatioSheet extends LitElement {
  static override styles = [
    baseStyles,
    listStyles,
    css`
      li {
        position: relative;
      }

      button:disabled {
        opacity: 0.4;
      }

      .shown {
        margin-left: auto;
        color: var(--xc-ink-2);
        font-weight: 400;
        text-align: right;
        overflow-wrap: anywhere;
      }

      /* Over the button and not in it, where screen readers wouldn't announce it */
      [role='status'] {
        position: absolute;
        inset: 0 14px 0 auto;
        display: flex;
        align-items: center;
        gap: 6px;
        color: var(--xc-accent);
        font-weight: 600;
        pointer-events: none;
      }

      p {
        display: flex;
        align-items: center;
        gap: 6px;
        margin: 0;
        padding: 8px 14px; /* the focus ring of the button above reaches 5 px into it */
        color: var(--xc-error);
        font-weight: 600;
        line-height: 1.2;
      }

      p span {
        min-width: 0;
        overflow-wrap: anywhere;
      }

      .buttons {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
      }

      .targets {
        grid-template-columns: repeat(auto-fit, minmax(calc(88 * var(--xc-u)), 1fr));
      }

      .buttons button {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: var(--xc-touch);
        padding: 4px 8px;
        background: var(--xc-control);
        font-weight: 600;
        line-height: 1.15;
      }

      .buttons xc-icon {
        color: var(--xc-accent);
      }

      .send {
        display: grid;
        gap: 8px;
      }

      h3 {
        margin: 0;
        font-size: inherit;
        font-weight: 600;
      }

      .note {
        padding: 0;
        color: var(--xc-ink-2);
        font-weight: 400;
      }
    `,
  ];

  @property({ attribute: false }) value: RatioText | undefined;
  @property({ attribute: false }) ratio: Ratio | undefined;
  /** The tabs that the ratio can be sent to. */
  @property({ attribute: false }) targets: readonly TabId[] = [];

  @consume({ context: servicesContext })
  private _services!: Services;

  @consume({ context: settingsContext, subscribe: true })
  @state()
  private _settings!: Settings;

  @consume({ context: chordFullContext, subscribe: true })
  @state()
  private _isChordFull = false;

  @state() private _feedback: Feedback;

  @query('xc-sheet') private readonly _sheet!: XcSheet;

  #closeTimer: ReturnType<typeof setTimeout> | undefined;
  /** Counts the choices and the times that the sheet was closed: an answer of the clipboard may come too late. */
  #choice = 0;

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#reset();
  }

  show(opener: HTMLElement): void {
    this._sheet.show(opener);
  }

  close(): void {
    this._sheet.close();
  }

  /**
   * Returns the number of the new choice. What the last one has led to stays until there is an answer: without its error,
   * the sheet would be lower, and a second tap in the same place would press another item.
   */
  #choose(): number {
    clearTimeout(this.#closeTimer);
    return ++this.#choice;
  }

  #reset(): void {
    this.#choose();
    this._feedback = undefined;
  }

  readonly #onSheetClose = (): void => this.#reset();

  async #copy(ratio: Ratio): Promise<void> {
    const choice = this.#choose();
    const isCopied = await this._services.clipboard.writeText(formatRatio(ratio));
    if (!isCopied) {
      await pressEnd();
    }
    if (choice !== this.#choice) {
      return;
    }
    this._feedback = { kind: isCopied ? 'copied' : 'notCopied' };
    if (isCopied) {
      this.#closeTimer = setTimeout(() => this.close(), COPIED_FOR);
    }
  }

  async #paste(): Promise<void> {
    const choice = this.#choose();
    const pasted = readRatio(await this._services.clipboard.readText()); // still inside the tap
    if (typeof pasted === 'string') {
      await pressEnd(); // a tap beside the Paste bubble of Safari refuses when it starts, not when it ends
    }
    if (choice !== this.#choice) {
      return;
    }
    if (typeof pasted === 'string') {
      this._feedback = { kind: 'notPasted', error: pasted };
    } else {
      this.#change(pasted);
    }
  }

  #change(value: RatioText): void {
    emit(this, 'xc-change', { value });
    this.close();
  }

  #play(mode: PlayRequest['mode']): void {
    emit(this, 'xc-play', { mode });
    this.close();
  }

  #isAudible(ratio: Ratio): boolean {
    return audibility(chordFrequencies(baseFrequencyOf(this._settings.baseNote), [centsOf(ratio)])) === 'audible';
  }

  /** Each time a new element: screen readers wouldn't announce the same error again in the old one. */
  #renderError(text: string) {
    return keyed(this._feedback, html`<p role="alert"><xc-icon name="warning"></xc-icon><span>${text}</span></p>`);
  }

  #renderCopy(ratio: Ratio | undefined): TemplateResult {
    const isCopied = this._feedback?.kind === 'copied';
    const shown = shownRatio(ratio);
    return html`
      <li>
        <button
          type="button"
          aria-label=${nameOf('Copy', ratio)}
          ?disabled=${ratio === undefined}
          @click=${() => void this.#copy(ratio!)}
        >
          Copy ${isCopied ? nothing : html`<span class="shown">${shown}</span>`}
        </button>
        <span role="status">${isCopied ? html`<xc-icon name="check"></xc-icon>Copied` : nothing}</span>
        ${this._feedback?.kind === 'notCopied' ? this.#renderError('The ratio could not be copied.') : nothing}
      </li>
    `;
  }

  #renderPaste(): TemplateResult {
    return html`
      <li>
        <button type="button" @click=${() => void this.#paste()}>Paste</button>
        ${this._feedback?.kind === 'notPasted' ? this.#renderError(this._feedback.error) : nothing}
      </li>
    `;
  }

  #renderTransform(name: string, transform: (ratio: Ratio) => Ratio, ratio: Ratio | undefined): TemplateResult {
    const result = ratio && transform(ratio);
    const isUseful = ratio !== undefined && result !== undefined && formatRatio(result) !== formatRatio(ratio);
    return html`
      <li>
        <button
          type="button"
          aria-label=${nameOf(name, result)}
          ?disabled=${!isUseful}
          @click=${() => this.#change({ numerator: `${result!.numerator}`, denominator: `${result!.denominator}` })}
        >
          ${name} <span class="shown">${shownRatio(result)}</span>
        </button>
      </li>
    `;
  }

  #renderTargets(ratio: Ratio | undefined, isTooLong: boolean): TemplateResult {
    const isUnusable = ratio === undefined || isTooLong;
    const isChordFull = this._isChordFull && this.targets.includes('chord');
    return html`
      <div class="send">
        <h3>Send to</h3>
        <div class="buttons targets">
          ${this.targets.map((target) => {
            const { name } = tabById(target);
            return html`
              <button
                type="button"
                aria-label="Send to ${name}"
                ?disabled=${isUnusable || (isChordFull && target === 'chord')}
                @click=${() => emit(this, 'xc-send', { ratio, target })}
              >
                ${name}
              </button>
            `;
          })}
        </div>
        ${isTooLong ? html`<p class="note">Too long to send: over 60 digits.</p>` : nothing}
        ${
          isChordFull && !isUnusable
            ? html`<p class="note">The chord has ${MAX_CHORD_RATIOS} ratios, which is the most it can have.</p>`
            : nothing
        }
      </div>
    `;
  }

  override render() {
    const isReadOnly = this.ratio !== undefined;
    const parsed = this.value && parseRatioText(this.value);
    const ratio = this.ratio ?? (parsed?.ok ? parsed.value : undefined);
    const isTooLong = ratio ? !canBeInput(ratio) : parsed?.ok === false && parsed.error.error === 'tooLong';
    const isAudible = ratio !== undefined && this.#isAudible(ratio);
    return html`
      <xc-sheet heading=${`Ratio ${shownRatio(ratio)}`.trim()} @xc-sheet-close=${this.#onSheetClose}>
        <ul role="list">
          ${this.#renderCopy(ratio)}
          ${
            isReadOnly
              ? nothing
              : html`
                  ${this.#renderPaste()}
                  ${TRANSFORMS.map(([name, transform]) => this.#renderTransform(name, transform, ratio))}
                `
          }
        </ul>
        <div class="buttons play">
          ${PLAY_MODES.map(
            ([name, mode]) => html`
              <button type="button" ?disabled=${!isAudible} @click=${() => this.#play(mode)}>
                <xc-icon name="play"></xc-icon>${name}
              </button>
            `,
          )}
        </div>
        ${this.targets.length > 0 ? this.#renderTargets(ratio, isTooLong) : nothing}
      </xc-sheet>
    `;
  }
}

/** The ratio, or what is wrong. */
function readRatio(read: ClipboardRead): RatioText | string {
  if (!read.ok) {
    return read.reason === 'empty'
      ? 'The clipboard is empty. Copy something like 5/4 first.'
      : 'The clipboard could not be read. Allow pasting, or type the ratio.';
  }
  const parsed = parsePastedRatio(read.text);
  if (parsed.ok) {
    return parsed.value;
  }
  return parsed.error === 'tooLong'
    ? 'This ratio is too long: over 60 digits.'
    : `${quote(read.text)} is not a ratio. Copy something like 5/4 first.`;
}

/** Nothing if the ratio isn't valid, or too long. */
function shownRatio(ratio: Ratio | undefined): string {
  const text = ratio === undefined ? '' : formatRatio(ratio);
  return text.length <= MAX_SHOWN_CHARACTERS ? text : '';
}

/** What a screen reader says for an item: the ratio is spoken if it is shown. */
function nameOf(item: string, ratio: Ratio | undefined): string {
  return ratio === undefined || shownRatio(ratio) === '' ? item : `${item} ${speakRatio(ratio)}`;
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-ratio-sheet': XcRatioSheet;
  }
}
