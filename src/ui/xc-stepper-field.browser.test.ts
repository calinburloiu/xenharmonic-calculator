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

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { provideContexts } from '../../tests/support/contexts.ts';
import { focusedElement } from '../../tests/support/focus.ts';
import type { XcStepperField, XcStepperFieldChange } from './xc-stepper-field.ts';
import './xc-stepper-field.ts';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

/** Shows a field that gets the values it asks for, as in the app. They are in `values`. */
async function show(properties: Partial<XcStepperField>, width = 390) {
  const parent = document.createElement('div');
  parent.style.cssText = `width: ${width}px; --xc-touch: 44px`;
  const contexts = provideContexts(parent);
  const field = Object.assign(document.createElement('xc-stepper-field'), { label: 'Numerator', ...properties });
  const values: string[] = [];
  parent.addEventListener('xc-change', (event) => {
    field.value = (event as XcStepperFieldChange).detail.value;
    values.push(field.value);
  });
  document.body.append(parent);
  parent.append(field);
  await field.updateComplete;
  return { ...contexts, parent, field, values };
}

const EXPONENT = { label: 'Exponent', min: -999, max: 999, signed: true };

const box = (name = 'Numerator') => page.getByRole('textbox', { name });
const input = (name?: string) => box(name).element() as HTMLInputElement;
const button = (name: string) => page.getByRole('button', { name }).element() as HTMLElement;
const increase = () => button('Increase numerator');
const decrease = () => button('Decrease numerator');

describe('the box of xc-stepper-field (RAT-2, RAT-4)', () => {
  it('shows its value and asks for the numeric keyboard', async () => {
    await show({ value: '531441' });

    await expect.element(box()).toHaveValue('531441');
    await expect.element(box()).toHaveAttribute('inputmode', 'numeric');
  });

  it('asks for a change with what is typed, valid or not', async () => {
    const { values } = await show({ value: '5' });

    await box().fill('5a');

    expect(values).toEqual(['5a']);
  });

  it('shows the value that it is given, also when that is the one before the typing', async () => {
    const { parent, field } = await show({ value: '5' });
    parent.addEventListener('xc-change', (event) => event.stopImmediatePropagation(), { capture: true });
    await box().fill('5a');

    field.requestUpdate();

    await expect.element(box()).toHaveValue('5');
  });

  it('is wrong only while it has an error, which describes the box and is shown by its parent', async () => {
    const { field } = await show({ value: '0' });
    await expect.element(box()).not.toHaveAttribute('aria-invalid', 'true');

    field.error = 'Must be above 0.';

    await expect.element(box()).toHaveAttribute('aria-invalid', 'true');
    await expect.element(box()).toHaveAccessibleDescription('Must be above 0.');
    await expect.element(page.getByText('Must be above 0.')).not.toBeVisible();
  });

  it('fires xc-separator when "/" is typed, and leaves it out', async () => {
    const { parent, values } = await show({ value: '' });
    const onSeparator = vi.fn();
    parent.addEventListener('xc-separator', onSeparator);
    input().focus();

    await userEvent.keyboard('5/');

    expect(values).toEqual(['5']);
    expect(onSeparator).toHaveBeenCalledOnce();
    await expect.element(box()).toHaveValue('5');
  });

  const selected = () => input().value.slice(input().selectionStart!, input().selectionEnd!);

  it('gives the focus to its box, and looks for no error if it has none', async () => {
    const { field } = await show({ value: '5' });
    const lookUp = vi.spyOn(field.shadowRoot!, 'getElementById');

    field.focus();

    expect(focusedElement()).toBe(input());
    expect(lookUp).not.toHaveBeenCalled(); // Firefox warns about an empty ID
  });

  it('selects its content when it gets the focus', async () => {
    await show({ value: '531441' });

    input().focus();

    expect(selected()).toBe('531441');
  });

  // Playwright's mouse misses in WebKit on a Mac
  it.skipIf(server.browser === 'webkit')(
    'selects its content on the first click, and not on the next one',
    async () => {
      await show({ value: '531441' });

      await box().click();
      expect(selected()).toBe('531441');

      await box().click();
      expect(selected()).toBe('');
    },
  );

  /** Puts the field between two spaces in a scroller that is lower than the field. */
  function scrollerWith(field: XcStepperField): HTMLElement {
    const scroller = document.createElement('div');
    scroller.style.cssText = 'height: 50px; overflow: auto';
    const spaces = [0, 1].map(() => Object.assign(document.createElement('div'), { style: 'height: 500px' }));
    field.parentElement!.append(scroller);
    scroller.append(spaces[0]!, field, spaces[1]!);
    return scroller;
  }

  const isVisibleIn = (scroller: HTMLElement, element: Element): boolean => {
    const [outer, inner] = [scroller, element].map((it) => it.getBoundingClientRect());
    return inner!.top >= outer!.top - 1 && inner!.bottom <= outer!.bottom + 1;
  };

  it('scrolls into view when it gets the focus, and when it gets an error', async () => {
    const { field } = await show({ value: '5' }, 200);
    const scroller = scrollerWith(field);
    expect(isVisibleIn(scroller, input())).toBe(false);

    input().focus({ preventScroll: true });
    expect(isVisibleIn(scroller, input())).toBe(true);

    input().blur();
    scroller.scrollTop = 0;
    field.error = 'Must be above 0.';
    await field.updateComplete;
    expect(isVisibleIn(scroller, input())).toBe(true);
  });

  it("doesn't scroll to an error that it has from the start, as after a restart", async () => {
    const { field } = await show({});
    const scroller = scrollerWith(field);
    const other = Object.assign(document.createElement('xc-stepper-field'), {
      label: 'Other',
      error: 'Enter a number.',
    });

    scroller.append(other);
    await other.updateComplete;

    expect(scroller.scrollTop).toBe(0);
  });
});

