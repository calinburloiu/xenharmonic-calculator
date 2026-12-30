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

// Only its address: the names have another license than the code, and must stay out of the bundle (NAME-5)
import namesUrl from '../../data/xen-wiki/interval-names.json?url';
import { parseState } from '../core/state/parse-state.ts';
import { LocalStorageState } from '../platform/local-storage-state.ts';
import type { StatePort } from '../platform/ports.ts';
import { WebAudioPlayer } from '../platform/web-audio-player.ts';
import { WebClipboard } from '../platform/web-clipboard.ts';
import { loadNames } from './load-names.ts';
import { saveChanges } from './save-changes.ts';
import { Store } from './store.ts';
import { newVersion, reloadWhenHidden } from './update.ts';
import './xc-app.ts';

// Only the web build has a service worker. This starts first, so that no new version is missed
const workers = import.meta.env.MODE === 'production' ? navigator.serviceWorker : undefined;
const updating = workers && newVersion(workers);

const loadingNames = loadNames(namesUrl);
// Known at build time, so the web build has no code of Capacitor
const statePort: StatePort =
  import.meta.env.MODE === 'native'
    ? new (await import('../platform/preferences-state.ts')).PreferencesState()
    : new LocalStorageState();
const [names, state] = await Promise.all([loadingNames, statePort.load()]);
const store = new Store(parseState(state));
saveChanges(store, statePort);

const app = document.createElement('xc-app');
app.store = store;
app.services = { clipboard: new WebClipboard(), player: new WebAudioPlayer(), names };
document.body.append(app);

// Last, so that its download doesn't slow down the first visit
workers?.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
  // Refused, for example in a private window: the app works online
});
void updating?.then(() => reloadWhenHidden(app, store, statePort, () => location.reload()));
