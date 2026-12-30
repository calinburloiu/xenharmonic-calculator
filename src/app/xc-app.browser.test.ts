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

import { ContextEvent } from '@lit/context';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { type AppState, INITIAL_STATE, type Settings, type SizeUnit, type TabId } from '../core/state/app-state.ts';
import { WebAudioPlayer } from '../platform/web-audio-player.ts';
import { WebClipboard } from '../platform/web-clipboard.ts';
import { keyboardContext, servicesContext, settingsContext, type Services } from '../ui/contexts.ts';
import { FakePlayer } from '../../tests/support/fake-player.ts';
import { fakeViewport } from '../../tests/support/fake-viewport.ts';
import { focusedElement } from '../../tests/support/focus.ts';
import { tabById } from '../ui/tabs.ts';
import '../ui/tokens.css';
import { Store } from './store.ts';
import './xc-app.ts';

const TAB_TAGS = ['xc-from-tab', 'xc-to-tab', 'xc-operations-tab', 'xc-chord-tab'];

const SERVICES: Services = { clipboard: new WebClipboard(), player: new WebAudioPlayer(), names: undefined };

const address = location.href;

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

/** Not after each test: WebKit allows 100 changes of the history in 10 s, for all test files together. */
afterAll(() => history.replaceState(null, '', address));

async function start(tab: TabId, changed: Partial<AppState> = {}, player = SERVICES.player) {
  history.replaceState(null, '', tabById(tab).href);
  const app = document.createElement('xc-app');
  app.store = new Store({ ...INITIAL_STATE, ...changed, tab });
  app.services = { ...SERVICES, player };
  document.body.append(app);
  await app.updateComplete;
  return {
    app,
    store: app.store,
    openTabs: () => TAB_TAGS.filter((tag) => app.shadowRoot?.querySelector(tag)),
  };
}

const heading = (name: string) => page.getByRole('heading', { name, level: 1 });
const link = (name: string) => page.getByRole('link', { name });
/** Not `locator.click()`, which can miss in WebKit: see docs/architecture/tooling.md. */
const tap = (name: string) => (link(name).element() as HTMLElement).click();