describe('the steppers of xc-stepper-field (RAT-3)', () => {
  it('add and subtract 1', async () => {
    const { values } = await show({ value: '5' });

    increase().click();
    decrease().click();
    decrease().click();

    expect(values).toEqual(['6', '5', '4']);
  });

  it('come before and after the box in the order of the focus', async () => {
    const { field } = await show({ value: '5' });

    const controls = [...field.shadowRoot!.querySelectorAll('button, input')];

    expect(controls).toEqual([decrease(), input(), increase()]);
  });

  it.each([
    ['1', 'true', null],
    ['0', 'true', null],
    ['', 'true', null],
    ['5a', 'true', 'true'],
    ['9'.repeat(60), null, 'true'],
    ['5', null, null],
  ])('are unavailable where they can do nothing: "%s"', async (value, isDecreaseDisabled, isIncreaseDisabled) => {
    await show({ value });

    expect(decrease().getAttribute('aria-disabled')).toBe(isDecreaseDisabled);
    expect(increase().getAttribute('aria-disabled')).toBe(isIncreaseDisabled);
  });

  it('keep the focus at 1, and ignore the press', async () => {
    const { field, values } = await show({ value: '2' });
    decrease().focus();

    decrease().click();
    await field.updateComplete;
    decrease().click();

    expect(values).toEqual(['1']);
    expect(focusedElement()).toBe(decrease());
  });

  it('are touched themselves and not their icon, which would capture the finger', async () => {
    const { field } = await show({ value: '5' });

    for (const stepper of [decrease(), increase()]) {
      const { x, y, width, height } = stepper.getBoundingClientRect();
      expect(field.shadowRoot!.elementFromPoint(x + width / 2, y + height / 2)).toBe(stepper);
    }
  });

  it('are faded with their icon only where they can do nothing, so that the focus ring stays clear (GEN-1)', async () => {
    await show({ value: '1' });
    const opacities = (stepper: Element) =>
      [stepper, stepper.querySelector('xc-icon')!].map((element) => getComputedStyle(element).opacity);

    expect(opacities(decrease())).toEqual(['1', '0.4']);
    expect(opacities(increase())).toEqual(['1', '1']);
  });

  it('leave the focus in the box, so that the on-screen keyboard stays open', async () => {
    await show({ value: '5' });

    for (const stepper of [decrease(), increase()]) {
      expect(stepper.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))).toBe(false);
    }
  });

  it('work with the arrow keys in the box, but not with a modifier key', async () => {
    const { values } = await show({ value: '5' });
    input().focus();

    await userEvent.keyboard('{ArrowUp}{ArrowUp}{ArrowDown}');
    await userEvent.keyboard('{Shift>}{ArrowUp}{/Shift}');

    expect(values).toEqual(['6', '7', '6']);
  });

  describe('while held', () => {
    beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));

    const point = (type: string, target: Element, init: PointerEventInit = {}) =>
      target.dispatchEvent(new PointerEvent(type, { button: 0, pointerId: 1, ...init }));

    it('repeat after 400 ms, every 100 ms, and every 30 ms after 2 s more', async () => {
      const { values } = await show({ value: '1' });
      const steps = () => values.length;

      point('pointerdown', increase());
      await vi.advanceTimersByTimeAsync(399);
      expect(steps()).toBe(0);
      await vi.advanceTimersByTimeAsync(1);
      expect(steps()).toBe(1);
      await vi.advanceTimersByTimeAsync(99);
      expect(steps()).toBe(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(steps()).toBe(2);
      await vi.advanceTimersByTimeAsync(1900);
      expect(steps()).toBe(21);
      await vi.advanceTimersByTimeAsync(300);
      expect(steps()).toBe(31);
      expect(values.at(-1)).toBe('32');
    });

    it.each(['pointerup', 'pointerleave', 'pointercancel'])(
      'stop on %s, and its click is no other step',
      async (end) => {
        const { values } = await show({ value: '5' });
        point('pointerdown', increase());
        await vi.advanceTimersByTimeAsync(500);

        point(end, increase());
        increase().dispatchEvent(new MouseEvent('click', { detail: 1 }));
        await vi.advanceTimersByTimeAsync(5000);

        expect(values).toEqual(['6', '7']);
      },
    );

    it('add 1 for a tap and for a key after that', async () => {
      const { values } = await show({ value: '5' });
      point('pointerdown', increase());
      await vi.advanceTimersByTimeAsync(400);
      point('pointerleave', increase()); // so there is no click
      expect(values).toEqual(['6']);

      increase().dispatchEvent(new MouseEvent('click', { detail: 0 })); // what a key does
      expect(values).toEqual(['6', '7']);

      point('pointerdown', increase());
      point('pointerup', increase());
      increase().dispatchEvent(new MouseEvent('click', { detail: 1 }));
      await vi.advanceTimersByTimeAsync(5000);
      expect(values).toEqual(['6', '7', '8']);
    });

    it('release the finger that they have captured, or pointerleave comes only when it is lifted', async () => {
      await show({ value: '5' });
      const stepper = increase();
      vi.spyOn(stepper, 'hasPointerCapture').mockImplementation((id) => id === 7);
      const release = vi.spyOn(stepper, 'releasePointerCapture').mockReturnValue();

      point('pointerdown', stepper, { pointerId: 7 });

      expect(release).toHaveBeenCalledExactlyOnceWith(7);
    });

    it('stop after two fingers on both of them are lifted', async () => {
      const { values } = await show({ value: '50' });
      point('pointerdown', increase(), { pointerId: 1 });
      point('pointerdown', decrease(), { pointerId: 2 });

      point('pointerup', increase(), { pointerId: 1 });
      point('pointerup', decrease(), { pointerId: 2 });
      await vi.advanceTimersByTimeAsync(5000);

      expect(values).toEqual([]);
    });

    it('follow the finger that came last, also when the one before is lifted', async () => {
      const { values } = await show({ value: '50' });
      point('pointerdown', increase(), { pointerId: 1 });
      point('pointerdown', decrease(), { pointerId: 2 });

      point('pointerup', increase(), { pointerId: 1 });
      await vi.advanceTimersByTimeAsync(500);
      expect(values).toEqual(['49', '48']);

      point('pointerup', decrease(), { pointerId: 2 });
      await vi.advanceTimersByTimeAsync(5000);
      expect(values).toEqual(['49', '48']);
    });

    it('stop at 1', async () => {
      const { values } = await show({ value: '3' });

      point('pointerdown', decrease());
      await vi.advanceTimersByTimeAsync(5000);

      expect(values).toEqual(['2', '1']);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('stop when the field is removed', async () => {
      const { field, values } = await show({ value: '5' });
      point('pointerdown', increase());

      field.remove();
      await vi.advanceTimersByTimeAsync(5000);

      expect(values).toEqual([]);
    });

    // iOS doesn't report the end of a touch near its selection handles, only the click of a short one
    it.each<[string, () => void]>([
      ['its click', () => increase().dispatchEvent(new MouseEvent('click', { detail: 1 }))],
      ['a touch elsewhere', () => point('pointerdown', document.body, { pointerId: 2 })],
      ['the window losing the focus', () => window.dispatchEvent(new Event('blur'))],
    ])('stop on %s, if the end of the touch is lost', async (_, end) => {
      const { values } = await show({ value: '5' });
      point('pointerdown', increase());
      await vi.advanceTimersByTimeAsync(500);

      end();
      await vi.advanceTimersByTimeAsync(5000);

      expect(values).toEqual(['6', '7']);
    });

    it('add 1 for a tap whose end is lost', async () => {
      const { values } = await show({ value: '5' });

      point('pointerdown', increase());
      increase().dispatchEvent(new MouseEvent('click', { detail: 1 }));
      await vi.advanceTimersByTimeAsync(5000);

      expect(values).toEqual(['6']);
    });

    it('stop when the app is hidden', async () => {
      const { values } = await show({ value: '5' });
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
      point('pointerdown', increase());

      document.dispatchEvent(new Event('visibilitychange'));
      await vi.advanceTimersByTimeAsync(5000);

      expect(values).toEqual([]);
    });

    it('stop when the on-screen keyboard opens or closes', async () => {
      const { field, values, openKeyboard, closeKeyboard } = await show({ value: '5' });

      for (const change of [openKeyboard, closeKeyboard]) {
        point('pointerdown', increase());
        change();
        await field.updateComplete;
        await vi.advanceTimersByTimeAsync(5000);
      }

      expect(values).toEqual([]);
    });

    describe('by a finger while a box has the focus', () => {
      const touch = (type: string, stepper: Element, init: PointerEventInit = {}) => {
        const { x, y, width, height } = stepper.getBoundingClientRect();
        point(type, stepper, { pointerType: 'touch', clientX: x + width / 2, clientY: y + height / 2, ...init });
      };

      it('step only once near its number, because the end of the touch can be lost', async () => {
        const { values } = await show({ value: '5' }, 114);
        input().focus();

        touch('pointerdown', increase());
        await vi.advanceTimersByTimeAsync(5000);
        expect(values).toEqual(['6']);

        touch('pointerdown', increase()); // the number isn't selected any more, but iOS still takes the touch
        await vi.advanceTimersByTimeAsync(5000);
        expect(values).toEqual(['6', '7']);
      });

      it('step only once beside a number that fills its box', async () => {
        const { values } = await show({ value: '8'.repeat(16) }, 390);
        input().focus();

        touch('pointerdown', increase());
        await vi.advanceTimersByTimeAsync(5000);

        expect(values).toHaveLength(1);
      });

      it('step only once near the number of another field', async () => {
        const { parent, values } = await show({ value: '5' }, 114);
        const other = Object.assign(document.createElement('xc-stepper-field'), { label: 'Other', value: '7' });
        parent.prepend(other);
        await other.updateComplete;
        other.focus();

        touch('pointerdown', increase());
        await vi.advanceTimersByTimeAsync(5000);

        expect(values).toEqual(['6']);
      });

      it('count once for a press whose click comes after its step, and keep the focus in the box', async () => {
        const { values } = await show({ value: '5' }, 114);
        input().focus();

        touch('pointerdown', increase());
        await vi.advanceTimersByTimeAsync(600);
        increase().dispatchEvent(new MouseEvent('click', { detail: 1 }));
        await vi.advanceTimersByTimeAsync(5000);

        expect(values).toEqual(['6']);
        expect(focusedElement()).toBe(input());
      });

      it.each<[string, string, number, PointerEventInit]>([
        ['far from its number', '5', 390, {}],
        ['far from a long number, whose digits are narrower', '1234567895', 390, {}],
        ['near it with the mouse', '5', 114, { pointerType: 'mouse' }],
      ])('repeat %s', async (_, value, width, init) => {
        const { values } = await show({ value }, width);
        input().focus();

        touch('pointerdown', increase(), init);
        await vi.advanceTimersByTimeAsync(500);

        expect(values).toHaveLength(2);
      });

      it('are near the number itself, and not near its box, which is high for an exponent', async () => {
        const { parent, field, values } = await show({ ...EXPONENT, value: '2' }, 140);
        parent.style.display = 'grid';
        parent.style.height = '194px'; // 106 px for the box
        input('Exponent').focus();
        const stepper = button('Increase exponent');
        const { top, bottom } = stepper.getBoundingClientRect();
        expect(input('Exponent').getBoundingClientRect().height).toBe(106);

        touch('pointerdown', stepper, { clientY: top + 5 });
        await vi.advanceTimersByTimeAsync(500);
        touch('pointerup', stepper);
        expect(values).toEqual(['3', '4']);

        touch('pointerdown', stepper, { clientY: bottom - 5 });
        await vi.advanceTimersByTimeAsync(5000);
        expect(field.value).toBe('5');
      });

      it('repeat once the focus has left the box', async () => {
        const { values } = await show({ value: '5' }, 114);
        input().focus();
        input().blur();

        touch('pointerdown', increase());
        await vi.advanceTimersByTimeAsync(500);

        expect(values).toEqual(['6', '7']);
      });
    });

    it('do nothing with the other buttons of the mouse', async () => {
      const { values } = await show({ value: '5' });

      point('pointerdown', increase(), { button: 2 });
      await vi.advanceTimersByTimeAsync(5000);

      expect(values).toEqual([]);
    });
  });
});

