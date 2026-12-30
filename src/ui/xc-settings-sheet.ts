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

import { css, html, LitElement, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { live } from 'lit/directives/live.js';
import { version } from '../../package.json';
import { formatFrequency } from '../core/format.ts';
import { parseDecimalInRange } from '../core/input.ts';
import { A4_RANGE, BASE_FREQUENCY_RANGE, OCTAVE_RANGE, type Range } from '../core/limits.ts';
import { audibility, baseFrequencyOf, type BaseNote, NOTE_NAMES } from '../core/notes.ts';
import type { Settings } from '../core/state/app-state.ts';
import { emit } from './emit.ts';
import { keepFocusInBox } from './keep-focus.ts';
import { PLAY_MODES } from './play-modes.ts';
import { baseStyles, linkStyles, VERY_LOW } from './styles.ts';
import './xc-icon.ts';
import './xc-segmented.ts';
import type { SegmentedOption, XcSegmentedChange } from './xc-segmented.ts';
import './xc-sheet.ts';
import type { XcSheet } from './xc-sheet.ts';
import './xc-text-field.ts';
import type { XcTextFieldChange } from './xc-text-field.ts';

export type XcSettingsSheetChange = CustomEvent<{ readonly value: Settings }>;

/** The settings that are typed. */
type NumberSetting = 'a4' | 'frequency';

const RANGES: Readonly<Record<NumberSetting, Range>> = { a4: A4_RANGE, frequency: BASE_FREQUENCY_RANGE };

const KINDS: readonly (SegmentedOption & { readonly value: BaseNote['kind'] })[] = [
  { value: 'note', label: 'Note', content: 'Note' },
  { value: 'frequency', label: 'Frequency', content: 'Frequency' },
];

const MODES: readonly SegmentedOption[] = PLAY_MODES.map(({ name, mode }) => ({
  value: mode,
  label: name,
  content: name,
}));

/** The page of this build, also offline. The iPhone app can't open its own in the browser, so it has the website's. */
const LICENSES =
  import.meta.env.MODE === 'native'
    ? 'https://calinburloiu.github.io/xenharmonic-calculator/licenses.html'
    : `${import.meta.env.BASE_URL}licenses.html`;

const OCTAVES = Array.from({ length: OCTAVE_RANGE.max - OCTAVE_RANGE.min + 1 }, (_, i) => OCTAVE_RANGE.min + i);

/** The settings. At their end is what the app has to say about itself, with the credits that the names need (NAME-5). */
@customElement('xc-settings-sheet')
export class XcSettingsSheet extends LitElement {
  static override styles = [
    baseStyles,
    linkStyles,
    css`
      section {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        justify-items: start;
        gap: 8px;
      }

      xc-segmented,
      xc-text-field,
      .note {
        width: 100%;
      }

      /* The fields share its rows, so the boxes are side by side also when a label breaks */
      .note {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.4fr);
        gap: 8px;
      }

      .note > * {
        display: grid;
        grid-template-rows: subgrid;
        grid-row: span 2;
      }

      .wrong > * {
        grid-row: span 3;
      }

      /* The error in one line: a second one could be behind the keyboard. If it is wider than its field, the last one of
         the row, it begins farther to the left, where the row is empty */
      @container app ${VERY_LOW} {
        .note xc-text-field::part(error) {
          justify-self: end;
          width: max-content;
          min-width: 100%;
        }
      }

      /* A phone on its side: at the usual text size, the error is as wide as its field */
      @container app (${VERY_LOW} and (width >= 480px)) {
        .note {
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 2fr);
        }
      }

      label {
        align-self: end;
        font-weight: 600;
      }

      /* Without the look of the system: WebKit would draw it 24px high. The arrow is made of two triangles */
      select {
        width: 100%;
        min-height: var(--xc-touch);
        margin: 0;
        padding: 0 26px 0 10px;
        border: 1px solid var(--xc-line);
        border-radius: var(--xc-r-control);
        appearance: none;
        background:
          linear-gradient(45deg, transparent 50%, currentColor 50%) right 16px center / 6px 6px no-repeat,
          linear-gradient(-45deg, transparent 50%, currentColor 50%) right 10px center / 6px 6px no-repeat,
          var(--xc-surface);
        color: inherit;
        font: inherit;
        font-size: var(--xc-text-l);
        letter-spacing: inherit;
      }

      /* A small phone held upright. Close is beside the fields, so each select is only as wide as its widest option: how
         wide ♯ and ♭ are depends on the system, because our font doesn't have them */
      @container app (${VERY_LOW} and (width < 480px)) {
        .note {
          grid-template-columns: max-content max-content minmax(0, 1fr);
        }

        select {
          padding: 0 22px 0 8px;
          background-position:
            right 14px center,
            right 8px center,
            0 0;
        }
      }

      h3,
      p {
        margin: 0;
      }

      h3 {
        font-size: var(--xc-text-m);
        font-weight: 600;
      }

      .outcome,
      .version {
        color: var(--xc-ink-2);
      }
    `,
  ];

  @property({ attribute: false }) settings!: Settings;

  /** As typed, valid or not. */
  @state() private _texts: Readonly<Record<NumberSetting, string>> = { a4: '', frequency: '' };

  @query('xc-sheet') private readonly _sheet!: XcSheet;

  /** What was wrong the last time is forgotten. */
  show(opener: HTMLElement): void {
    const { a4, frequency } = this.settings.baseNote;
    this._texts = { a4: String(a4), frequency: String(frequency) };
    this._sheet.show(opener);
  }

  close(): void {
    this._sheet.close();
  }

  #changeBaseNote(changed: Partial<BaseNote>): void {
    const { settings } = this;
    emit(this, 'xc-change', { value: { ...settings, baseNote: { ...settings.baseNote, ...changed } } });
  }

  readonly #onKindChange = (event: XcSegmentedChange): void => {
    event.stopPropagation(); // the change of this sheet is another one
    this.#changeBaseNote({ kind: event.detail.value as BaseNote['kind'] });
  };

  readonly #onNoteChange = (event: Event): void => {
    this.#changeBaseNote({ note: NOTE_NAMES[(event.currentTarget as HTMLSelectElement).selectedIndex]! });
  };

  readonly #onOctaveChange = (event: Event): void => {
    this.#changeBaseNote({ octave: OCTAVES[(event.currentTarget as HTMLSelectElement).selectedIndex]! });
  };

  #onNumberChange(setting: NumberSetting, event: XcTextFieldChange): void {
    event.stopPropagation();
    const text = event.detail.value;
    this._texts = { ...this._texts, [setting]: text };
    const parsed = parse(setting, text);
    if (parsed.ok && parsed.value !== this.settings.baseNote[setting]) {
      this.#changeBaseNote({ [setting]: parsed.value });
    }
  }

  readonly #onModeChange = (event: XcSegmentedChange): void => {
    event.stopPropagation();
    emit(this, 'xc-change', { value: { ...this.settings, playMode: event.detail.value as Settings['playMode'] } });
  };

  /** A number that has changed from outside replaces the text, unless that means the same. */
  override willUpdate(changed: PropertyValues<this>): void {
    if (!changed.has('settings')) {
      return;
    }
    const before = changed.get('settings')?.baseNote;
    for (const setting of ['a4', 'frequency'] as const) {
      const number = this.settings.baseNote[setting];
      const parsed = parse(setting, this._texts[setting]);
      if (number !== before?.[setting] && !(parsed.ok && parsed.value === number)) {
        this._texts = { ...this._texts, [setting]: String(number) };
      }
    }
  }

  #isWrong(setting: NumberSetting): boolean {
    return !parse(setting, this._texts[setting]).ok;
  }

  #renderNumber(setting: NumberSetting, label: string): TemplateResult {
    const { min, max } = RANGES[setting];
    return html`
      <xc-text-field
        label=${label}
        mode="decimal"
        .value=${this._texts[setting]}
        .error=${this.#isWrong(setting) ? `Enter ${min} to ${max} Hz.` : undefined}
        @xc-change=${(event: XcTextFieldChange) => this.#onNumberChange(setting, event)}
      ></xc-text-field>
    `;
  }

  #renderNote(baseNote: BaseNote): TemplateResult {
    const { note, octave } = baseNote;
    const frequency = baseFrequencyOf(baseNote);
    const isTooLow = audibility([frequency]) === 'tooLow';
    return html`
      <div class=${classMap({ note: true, wrong: this.#isWrong('a4') })}>
        <div>
          <label for="note">Note</label>
          <select id="note" @change=${this.#onNoteChange}>
            ${NOTE_NAMES.map((name) => html`<option .selected=${live(name === note)}>${name}</option>`)}
          </select>
        </div>
        <div>
          <label for="octave">Octave</label>
          <select id="octave" @change=${this.#onOctaveChange}>
            ${OCTAVES.map((number) => html`<option .selected=${live(number === octave)}>${number}</option>`)}
          </select>
        </div>
        ${this.#renderNumber('a4', 'A4 in Hz')}
      </div>
      <p class="outcome">${note}${octave} is ${formatFrequency(frequency)}${isTooLow ? ', too low to play.' : '.'}</p>
    `;
  }

  override render() {
    const { baseNote, playMode } = this.settings;
    return html`
      <xc-sheet heading="Settings">
        <section>
          <h3>Base note, which sounds as 1/1</h3>
          <xc-segmented
            horizontal
            label="Base note as"
            .options=${KINDS}
            .value=${baseNote.kind}
            @xc-change=${this.#onKindChange}
          ></xc-segmented>
          ${baseNote.kind === 'note' ? this.#renderNote(baseNote) : this.#renderNumber('frequency', 'Frequency in Hz')}
        </section>
        <section>
          <h3>Play ratios</h3>
          <xc-segmented
            horizontal
            label="Play ratios"
            .options=${MODES}
            .value=${playMode}
            @mousedown=${keepFocusInBox}
            @xc-change=${this.#onModeChange}
          ></xc-segmented>
        </section>
        <section>
          <h3>The ruler</h3>
          <p>
            The bar of a fraction is a ruler from 1/1 to 2/1, and the needle shows where the ratio is. In cents, the
            marks are the harmonics 8 to 16. In an EDO, they are its steps.
          </p>
        </section>
        <section>
          <h3>About</h3>
          <p>
            Interval names come from the
            <a href="https://en.xen.wiki/w/Gallery_of_just_intervals" target="_blank" rel="noreferrer"
              >Gallery of just intervals</a
            >
            by the contributors of the Xenharmonic Wiki, under
            <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer"
              >CC BY-NC-SA 4.0</a
            >. Changed: only ratios and names were kept.
          </p>
          <p class="version">
            Version ${version}. The code is under the Apache License 2.0. The typeface, Archivo, is under the SIL Open
            Font License 1.1. The libraries that the app uses are under
            <a href=${LICENSES} target="_blank" rel="noreferrer">their own licenses</a>.
          </p>
          <a
            class="external"
            href="https://github.com/calinburloiu/xenharmonic-calculator"
            target="_blank"
            rel="noreferrer"
            >Source code<xc-icon name="external"></xc-icon
          ></a>
        </section>
      </xc-sheet>
    `;
  }
}

function parse(setting: NumberSetting, text: string) {
  return parseDecimalInRange(text, RANGES[setting].min, RANGES[setting].max);
}

declare global {
  interface HTMLElementTagNameMap {
    'xc-settings-sheet': XcSettingsSheet;
  }
}
