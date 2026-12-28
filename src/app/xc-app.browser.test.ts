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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { INITIAL_STATE, type SizeUnit, type TabId } from '../core/state/app-state.ts';
import { WebAudioPlayer } from '../platform/web-audio-player.ts';
import { servicesContext, settingsContext, type Services } from '../ui/contexts.ts';
import { focusedElement } from '../../tests/support/focus.ts';
import '../ui/tokens.css';
import { Store } from './store.ts';
import './xc-app.ts';

const TAB_TAGS = ['xc-from-tab', 'xc-to-tab', 'xc-operations-tab', 'xc-chord-tab'];

const SERVICES: Services = { player: new WebAudioPlayer() };

let address: string;

beforeEach(() => {
  address = location.href;
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
  history.replaceState(null, '', address);
});

async function start(tab: TabId) {
  const app = document.createElement('xc-app');
  app.store = new Store({ ...INITIAL_STATE, tab });
  app.services = SERVICES;
  document.body.append(app);
  await app.updateComplete;
  return {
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

    expect(services).toBe(SERVICES);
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

  it('stops following the address when it is removed', async () => {
    const { store } = await start('from');
    document.body.replaceChildren();
    const changed = new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }));

    location.hash = '#/to';
    await changed;

    expect(store.state.tab).toBe('from');
  });
});