describe('xc-app', () => {
  it.each([
    ['from', 'From Ratio', 'xc-from-tab'],
    ['to', 'To Ratio', 'xc-to-tab'],
    ['operations', 'Operations', 'xc-operations-tab'],
    ['chord', 'Chord', 'xc-chord-tab'],
  ] as const)('has only the active tab in the DOM: %s', async (tab, name, tag) => {
    const { openTabs } = await start(tab);

    expect(openTabs()).toEqual([tag]);
    await expect.element(heading(name)).toBeInTheDocument();
    await expect.element(link(name)).toHaveAttribute('aria-current', 'page');
    expect(focusedElement()).toBe(document.body);
  });

  it('opens the tab whose link is tapped, and leaves the focus alone', async () => {
    const { store, openTabs } = await start('from');

    tap('Chord');

    await expect.element(heading('Chord')).toBeInTheDocument();
    expect(openTabs()).toEqual(['xc-chord-tab']);
    expect(store.state.tab).toBe('chord');
    expect(location.hash).toBe('#/chord');
    expect(focusedElement()).not.toBe(heading('Chord').element());
  });

  it('focuses the heading when the tab changes in another way', async () => {
    await start('from');

    location.hash = '#/to';

    await expect.element(heading('To Ratio')).toBeInTheDocument();
    await expect.poll(focusedElement).toBe(heading('To Ratio').element());
  });

  it('keeps the ratio of From Ratio in the store (SET-1)', async () => {
    const { store } = await start('from');

    await page.getByRole('textbox', { name: 'Numerator' }).fill('7');

    expect(store.state).toEqual({
      ...INITIAL_STATE,
      from: { ...INITIAL_STATE.from, ratio: { numerator: '7', denominator: '2' } },
    });
    await expect.element(page.getByRole('button', { name: 'Play 7/2, 2168.8 cents' })).toBeInTheDocument();
  });

  it('keeps the operands of Operations in the store (SET-1)', async () => {
    const { store } = await start('operations');

    (page.getByRole('radio', { name: 'Divide: subtract the intervals' }).element() as HTMLElement).click();

    expect(store.state).toEqual({
      ...INITIAL_STATE,
      tab: 'operations',
      operations: { ...INITIAL_STATE.operations, operation: 'divide' },
    });
    await expect.element(page.getByRole('button', { name: 'Play 6/5, 315.6 cents' })).toBeInTheDocument();
  });

  it('keeps the input of To Ratio in the store (SET-1)', async () => {
    const { store } = await start('to');

    await page.getByRole('textbox', { name: 'Cents' }).fill('702');

    expect(store.state).toEqual({ ...INITIAL_STATE, tab: 'to', to: { ...INITIAL_STATE.to, cents: '702' } });
    await expect.element(page.getByRole('button', { name: 'Play 3/2, 702.0 cents' })).toBeInTheDocument();
  });

  it('keeps the ratios of the chord in the store (SET-1)', async () => {
    const { store } = await start('chord');
    const button = page.getByRole('button', { name: 'Add ratio' });
    await expect.element(button).toBeVisible();

    (button.element() as HTMLElement).click();
    const numerator = page.getByRole('textbox', { name: 'Numerator' });
    await expect.element(numerator).toBeVisible();
    expect(focusedElement()).toBe(numerator.element());
    await numerator.fill('7');

    expect(store.state).toEqual({
      ...INITIAL_STATE,
      tab: 'chord',
      chord: { ratios: [{ numerator: '7', denominator: '1' }] },
    });
  });

  it.each([
    [31, true],
    [32, false],
  ])('sends a ratio to the chord only as long as there is room: %i ratios (CHD-1)', async (count, isSent) => {
    const ratios = Array.from({ length: count }, () => ({ numerator: '5', denominator: '4' }));
    const { store, openTabs } = await start('from', { chord: { ratios } });
    const button = page.getByRole('button', { name: 'Ratio menu' });
    await expect.element(button).toBeVisible();
    (button.element() as HTMLElement).click();
    const send = page.getByRole('button', { name: 'Send to Chord' });
    await expect.element(send).toBeVisible();

    (send.element() as HTMLElement).click();

    await expect.poll(openTabs).toEqual([isSent ? 'xc-chord-tab' : 'xc-from-tab']);
    expect(store.state.chord.ratios).toEqual(isSent ? [...ratios, INITIAL_STATE.from.ratio] : ratios);
    if (!isSent) {
      await expect.element(page.getByText('The chord has 32 ratios, which is the most it can have.')).toBeVisible();
    }
  });

  it('sends a ratio to another tab, and focuses its heading (RAT-7)', async () => {
    const { store, openTabs } = await start('from');
    const button = page.getByRole('button', { name: 'Ratio menu' });
    await expect.element(button).toBeVisible();
    (button.element() as HTMLElement).click();
    await expect.element(page.getByRole('dialog', { name: 'Ratio 3/2' })).toBeVisible();

    (page.getByRole('button', { name: 'Send to Operations' }).element() as HTMLElement).click();

    await expect.poll(openTabs).toEqual(['xc-operations-tab']);
    expect(store.state.operations.first).toEqual({ numerator: '3', denominator: '2' });
    await expect.poll(focusedElement).toBe(heading('Operations').element());
  });

  it('sends the result of Operations to its own first ratio, and the focus returns to the menu button', async () => {
    const back = vi.spyOn(history, 'back').mockReturnValue(); // see docs/architecture/tooling.md#tests
    const { store, openTabs } = await start('operations');
    const button = page.getByRole('group', { name: 'Result' }).getByRole('button', { name: 'Ratio menu' });
    await expect.element(button).toBeVisible();
    (button.element() as HTMLElement).click();
    await expect.element(page.getByRole('dialog', { name: 'Ratio 15/8' })).toBeVisible();

    (page.getByRole('button', { name: 'Send to Operations' }).element() as HTMLElement).click();

    await expect.element(page.getByRole('button', { name: 'Play 75/32, 1474.6 cents' })).toBeInTheDocument();
    expect(store.state.operations.first).toEqual({ numerator: '15', denominator: '8' });
    expect(openTabs()).toEqual(['xc-operations-tab']);
    expect(focusedElement()).toBe(button.element());
    expect(back).toHaveBeenCalledTimes(1);
  });

  it.each(['metaKey', 'ctrlKey', 'shiftKey', 'altKey'])('leaves a tap with %s to the browser', async (key) => {
    const { store } = await start('from');
    let handled: boolean | undefined;
    const onClick = (event: Event): void => {
      handled = event.defaultPrevented;
      event.preventDefault(); // or the browser opens a window
    };
    window.addEventListener('click', onClick, { once: true });

    link('Chord')
      .element()
      .dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, [key]: true }));

    expect(handled).toBe(false);
    expect(store.state.tab).toBe('from');
  });

  it('gives its services to the components inside it', async () => {
    await start('from');
    const element = heading('From Ratio').element();
    let services: Services | undefined;

    element.dispatchEvent(new ContextEvent(servicesContext, element, (value) => (services = value)));

    expect(services).toEqual(SERVICES);
  });

  it('changes the unit in the state and in what the components get (UNIT-1)', async () => {
    const back = vi.spyOn(history, 'back').mockReturnValue(); // see docs/architecture/tooling.md#tests
    const { store } = await start('from');
    const element = heading('From Ratio').element();
    const units: SizeUnit[] = [];
    element.dispatchEvent(new ContextEvent(settingsContext, element, ({ unit }) => units.push(unit), true));

    (page.getByRole('button', { name: 'Interval size unit: Cents' }).element() as HTMLElement).click();
    await expect.element(page.getByRole('dialog', { name: 'Show interval sizes in' })).toBeVisible();
    (page.getByRole('button', { name: /^31-EDO/ }).element() as HTMLElement).click();

    await expect.element(page.getByRole('button', { name: 'Interval size unit: 31-EDO' })).toBeVisible();
    expect(store.state.settings).toEqual({
      ...INITIAL_STATE.settings,
      unit: { kind: 'edo', edo: 31 },
      recentEdos: [31, 12, 72],
    });
    expect(units).toEqual([{ kind: 'cents' }, { kind: 'edo', edo: 31 }]);
    await expect.poll(() => back).toHaveBeenCalledTimes(1); // leaves the history entry of the sheet
  });

  it.each(['Settings', 'Help', 'About', 'Credits and licenses'])(
    'opens "%s" in place of the menu and in its history entry, and the focus returns to the menu button',
    async (name) => {
      const back = vi.spyOn(history, 'back').mockReturnValue(); // see docs/architecture/tooling.md#tests
      await start('from');
      const pushState = vi.spyOn(history, 'pushState');
      const button = page.getByRole('button', { name: 'Menu', exact: true });
      await expect.element(button).toBeVisible();
      const element = button.element() as HTMLElement;

      element.click();
      await expect.element(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
      (page.getByRole('button', { name }).element() as HTMLElement).click();

      await expect.element(page.getByRole('dialog', { name })).toBeVisible();
      await expect.element(page.getByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument();
      const close = page.getByRole('button', { name: 'Close' }).element() as HTMLElement;
      expect(focusedElement()).toBe(close);
      expect(pushState).toHaveBeenCalledTimes(1);
      expect(back).not.toHaveBeenCalled();

      close.click();

      await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
      expect(focusedElement()).toBe(element);
      expect(back).toHaveBeenCalledTimes(1);
    },
  );

  it('ignores the second click of a double click on a row of the menu, but not a quick tap on Close', async () => {
    const back = vi.spyOn(history, 'back').mockReturnValue(); // see docs/architecture/tooling.md#tests
    const { app } = await start('from');
    const button = page.getByRole('button', { name: 'Menu', exact: true });
    await expect.element(button).toBeVisible();
    const element = button.element() as HTMLElement;
    element.click();
    const row = page.getByRole('button', { name: 'Credits and licenses' });
    await expect.element(row).toBeVisible();
    const middleOf = (target: HTMLElement) => {
      const { x, y, width, height } = target.getBoundingClientRect();
      return { clientX: x + width / 2, clientY: y + height / 2 };
    };
    const onRow = middleOf(row.element() as HTMLElement);
    const onMenuButton = middleOf(element);
    (row.element() as HTMLElement).click();
    const dialog = app
      .shadowRoot!.querySelector('xc-licenses-sheet')!
      .shadowRoot!.querySelector('xc-sheet')!
      .shadowRoot!.querySelector('dialog')!;
    const click = (place: object) => {
      const init = { bubbles: true, composed: true, detail: 1, ...place };
      dialog.dispatchEvent(new MouseEvent('pointerdown', init));
      dialog.dispatchEvent(new MouseEvent('click', init));
    };

    click(onRow);
    expect(dialog.open).toBe(true);

    click(onMenuButton);
    expect(dialog.open).toBe(false);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['from', 'Play 3/2, 702.0 cents'],
    ['to', 'Play 400.0 cents'],
    ['to', 'Play 5/4, 386.3 cents'],
    ['operations', 'Play 15/8, 1088.3 cents'],
    ['chord', 'Harmonic'],
  ] as const)('stops the sound when the base note changes: in the tab %s, %s (SND-3)', async (tab, name) => {
    const player = new FakePlayer();
    const { app, store } = await start(tab, { chord: { ratios: [{ numerator: '5', denominator: '4' }] } }, player);
    const { settings } = store.state;
    const sheet = app.shadowRoot!.querySelector('xc-settings-sheet')!;
    const change = (value: Settings) =>
      sheet.dispatchEvent(new CustomEvent('xc-change', { detail: { value }, bubbles: true, composed: true }));
    const play = page.getByRole('button', { name, exact: true }).last();
    await expect.element(play).toBeVisible();
    (play.element() as HTMLElement).click();
    const { current } = player;
    expect(current).toBeDefined();

    change({ ...settings, playMode: 'together' });
    change({ ...settings, baseNote: { ...settings.baseNote, frequency: 100 } }); // isn't in use
    expect(player.current).toBe(current);

    change({ ...settings, baseNote: { ...settings.baseNote, a4: 441 } });
    expect(player.current).toBeUndefined();
    expect(store.state.settings.baseNote.a4).toBe(441);
  });

  it('stops following the address when it is removed', async () => {
    const { store } = await start('from');
    document.body.replaceChildren();
    const changed = new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }));

    location.hash = '#/to';
    await changed;

    expect(store.state.tab).toBe('from');
  });
});

