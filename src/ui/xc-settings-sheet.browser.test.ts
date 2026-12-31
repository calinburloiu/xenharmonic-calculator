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

import '@fontsource-variable/archivo/standard.css';
import { afterEach, beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { widenAccidentals } from '../../tests/support/wide-accidentals.ts';
import { alsoWithWiderText } from '../../tests/support/wider-text.ts';
import { type BaseNote, NOTE_NAMES } from '../core/notes.ts';
import { INITIAL_STATE } from '../core/state/app-state.ts';
import './tokens.css';
import './xc-settings-sheet.ts';
import type { XcSettingsSheetChange } from './xc-settings-sheet.ts';

beforeAll(async () => {
  await Promise.all([400, 600].map((weight) => document.fonts.load(`${weight} 16px 'Archivo Variable'`)));
});
afterEach(() => document.body.replaceChildren());

const A4_ERROR = 'Enter 200 to 1000 Hz.';
const FREQUENCY_ERROR = 'Enter 20 to 5000 Hz.';

/** Shows a sheet that gets the settings it asks for, as in the app. */
async function open(baseNote: Partial<BaseNote> = {}, textSize = 1) {
  const parent = document.createElement('xc-app'); // only for the tokens: it isn't defined here
  parent.style.cssText = `--xc-u: ${textSize}px; font: 400 var(--xc-text-m) / 1.35 'Archivo Variable'`;
  const sheet = document.createElement('xc-settings-sheet');
  const { settings } = INITIAL_STATE;
  sheet.settings = { ...settings, baseNote: { ...settings.baseNote, ...baseNote } };
  const onChange = vi.fn((event: Event) => {
    sheet.settings = (event as XcSettingsSheetChange).detail.value;
  });
  document.body.addEventListener('xc-change', onChange);
  onTestFinished(() => document.body.removeEventListener('xc-change', onChange));
  document.body.append(parent);
  parent.append(sheet);
  await sheet.updateComplete;
  sheet.show(document.body);
  await expect.element(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  // While it slides in, WebKit moves it on between two calls of getBoundingClientRect()
  const section = sheet.shadowRoot!.querySelector('xc-sheet')!.shadowRoot!.querySelector('section')!;
  section.getAnimations().forEach((slideIn) => slideIn.finish());
  return { sheet, onChange, initial: sheet.settings };
}

const radio = (group: string, name: string) =>
  page.getByRole('radiogroup', { name: group, exact: true }).getByRole('radio', { name, exact: true });
/** Not `locator.click()`, which can miss in WebKit: see docs/architecture/tooling.md. */
const press = (locator: ReturnType<typeof radio>) => (locator.element() as HTMLElement).click();
const note = () => page.getByRole('combobox', { name: 'Note', exact: true });
const octave = () => page.getByRole('combobox', { name: 'Octave', exact: true });
const a4 = () => page.getByRole('textbox', { name: 'A4 in Hz', exact: true });
const frequency = () => page.getByRole('textbox', { name: 'Frequency in Hz', exact: true });
const text = (content: string) => page.getByText(content, { exact: true });
const errors = () =>
  page
    .getByRole('alert')
    .elements()
    .map((alert) => alert.textContent);
const optionsOf = (list: ReturnType<typeof note>) =>
  [...(list.element() as HTMLSelectElement).options].map((option) => option.text);

describe('the base note in xc-settings-sheet (SND-3)', () => {
  it('is C4 with A4 = 440 Hz at first, and says how high that is', async () => {
    await open();

    await expect.element(radio('Base note as', 'Note')).toBeChecked();
    expect(optionsOf(note())).toEqual(NOTE_NAMES);
    expect(optionsOf(octave())).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8']);
    await expect.element(note()).toHaveValue('C');
    await expect.element(octave()).toHaveValue('4');
    await expect.element(a4()).toHaveValue('440');
    await expect.element(a4()).toHaveAttribute('inputmode', 'decimal');
    await expect.element(text('C4 is 261.63 Hz.')).toBeVisible();
    expect(frequency().elements()).toEqual([]);
    expect(errors()).toEqual([]);
  });

  it('shows what was chosen before', async () => {
    await open({ note: 'B♭', octave: 0, a4: 432.5 });

    await expect.element(note()).toHaveValue('B♭');
    await expect.element(octave()).toHaveValue('0');
    await expect.element(a4()).toHaveValue('432.5');
    await expect.element(text('B♭0 is 28.64 Hz.')).toBeVisible();
  });

  it('changes at once, one part at a time', async () => {
    const { sheet, initial } = await open();

    await userEvent.selectOptions(note(), 'A');
    await expect.element(text('A4 is 440.00 Hz.')).toBeVisible();
    await userEvent.selectOptions(octave(), '3');
    await a4().fill('432');

    await expect.element(text('A3 is 216.00 Hz.')).toBeVisible();
    expect(sheet.settings).toEqual({ ...initial, baseNote: { ...initial.baseNote, note: 'A', octave: 3, a4: 432 } });
  });

  it('says when the note is too low to play', async () => {
    await open({ octave: 0 });
    await expect.element(text('C0 is 16.35 Hz, too low to play.')).toBeVisible();

    await userEvent.selectOptions(note(), 'E♭'); // 19.45 Hz
    await expect.element(text('E♭0 is 19.45 Hz, too low to play.')).toBeVisible();
    await userEvent.selectOptions(note(), 'E');
    await expect.element(text('E0 is 20.60 Hz.')).toBeVisible();
  });

  it('can be a frequency, and both kinds keep their values', async () => {
    const { sheet, initial } = await open({ note: 'D' });

    press(radio('Base note as', 'Frequency'));
    await expect.element(frequency()).toHaveValue('261.63');
    await expect.element(frequency()).toHaveAttribute('inputmode', 'decimal');
    expect(note().elements()).toEqual([]);
    expect(page.getByText(/ is .* Hz/).elements()).toEqual([]);
    await frequency().fill('100.5');
    expect(sheet.settings).toEqual({
      ...initial,
      baseNote: { ...initial.baseNote, kind: 'frequency', frequency: 100.5 },
    });

    press(radio('Base note as', 'Note'));
    await expect.element(note()).toHaveValue('D');
    expect(sheet.settings.baseNote).toEqual({ ...initial.baseNote, frequency: 100.5 });
  });

  it('keeps a number as it is typed', async () => {
    const { sheet } = await open();

    for (const [typed, value] of [
      ['441.', 441],
      ['441.0', 441],
      ['441.05', 441.05],
      ['442,5', 442.5],
    ] as const) {
      await a4().fill(typed);
      expect(sheet.settings.baseNote.a4).toBe(value);
      await sheet.updateComplete;
      await expect.element(a4()).toHaveValue(typed);
    }
  });

  it.each([
    ['note', a4, ['', '199.9', '1000.1', '44o'], A4_ERROR, ['200', '1000']],
    ['frequency', frequency, ['', '19.9', '5000.1', '-100'], FREQUENCY_ERROR, ['20', '5000']],
  ] as const)('keeps the last valid %s, and says what is wrong', async (kind, field, wrong, error, limits) => {
    const { sheet, onChange, initial } = await open({ kind });

    for (const typed of wrong) {
      await field().fill(typed);
      await expect.element(field()).toHaveAccessibleDescription(error);
      await expect.element(field()).toHaveValue(typed);
      expect(errors()).toEqual([error]);
    }
    expect(onChange).not.toHaveBeenCalled();
    expect(sheet.settings).toEqual(initial);

    for (const limit of limits) {
      await field().fill(limit);
      await expect.poll(errors).toEqual([]);
      expect(sheet.settings.baseNote[kind === 'note' ? 'a4' : 'frequency']).toBe(Number(limit));
    }
  });

  it('keeps a wrong text while something else changes, and drops it when the sheet is shown again', async () => {
    const { sheet } = await open();
    await a4().fill('99');

    await userEvent.selectOptions(note(), 'A');
    await expect.element(text('A4 is 440.00 Hz.')).toBeVisible();
    await expect.element(a4()).toHaveValue('99');
    press(radio('Base note as', 'Frequency'));
    await expect.element(frequency()).toBeVisible();
    press(radio('Base note as', 'Note'));
    await expect.element(a4()).toHaveValue('99');

    sheet.close();
    sheet.show(document.body);

    await expect.element(a4()).toHaveValue('440');
    await expect.poll(errors).toEqual([]);
  });

  it('replaces a text only if its number changes from outside to another one', async () => {
    const { sheet, initial } = await open();
    await a4().fill('441.0');

    sheet.settings = { ...initial, baseNote: { ...initial.baseNote, a4: 441 } };
    await sheet.updateComplete;
    await expect.element(a4()).toHaveValue('441.0');

    sheet.settings = initial;
    await sheet.updateComplete;
    await expect.element(a4()).toHaveValue('440');
  });
});

describe('Play ratios in xc-settings-sheet (SND-2)', () => {
  it('is Melodic at first, and can be changed', async () => {
    const { sheet, initial } = await open();
    await expect.element(radio('Play ratios', 'Melodic')).toBeChecked();

    press(radio('Play ratios', 'Harmonic'));

    expect(sheet.settings).toEqual({ ...initial, playMode: 'together' });
    await expect.element(radio('Play ratios', 'Harmonic')).toBeChecked();
  });

  it('is chosen without taking the focus from the box in use (PLT-5)', async () => {
    await open();
    (a4().element() as HTMLElement).focus();

    const mouseDown = new MouseEvent('mousedown', { bubbles: true, composed: true, cancelable: true });
    radio('Play ratios', 'Harmonic').element().dispatchEvent(mouseDown);

    expect(mouseDown.defaultPrevented).toBe(true);
  });
});

describe('the layout of xc-settings-sheet (PLT-5)', () => {
  // The content of the sheet at 320 px, on a phone, and in a dialog
  for (const width of [288, 358, 408]) {
    for (const textSize of [1, 1.15, 1.35]) {
      it(`has room for the fields at ${width} px, text at ${Math.round(textSize * 100)}%`, async () => {
        const { sheet } = await open({ note: 'C♯', a4: 432.55 }, textSize);
        const section = note().element().closest('section')!;
        section.style.width = `${width}px`;
        widenAccidentals(note().element());
        const problems = alsoWithWiderText(sheet, () => problemsIn(width));
        await a4().fill('4325.5');
        await expect.poll(errors).toEqual([A4_ERROR]);

        problems.push(...alsoWithWiderText(sheet, () => problemsIn(width)));

        expect(problems).toEqual([]);
      });
    }
  }
});

/** Fields that aren't beside each other, that are too low, or whose text or label doesn't fit. */
function problemsIn(width: number): string[] {
  const fields = [note(), octave(), a4()].map((field) => field.element() as HTMLSelectElement | HTMLInputElement);
  const rects = fields.map((field) => field.getBoundingClientRect());
  const [first, ...others] = rects;
  const isAligned = others.every(
    ({ top, height }) => Math.abs(top - first!.top) < 1 && Math.abs(height - first!.height) < 1,
  );
  const problems = isAligned
    ? []
    : [`the boxes are not in one line: ${rects.map(({ top, height }) => `${height} px at ${top}`).join(', ')}`];
  const labels = ['Note', 'Octave', 'A4 in Hz'];
  const canvas = document.createElement('canvas').getContext('2d')!;
  fields.forEach((field, i) => {
    const { fontWeight, fontSize, fontFamily, letterSpacing, paddingLeft, paddingRight } = getComputedStyle(field);
    canvas.font = `${fontWeight} ${fontSize} ${fontFamily}`;
    const spacing = parseFloat(letterSpacing) || 0;
    const needed = canvas.measureText(field.value).width + spacing * field.value.length;
    const room = field.offsetWidth - 2 - parseFloat(paddingLeft) - parseFloat(paddingRight); // 2 for the border
    if (needed > room) {
      problems.push(`${labels[i]!}: ${needed} px of text in ${room} px`);
    }
    if (field.offsetHeight < 44) {
      problems.push(`${labels[i]!} is too low`);
    }
    const label = field.labels![0]!;
    if (label.scrollWidth > label.clientWidth) {
      problems.push(`the label ${labels[i]!} is too wide`);
    }
  });
  const end = fields[2]!.getBoundingClientRect().right - first!.left;
  return Math.abs(end - width) < 1 ? problems : [...problems, `the fields are ${end} px wide`];
}
