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
import { css, html, LitElement, nothing, type CSSResult, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, query, queryAll, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { keyed } from 'lit/directives/keyed.js';
import { chordRatioOf, formatChordRatio, termIndexOf, type ChordRatio } from '../core/chord.ts';
import { formatLongInteger, formatRatioText, speakChordRatio, speakRatioText } from '../core/format.ts';
import { parseRatioText, type RatioText } from '../core/input.ts';
import { centsOf } from '../core/interval-size.ts';
import { MAX_CHORD_RATIOS } from '../core/limits.ts';
import { audibility, baseFrequencyOf, chordFrequencies } from '../core/notes.ts';
import type { Ratio } from '../core/ratio.ts';
import type { Settings } from '../core/state/app-state.ts';
import type { PlayRequest } from '../platform/ports.ts';
import { keyboardContext, servicesContext, settingsContext, type Services } from './contexts.ts';
import { emit } from './emit.ts';
import { ignoreHeldEnter } from './held-enter.ts';
import { pressEnd } from './last-input.ts';
import { PLAY_MODES } from './play-modes.ts';
import { SpokenText } from './spoken-text.ts';
import { baseStyles, FOCUS_RING, ONE_LINE, ONLY_BOX, VERY_LOW, VISUALLY_HIDDEN, WIDE } from './styles.ts';
import './xc-icon.ts';

/** From here on, the chord ratio is smaller. */
const MIN_MEDIUM_CHARACTERS = 18;
/** Numbers with more digits make it smaller again, and narrower. */
const MAX_WIDE_DIGITS = 12;

/** An unfinished ratio with more characters may break after its slash: whole, it would make the line higher. */
const MAX_WHOLE_CHARACTERS = 13;

/** How long the check mark is shown after copying, in ms. */
const COPIED_FOR = 1500;

const REASONS = {
  tooHigh: 'Some notes are too high to play.',
  tooLow: 'Some notes are too low to play.',
} as const;

interface PlayButton {
  /** ▶ of the line has none. */
  readonly name?: string;
  readonly isAvailable: boolean;
  /** Whether a text says why it isn't available. */
  readonly hasReason: boolean;
  readonly isPlaying: boolean;
}

/** What the last copy has led to. */
type Feedback = { readonly isCopied: boolean } | undefined;

/** The one line that replaces the pane, for what `pane` selects. */
const lineStyles = (pane: CSSResult) => css`
  ${pane} {
    flex-direction: row;
    align-items: center;
    gap: 4px;
    min-height: 52px;
    padding: 0 max(8px, var(--xc-safe-right)) 0 max(16px, var(--xc-safe-left));
  }

  ${pane} :is(header, .error, .play) {
    display: none;
  }

  ${pane} .reason {
    ${VISUALLY_HIDDEN}
  }

  ${pane} .icon {
    display: grid;
  }

  ${pane} .content {
    flex: 1;
  }

  ${pane} .chord {
    --size: min(calc(22 * var(--xc-u)), 26px);

    flex-wrap: nowrap;
    max-height: none;
    overflow: auto hidden;
    padding-right: 20px; /* so that the last number isn't faded out */
    white-space: nowrap;
    scrollbar-width: none;
  }

  ${pane} .chord::-webkit-scrollbar {
    display: none;
  }

  ${pane} .number {
    flex: none;
    max-width: none;
  }

  ${pane} .fade {
    background: linear-gradient(to left, var(--xc-surface), transparent 20px);
  }
`;

/**
 * The chord ratio of a list of ratios, with buttons that copy and play it. While the on-screen keyboard is open, it is one
 * line, for the bottom edge of what is visible, which can also ask for another ratio.
 */
@customElement('xc-chord-ratio')
export class XcChordRatio extends LitElement {
  static override styles = [
    baseStyles,
    css`
      :host {
        display: block;
        position: relative; /* for what is visually hidden */
        min-width: 0;
      }

      /* The text for screen readers comes after the pane. Below it, the app would scroll by its pixel */
      .pane ~ .spoken {
        top: 0;
      }

      .pane {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 10px max(16px, var(--xc-safe-right)) 12px max(16px, var(--xc-safe-left));
        background: var(--xc-surface);
      }

      header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        min-height: var(--xc-touch);
      }

      h2,
      p {
        margin: 0;
      }

      h2 {
        font-size: inherit;
        font-weight: 600;
      }

      .icon {
        display: grid;
        flex: none;
        place-items: center;
        width: var(--xc-touch);
        height: var(--xc-touch);
      }

      /* Only in the line */
      .pane > .icon {
        display: none;
        color: var(--xc-accent);
      }

      .content {
        position: relative; /* for .fade */
        min-width: 0;
      }

      .chord {
        --size: calc(32 * var(--xc-u));

        display: flex;
        flex-wrap: wrap;
        row-gap: 6px;
        /* Three lines, or less where the list would have no room above it */
        max-height: clamp(calc(44 * var(--xc-u)), 100cqh - 400px, calc(110 * var(--xc-u)));
        margin-left: -4px;
        overflow: auto;
        padding-left: 4px; /* for a mark that is wider than its number */
        font-size: var(--size);
        font-weight: 600;
        line-height: 1.1;
      }

      .medium {
        --size: calc(24 * var(--xc-u));
      }

      .long {
        --size: calc(20 * var(--xc-u));

        font-stretch: 75%;
      }

      .number {
        display: inline-grid;
        justify-items: center;
        max-width: 100%;
      }

      i {
        padding: 0 0.12em;
        font-style: normal;
      }

      /* It takes no room, so that the numbers stand as close as without it */
      small {
        display: flex;
        justify-content: center;
        width: 0;
        color: var(--xc-needle);
        font-size: min(var(--xc-text-xs), 14px);
        line-height: 1.2;
      }

      /* In the middle of the number, without the colon */
      .number:not(:last-child) small {
        margin-right: calc(0.57 * var(--size));
      }

      .chord:focus-visible {
        outline: none;
      }

      /* Over the chord ratio, whose own ring would scroll with it or be faded out */
      .fade {
        position: absolute;
        inset: 0;
        pointer-events: none;
      }

      .chord:focus-visible + .fade {
        ${FOCUS_RING}
      }

      .text {
        display: flex;
        align-items: center;
        gap: 6px;
        line-height: 1.2;
        overflow-wrap: anywhere;
      }

      .text span {
        min-width: 0;
      }

      /* A number, or all of a short ratio, breaks only if it is wider than the line */
      .unfinished b {
        display: inline-block;
        max-width: 100%;
        font-weight: inherit;
      }

      .none,
      .reason {
        color: var(--xc-ink-2);
      }

      .unfinished,
      .error {
        color: var(--xc-error);
        font-weight: 600;
      }

      .play {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }

      .play button {
        display: flex;
        flex: 1 1 0;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: var(--xc-touch);
        padding: 4px min(14px, 3.4cqi);
        background: var(--xc-control);
        font-weight: 600;
        line-height: 1.15;
      }

      .play xc-icon {
        color: var(--xc-accent);
      }

      button[aria-pressed='true'] {
        background: var(--xc-accent);
      }

      button[aria-pressed='true'],
      button[aria-pressed='true'] xc-icon {
        color: var(--xc-on-accent);
      }

      button[aria-disabled] {
        opacity: 0.4;
        cursor: default;
      }

      .spoken {
        ${VISUALLY_HIDDEN}
      }

      @container app ${WIDE} {
        :host {
          display: flex;
          flex-direction: column;
        }

        /* In a low app, the chord ratio gets lower, too. If that isn't enough, as with large text, all of it scrolls */
        .pane:not(.keyboard) {
          overflow: auto;
          padding-inline: 16px;
          border-radius: var(--xc-r-body);
        }

        .pane:not(.keyboard) > * {
          flex: none;
        }

        .pane:not(.keyboard) .numbers {
          display: flex;
          flex: 0 1 auto;
          flex-direction: column;
          min-height: calc(44 * var(--xc-u));
        }

        .chord {
          max-height: calc(110 * var(--xc-u));
        }
      }

      ${lineStyles(css`.keyboard`)}

      @container app ${ONE_LINE} {
        ${lineStyles(css`.pane`)}
      }

      @container app ${VERY_LOW} {
        .keyboard {
          min-height: 44px;
        }

        .keyboard .chord {
          --size: min(calc(20 * var(--xc-u)), 22px);

          line-height: 1.05;
        }

        .keyboard .text {
          font-size: min(var(--xc-text-m), 17px);
        }
      }

      @container app ${ONLY_BOX} {
        .keyboard {
          display: none;
        }
      }
    `,
  ];

  /** As typed, and maybe not finished. */
  @property({ attribute: false }) ratios: readonly RatioText[] = [];

  @consume({ context: servicesContext })
  private _services!: Services;

  @consume({ context: settingsContext, subscribe: true })
  @state()
  private _settings!: Settings;

  @consume({ context: keyboardContext, subscribe: true })
  @state()
  private _isKeyboardOpen = false;

  @state() private _feedback: Feedback;

  @query('.chord') private readonly _chord!: HTMLElement | null;
  @queryAll('.number') private readonly _numbers!: NodeListOf<HTMLElement>;

  /** The ratios as numbers, if all are finished. */
  #ratios: readonly Ratio[] | undefined;
  #chord: ChordRatio | undefined;
  /** The position of the ratio in the list that was changed last. */
  #changed: number | undefined;
  /** How the current sound was started. */
  #mode: PlayRequest['mode'] | undefined;

  #copiedTimer: ReturnType<typeof setTimeout> | undefined;
  /** Counts the tries to copy: an answer of the clipboard may come after the next one. */
  #try = 0;

  #unsubscribe: (() => void) | undefined;
  readonly #spoken = new SpokenText(this);
  /** The pane becomes a line without an update, by its styles. */
  readonly #resizes = new ResizeObserver(() => this.#showChanged());

  override connectedCallback(): void {
    super.connectedCallback();
    this.#unsubscribe = this._services.player.subscribe(() => this.requestUpdate());
    this.#resizes.observe(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#unsubscribe?.();
    this.#resizes.disconnect();
    this._services.player.stop(this);
    clearTimeout(this.#copiedTimer);
    this.#try++;
  }

  override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('ratios')) {
      this.#read(changed.get('ratios') ?? this.ratios);
    }
    this.#spoken.follow(this.#chord === undefined || this.#isEmpty() ? '' : speakChordRatio(this.#chord));
  }

  /** The sound goes on if the chord is still the same. */
  #read(previous: readonly RatioText[]): void {
    const parsed = this.ratios.map(parseRatioText);
    const ratios = parsed.flatMap((ratio) => (ratio.ok ? [ratio.value] : []));
    const chord = ratios.length === parsed.length ? chordRatioOf(ratios) : undefined;
    if (!isSameChord(chord, this.#chord)) {
      this._services.player.stop(this);
    }
    this.#ratios = chord && ratios;
    this.#chord = chord;
    const isRemoved = this.ratios.length < previous.length;
    const index = this.ratios.findIndex((ratio, i) => ratio !== previous[i]);
    this.#changed = isRemoved || index === -1 ? undefined : index;
  }

  /** Only 1/1 is there. */
  #isEmpty(): boolean {
    return this.#chord?.terms.length === 1;
  }

  override updated(changed: PropertyValues<this>): void {
    if (changed.has('ratios')) {
      this.#showChanged();
    }
  }

  /** In the line, scrolls the number of the changed ratio to the middle. Lets the arrow keys scroll what doesn't fit. */
  #showChanged(): void {
    const chord = this._chord;
    if (chord === null) {
      return;
    }
    const isScrollable = chord.scrollWidth > chord.clientWidth || chord.scrollHeight > chord.clientHeight;
    chord.toggleAttribute('tabindex', false);
    if (this._isKeyboardOpen || isScrollable) {
      chord.tabIndex = 0;
    }
    if (this.#changed !== undefined) {
      const number = this._numbers[termIndexOf(this.#chord!, this.#ratios![this.#changed]!)]!;
      const { left, width } = number.getBoundingClientRect();
      const outer = chord.getBoundingClientRect();
      chord.scrollLeft += left + width / 2 - (outer.left + outer.width / 2);
    }
  }

  /** Keeps the focus in the box, so that the on-screen keyboard stays open. */
  readonly #keepFocus = (event: Event): void => {
    const isText = this._chord?.contains(event.target as Node) ?? false;
    if (this._isKeyboardOpen || !isText) {
      event.preventDefault();
    }
  };

  /** What the last try has led to stays until this one has an answer. */
  readonly #copy = async (): Promise<void> => {
    clearTimeout(this.#copiedTimer);
    const current = ++this.#try;
    const isCopied = await this._services.clipboard.writeText(formatChordRatio(this.#chord!));
    if (!isCopied) {
      await pressEnd(); // the error moves the button
    }
    if (current !== this.#try) {
      return;
    }
    this._feedback = { isCopied };
    if (isCopied) {
      this.#copiedTimer = setTimeout(() => (this._feedback = undefined), COPIED_FOR);
    }
  };

  #isPlaying(): boolean {
    return this._services.player.current === this;
  }

  #frequencies(): readonly number[] {
    return chordFrequencies(baseFrequencyOf(this._settings.baseNote), this.#ratios!.map(centsOf));
  }

  #play(mode: PlayRequest['mode']): void {
    this.#mode = mode;
    this._services.player.play(this, { frequencies: this.#frequencies(), mode });
    this.requestUpdate(); // the player doesn't tell when only the mode is another one
  }

  readonly #add = (event: Event): void => {
    if (this.ratios.length < MAX_CHORD_RATIOS) {
      emit(event.currentTarget as HTMLElement, 'xc-add');
    }
  };

  /** Not `disabled`: a tap on such a button while typing would take the focus from the box. */
  #renderPlay(mode: PlayRequest['mode'], { isAvailable, hasReason, isPlaying, name }: PlayButton): TemplateResult {
    const toggle = (): void => {
      if (isPlaying) {
        this._services.player.stop(this);
      } else if (isAvailable) {
        this.#play(mode);
      }
    };
    return html`
      <button
        type="button"
        class=${name === undefined ? 'icon' : nothing}
        aria-label=${name === undefined ? 'Play chord' : nothing}
        aria-pressed=${isAvailable ? isPlaying : nothing}
        aria-disabled=${isAvailable ? nothing : 'true'}
        aria-describedby=${hasReason ? 'reason' : nothing}
        @keydown=${ignoreHeldEnter}
        @click=${toggle}
      >
        <xc-icon name=${isPlaying ? 'stop' : 'play'}></xc-icon>${name}
      </button>
    `;
  }

  #renderHeader(canCopy: boolean): TemplateResult {
    const isCopied = canCopy && this._feedback?.isCopied === true;
    return html`
      <header>
        <h2>Chord ratio</h2>
        ${
          canCopy
            ? html`
                <button type="button" class="icon" aria-label="Copy chord ratio" @click=${this.#copy}>
                  <xc-icon name=${isCopied ? 'check' : 'copy'}></xc-icon>
                </button>
              `
            : nothing
        }
        <span class="spoken" role="status">${isCopied ? 'Copied' : nothing}</span>
      </header>
      ${
        canCopy && this._feedback?.isCopied === false
          ? keyed(
              this._feedback, // a new element each time, or screen readers wouldn't announce the same error again
              html`
                <p class="text error" role="alert">
                  <xc-icon name="warning"></xc-icon><span>The chord ratio could not be copied.</span>
                </p>
              `,
            )
          : nothing
      }
    `;
  }

  #renderChord({ terms, rootIndex }: ChordRatio): TemplateResult {
    const numbers = terms.map(formatLongInteger);
    const isLong = `${terms.at(-1)}`.length > MAX_WIDE_DIGITS;
    const isMedium = !isLong && numbers.join(':').length >= MIN_MEDIUM_CHARACTERS;
    const spoken = speakChordRatio({ terms, rootIndex });
    // The numbers are hidden from screen readers, which would read all their digits
    return html`
      <div class=${classMap({ chord: true, medium: isMedium, long: isLong })} role="group" aria-label=${spoken}>
        <span class="spoken">${spoken}</span>
        ${numbers.map(
          (number, i) =>
            html`<span class="number" aria-hidden="true"
              ><span>${number}${i < numbers.length - 1 ? html`<i>:</i>` : nothing}</span
              >${i === rootIndex ? html`<small>1/1</small>` : nothing}</span
            >`,
        )}
      </div>
      <div class="fade"></div>
    `;
  }

  #renderContent(): TemplateResult {
    if (this.#chord === undefined) {
      const unfinished = this.ratios.find((ratio) => !parseRatioText(ratio).ok)!;
      const shown = formatRatioText(unfinished);
      const [numerator, denominator] = shown.split('/');
      const parts = html`<b>${numerator}/</b><b>${denominator}</b>`;
      const isShort = shown.length <= MAX_WHOLE_CHARACTERS;
      return html`
        <p class="text unfinished">
          <xc-icon name="warning"></xc-icon>
          <span aria-hidden="true">Complete the ratio ${isShort ? html`<b>${parts}</b>` : parts} first.</span>
          <span class="spoken">Complete the ratio ${speakRatioText(unfinished)} first.</span>
        </p>
      `;
    }
    return this.#isEmpty() ? html`<p class="text none">Only 1/1 so far.</p>` : this.#renderChord(this.#chord);
  }

  override render() {
    const hasNotes = this.#chord !== undefined && !this.#isEmpty();
    const heard = hasNotes ? audibility(this.#frequencies()) : 'audible';
    const hasReason = heard !== 'audible';
    const isAvailable = hasNotes && !hasReason;
    const isPlaying = this.#isPlaying();
    const isFull = this.ratios.length >= MAX_CHORD_RATIOS;
    return html`
      <section
        class=${classMap({ pane: true, keyboard: this._isKeyboardOpen })}
        aria-label="Chord ratio"
        @mousedown=${this.#keepFocus}
      >
        ${this.#renderHeader(hasNotes)}
        <div class=${classMap({ content: true, numbers: hasNotes })}>${this.#renderContent()}</div>
        <div class="play">
          ${PLAY_MODES.map(({ name, mode }) =>
            this.#renderPlay(mode, { name, isAvailable, hasReason, isPlaying: isPlaying && mode === this.#mode }),
          )}
        </div>
        ${this.#renderPlay(this._settings.playMode, { isAvailable, hasReason, isPlaying })}
        <button
          type="button"
          class="icon"
          aria-label=${isFull ? `${MAX_CHORD_RATIOS} ratios is the most` : 'Add ratio'}
          aria-disabled=${isFull ? 'true' : nothing}
          @click=${this.#add}
        >
          <xc-icon name="plus"></xc-icon>
        </button>
        ${hasReason ? html`<p id="reason" class="reason">${REASONS[heard]}</p>` : nothing}
      </section>
      <span class="spoken" aria-live="polite">${this.#spoken.current}</span>
    `;
  }
}

function isSameChord(a: ChordRatio | undefined, b: ChordRatio | undefined): boolean {
  return a?.rootIndex === b?.rootIndex && a?.terms.join() === b?.terms.join();
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-chord-ratio': XcChordRatio;
  }
}
