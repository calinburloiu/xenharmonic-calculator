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

import { parseState } from '../core/state/parse-state.ts';
import { LocalStorageState } from '../platform/local-storage-state.ts';
import type { StatePort } from '../platform/ports.ts';
import { WebAudioPlayer } from '../platform/web-audio-player.ts';
import { WebClipboard } from '../platform/web-clipboard.ts';
import { saveChanges } from './save-changes.ts';
import { Store } from './store.ts';
import './xc-app.ts';

// Known at build time, so the web build has no code of Capacitor
const statePort: StatePort =
  import.meta.env.MODE === 'native'
    ? new (await import('../platform/preferences-state.ts')).PreferencesState()
    : new LocalStorageState();
const store = new Store(parseState(await statePort.load()));
saveChanges(store, statePort);

const app = document.createElement('xc-app');
app.store = store;
app.services = { clipboard: new WebClipboard(), player: new WebAudioPlayer() };
document.body.append(app);
