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

import { html, LitElement } from 'lit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_STATE, type AppState } from '../core/state/app-state.ts';
import type { StatePort } from '../platform/ports.ts';
import { saveChanges } from './save-changes.ts';
import { Store } from './store.ts';
import { newVersion, reloadWhenHidden } from './update.ts';

const TYPED: AppState = { ...INITIAL_STATE, from: { ...INITIAL_STATE.from, nameSearch: 'typed' } };

/** A component in a component, as in the app. */
class XcTestOuter extends LitElement {
  override render() {
    return html`<xc-test-inner></xc-test-inner>`;
  }
}
class XcTestInner extends LitElement {
  override render() {
    return html`<dialog></dialog>
      <input />`;
  }
}
customElements.define('xc-test-outer', XcTestOuter);
customElements.define('xc-test-inner', XcTestInner);

let visibility: DocumentVisibilityState = 'visible';

function setVisibility(value: DocumentVisibilityState): void {
  visibility = value;
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  document.dispatchEvent(new Event('visibilitychange'));
}

/** `load` waits for nothing but promises, and so does what follows. */
const answered = () => new Promise((resolve) => setTimeout(resolve));

async function setUp({ stored = null as string | null, state = INITIAL_STATE, refused = false } = {}) {
  const store = new Store(state);
  const storage = { json: stored };
  const port: StatePort = {
    load: () => Promise.resolve(storage.json),
    save: (json) => {
      storage.json = refused ? null : json;
      return Promise.resolve();
    },
  };
  const app = document.body.appendChild(document.createElement('xc-test-outer')) as XcTestOuter;
  await app.updateComplete;
  const inner = app.shadowRoot!.querySelector<XcTestInner>('xc-test-inner')!;
  await inner.updateComplete;
  const reload = vi.fn<() => void>();
  return {
    store,
    storage,
    reload,
    dialog: inner.shadowRoot!.querySelector('dialog')!,
    input: inner.shadowRoot!.querySelector('input')!,
    start: async () => {
      saveChanges(store, port);
      reloadWhenHidden(app, store, port, reload);
      await answered();
    },
    hide: async () => {
      setVisibility('hidden');
      await answered();
    },
  };
}

afterEach(() => {
  setVisibility('visible');
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('a new version (PLT-6)', () => {
  const setUpWorkers = (controller: object | null) => {
    const workers = Object.assign(new EventTarget(), { controller });
    const onNewVersion = vi.fn();
    void newVersion(workers as unknown as ServiceWorkerContainer).then(onNewVersion);
    return {
      onNewVersion,
      takeOver: async () => {
        workers.dispatchEvent(new Event('controllerchange'));
        await answered();
      },
    };
  };

  it('is there when another worker takes over the page', async () => {
    const { onNewVersion, takeOver } = setUpWorkers({});
    await answered();
    expect(onNewVersion).not.toHaveBeenCalled();

    await takeOver();
    expect(onNewVersion).toHaveBeenCalled();
  });

  it('is not what the first worker brings, on the first visit', async () => {
    const { onNewVersion, takeOver } = setUpWorkers(null);

    await takeOver();
    expect(onNewVersion).not.toHaveBeenCalled();

    await takeOver();
    expect(onNewVersion).toHaveBeenCalled();
  });
});

describe('reloading for a new version (PLT-6)', () => {
  it('waits until the page is hidden', async () => {
    const { start, hide, reload } = await setUp();

    await start();
    expect(reload).not.toHaveBeenCalled();

    await hide();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('happens at once if the page is hidden already', async () => {
    const { start, reload } = await setUp();
    setVisibility('hidden');

    await start();

    expect(reload).toHaveBeenCalledOnce();
  });

  it('does not happen when the page is shown', async () => {
    const { start, reload } = await setUp();

    await start();
    setVisibility('visible');
    await answered();

    expect(reload).not.toHaveBeenCalled();
  });

  it('comes after the last change is saved (SET-1)', async () => {
    const { start, hide, reload, store, storage } = await setUp();
    await start();

    store.update(() => TYPED);
    reload.mockImplementation(() => expect(storage.json).toBe(JSON.stringify(TYPED)));
    await hide();

    expect(reload).toHaveBeenCalledOnce();
  });

  it('does not happen if storage is refused and something was typed', async () => {
    const { start, hide, reload, store } = await setUp({ refused: true });
    await start();

    store.update(() => TYPED);
    await hide();

    expect(reload).not.toHaveBeenCalled();
  });

  it('does not happen if another window has saved something else', async () => {
    const { start, hide, reload, storage } = await setUp({ stored: JSON.stringify(TYPED), state: TYPED });
    await start();

    storage.json = JSON.stringify(INITIAL_STATE);
    await hide();
    expect(reload).not.toHaveBeenCalled();

    storage.json = JSON.stringify(TYPED);
    await hide();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('happens if only the tab differs, because the address has it', async () => {
    const { start, hide, reload } = await setUp({ stored: JSON.stringify({ ...INITIAL_STATE, tab: 'chord' }) });

    await start();
    await hide();

    expect(reload).toHaveBeenCalledOnce();
  });

  it('happens if what is stored has only another form', async () => {
    const { from } = TYPED;
    const { start, hide, reload } = await setUp({ stored: JSON.stringify({ from, version: 1 }), state: TYPED });

    await start();
    await hide();

    expect(reload).toHaveBeenCalledOnce();
  });

  it('waits until an open sheet is closed', async () => {
    const { start, hide, reload, dialog } = await setUp();
    await start();

    dialog.showModal();
    await hide();
    expect(reload).not.toHaveBeenCalled();

    dialog.close();
    await hide();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('waits while a component says that it holds something that is not saved', async () => {
    const { start, hide, reload, input } = await setUp();
    await start();

    input.toggleAttribute('data-unsaved', true);
    await hide();
    expect(reload).not.toHaveBeenCalled();

    input.toggleAttribute('data-unsaved', false);
    await hide();
    expect(reload).toHaveBeenCalledOnce();
  });
});