describe('xc-app with the on-screen keyboard (PLT-5)', () => {
  const tabs = () => page.getByRole('navigation', { name: 'Tabs' });

  it('is as high as the visible area, and hides the tabs at the bottom while the keyboard is open', async () => {
    const viewport = fakeViewport();
    const { app } = await start('from');
    const pageHeight = document.documentElement.clientHeight;
    expect(app.offsetHeight).toBe(pageHeight);
    await expect.element(tabs()).toBeVisible();

    viewport.resize(pageHeight - 370);

    expect(app.offsetHeight).toBe(pageHeight - 370);
    await expect.element(tabs()).not.toBeInTheDocument();

    viewport.resize(pageHeight);

    expect(app.offsetHeight).toBe(pageHeight);
    await expect.element(tabs()).toBeVisible();
  });

  it('tells its components', async () => {
    const viewport = fakeViewport();
    await start('from');
    const element = heading('From Ratio').element();
    const values: boolean[] = [];
    element.dispatchEvent(new ContextEvent(keyboardContext, element, (isOpen) => values.push(isOpen), true));

    viewport.resize(100);
    await expect.poll(() => values).toEqual([false, true]);

    viewport.resize(document.documentElement.clientHeight);
    await expect.poll(() => values).toEqual([false, true, false]);
  });

  /** A box in the middle of a long tab. */
  async function startWithBox() {
    const viewport = fakeViewport();
    const { app } = await start('from');
    const tab = app.shadowRoot!.querySelector('xc-from-tab')!;
    const field = Object.assign(document.createElement('xc-text-field'), { label: 'Far down' });
    const [before, after] = [document.createElement('div'), document.createElement('div')];
    before.style.height = '2000px';
    after.style.height = '2000px';
    const scroller = tab.shadowRoot!.querySelector('.scroller')!;
    scroller.append(before, field, after);
    await field.updateComplete;
    const box = page.getByRole('textbox', { name: 'Far down' }).element() as HTMLElement;
    box.focus();
    return { viewport, scroller, box };
  }

  it('scrolls the focused box into view when the keyboard opens and when it grows', async () => {
    const { viewport, box } = await startWithBox();

    for (const height of [400, 200]) {
      viewport.resize(height);
      await expect.poll(() => box.getBoundingClientRect().bottom).toBeLessThanOrEqual(height);
    }
  });

  it('scrolls the focused box into view above a low bar, which is no keyboard: the tabs stay', async () => {
    const { viewport, scroller, box } = await startWithBox();
    const end = () => scroller.getBoundingClientRect().bottom;
    scroller.scrollTop += box.getBoundingClientRect().bottom - end(); // the box is the last that can be seen

    viewport.resize(document.documentElement.clientHeight - 60);

    await expect.poll(() => box.getBoundingClientRect().bottom).toBeLessThanOrEqual(end());
    await expect.element(tabs()).toBeVisible();
  });

  it("doesn't scroll to a box that has lost the focus when no keyboard opens or closes", async () => {
    const { viewport, scroller, box } = await startWithBox();
    box.blur();
    scroller.scrollTop = 1000;

    viewport.resize(document.documentElement.clientHeight - 60);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    expect(scroller.scrollTop).toBe(1000);
  });

  it('leaves no room for the bottom edge of the screen while the keyboard covers it', async () => {
    const viewport = fakeViewport();
    const style = document.createElement('style');
    style.textContent = 'xc-app { --xc-safe-bottom: 34px; }'; // as on an iPhone; it is 0 in these browsers
    document.body.append(style);
    const { app } = await start('from');
    const safeBottom = () => getComputedStyle(app).getPropertyValue('--xc-safe-bottom');
    expect(safeBottom()).toBe('34px');

    viewport.resize(100);

    expect(safeBottom()).toBe('0px');
  });

  /** As in Safari, which reports for 0.4 s after the box has lost the focus that the keyboard is still open. */
  async function startTyping() {
    const viewport = fakeViewport();
    const { app } = await start('from');
    const box = page.getByRole('textbox', { name: 'Numerator' });
    await expect.element(box).toBeVisible();
    (box.element() as HTMLElement).focus();
    viewport.resize(200);
    await app.updateComplete;
    const openSheet = () =>
      (page.getByRole('button', { name: 'Interval size unit: Cents' }).element() as HTMLElement).click();
    return { app, openSheet };
  }

  it('gives a sheet its final place at once, while the keyboard closes', async () => {
    const { app, openSheet } = await startTyping();

    openSheet();
    await Promise.resolve();

    expect(app.offsetHeight).toBe(document.documentElement.clientHeight);
  });

  it('keeps a sheet above the keyboard if a box in it gets the focus at once', async () => {
    const { app, openSheet } = await startTyping();

    openSheet();
    (page.getByRole('textbox', { name: 'Another EDO' }).element() as HTMLElement).focus();
    await Promise.resolve();

    expect(app.offsetHeight).toBe(200);
  });

  it('moves a sheet above the keyboard as soon as a box in it gets the focus, while the keyboard closes', async () => {
    const { app, openSheet } = await startTyping();
    openSheet();
    await Promise.resolve();
    expect(app.offsetHeight).toBe(document.documentElement.clientHeight);

    // The focus moves within the sheet, and the keyboard stays, so the browser reports nothing
    (page.getByRole('textbox', { name: 'Another EDO' }).element() as HTMLElement).focus();

    expect(app.offsetHeight).toBe(200);
  });

  it('stops following the visible area when it is removed', async () => {
    const viewport = fakeViewport();
    const { app } = await start('from');
    document.body.replaceChildren();

    viewport.resize(100);

    expect(app.style.getPropertyValue('--xc-visible-height')).not.toBe('100px');
  });
});