describe('a signed xc-stepper-field (OPS-2)', () => {
  it('has a button that changes the sign', async () => {
    const { values } = await show({ ...EXPONENT, value: '2' });

    button('Change sign').click();
    button('Change sign').click();

    expect(values).toEqual(['\u22122', '2']);
    expect(button('Change sign').dispatchEvent(new MouseEvent('mousedown', { cancelable: true }))).toBe(false);
  });

  it('steps through 0 and stops at its limits', async () => {
    const { field, values } = await show({ ...EXPONENT, value: '0' });

    button('Decrease exponent').click();
    expect(values).toEqual(['\u22121']);

    field.value = '999';
    await field.updateComplete;
    expect(button('Increase exponent').getAttribute('aria-disabled')).toBe('true');
    field.value = '-999';
    await field.updateComplete;
    expect(button('Decrease exponent').getAttribute('aria-disabled')).toBe('true');
  });

  it('has that button only if it is signed', async () => {
    await show({ value: '2' });

    await expect.element(page.getByRole('button', { name: 'Change sign' })).not.toBeInTheDocument();
  });
});

describe('the layout of xc-stepper-field (RAT-1)', () => {
  /** [x, y, width, height] in the field. */
  const placeOf = (field: XcStepperField, element: Element): number[] => {
    const outer = field.getBoundingClientRect();
    const { x, y, width, height } = element.getBoundingClientRect();
    return [x - outer.x, y - outer.y, width, height].map(Math.round);
  };

  it('has the steppers at the sides from 260 px on', async () => {
    const { field } = await show({ value: '5' }, 260);

    expect(placeOf(field, decrease())).toEqual([0, 0, 48, 60]);
    expect(placeOf(field, input())).toEqual([48, 0, 164, 60]);
    expect(placeOf(field, increase())).toEqual([212, 0, 48, 60]);
  });

  it('has them above the box under 260 px, or below it', async () => {
    const { field } = await show({ value: '5' }, 114);
    expect(placeOf(field, decrease())).toEqual([0, 0, 57, 44]);
    expect(placeOf(field, increase())).toEqual([57, 0, 57, 44]);
    expect(placeOf(field, input())).toEqual([0, 44, 114, 44]);

    field.steppersBelow = true;
    await field.updateComplete;
    expect(placeOf(field, input())).toEqual([0, 0, 114, 44]);
    expect(placeOf(field, decrease())).toEqual([0, 44, 57, 44]);
    expect(placeOf(field, increase())).toEqual([57, 44, 57, 44]);
  });

  /** An app of that height around the field. */
  function putInApp(parent: HTMLElement, height: number): void {
    const app = document.createElement('div');
    app.style.cssText = `container: app / size; height: ${height}px`;
    document.body.append(app);
    app.append(parent);
  }

  it.each([
    [299, true, 44],
    [299, false, 60],
    [300, true, 60],
  ])('in an app %i px high, with the keyboard open: %s, the row is %i px high', async (app, isOpen, height) => {
    const { field, parent, openKeyboard } = await show({ value: '5' });
    putInApp(parent, app);
    if (isOpen) {
      openKeyboard();
    }
    await field.updateComplete;

    expect(field.offsetHeight).toBe(height);
  });

  it('has the button for the sign at the bottom, and fills the height that it is given', async () => {
    const { field, parent } = await show({ ...EXPONENT, value: '2' }, 149);
    field.style.height = '198px';
    expect(placeOf(field, button('Increase exponent'))).toEqual([75, 0, 75, 44]);
    expect(placeOf(field, input('Exponent'))).toEqual([0, 44, 149, 110]);
    expect(placeOf(field, button('Change sign'))).toEqual([0, 154, 149, 44]);

    parent.style.width = '360px';
    field.style.height = '146px';
    expect(placeOf(field, button('Increase exponent'))).toEqual([312, 0, 48, 98]);
    expect(placeOf(field, input('Exponent'))).toEqual([48, 0, 264, 98]);
    expect(placeOf(field, button('Change sign'))).toEqual([0, 98, 360, 48]);
  });

  it('has all in one row when the app is low and the keyboard open', async () => {
    const { field, parent, openKeyboard } = await show({ ...EXPONENT, value: '2' }, 360);
    putInApp(parent, 155);
    openKeyboard();
    await field.updateComplete;

    expect(placeOf(field, input('Exponent'))).toEqual([48, 0, 216, 44]);
    expect(placeOf(field, button('Change sign'))).toEqual([312, 0, 48, 44]);
  });

  describe('its digits (RAT-10)', () => {
    it.each([
      // width, digits, font size: the formulas of docs/ux/ratio-component.md
      [390, 1, 40, '100%'],
      [260, 6, 40, '100%'],
      [260, 7, 40, '75%'],
      [390, 16, 36.2, '75%'],
      [390, 39, 20, '75%'],
      [149, 6, 32, '100%'],
      [114, 6, 28.7, '100%'],
      [114, 7, 29.8, '75%'],
      [114, 20, 17, '75%'],
    ])('%i px wide, %i digits: %f px, %s wide', async (width, digits, size, stretch) => {
      await show({ value: '1'.repeat(digits) }, width);

      const { fontSize, fontStretch } = getComputedStyle(input());
      expect(parseFloat(fontSize)).toBeCloseTo(size, 1);
      expect(fontStretch).toBe(stretch);
    });

    it('have the size for the longer number, if the parent has set --xc-digits', async () => {
      const { parent } = await show({ value: '5' });
      parent.style.setProperty('--xc-digits', '16');

      const { fontSize, fontStretch } = getComputedStyle(input());
      expect(parseFloat(fontSize)).toBeCloseTo(36.2, 1);
      expect(fontStretch).toBe('75%');
    });

    it.each([
      ['1'.repeat(39), '39 digits'],
      ['1'.repeat(61), '61 digits'],
    ])('are counted in the corner if they do not fit', async (value, count) => {
      await show({ value });

      await expect.element(page.getByText(count)).toBeVisible();
    });

    describe.each([
      ['narrow', 114, false],
      ['wide', 390, false],
      ['on a phone on its side with the keyboard open', 390, true],
    ])('%s', (_, width, isLow) => {
      it.each([
        [39, '1px'],
        [60, '1px'],
        [39, '1.35px'],
        [60, '1.35px'],
      ])('do not touch their count: %i digits, --xc-u: %s (GEN-1)', async (digits, unit) => {
        const { field, parent, openKeyboard } = await show({ value: '1'.repeat(digits) }, width);
        parent.style.setProperty('--xc-u', unit);
        parent.style.lineHeight = '1.35'; // as in the app
        if (isLow) {
          putInApp(parent, 155);
          openKeyboard();
          await field.updateComplete;
        }

        /** The middle of the line, and the font size. */
        const lineOf = (element: Element) => {
          const { top, bottom } = element.getBoundingClientRect();
          const { paddingTop, paddingBottom, fontSize } = getComputedStyle(element);
          return [
            (top + parseFloat(paddingTop) + bottom - parseFloat(paddingBottom)) / 2,
            parseFloat(fontSize),
          ] as const;
        };
        const [numberMiddle, numberSize] = lineOf(input());
        const [countMiddle, countSize] = lineOf(field.shadowRoot!.querySelector('.count')!);
        // In Archivo, digits are 0.7 of the font size high, and a "d" reaches 0.45 above the middle of the line
        const gap = countMiddle - 0.45 * countSize - (numberMiddle + 0.35 * numberSize);
        expect(gap).toBeGreaterThanOrEqual(1);
      });
    });

    it.each([['5'], ['1'.repeat(16)], ['a'.repeat(39)]])('are not counted otherwise: %s', async (value) => {
      const { field } = await show({ value });

      expect(field.shadowRoot!.querySelector<HTMLElement>('.count')?.offsetWidth ?? 0).toBe(0);
    });
  });
});
