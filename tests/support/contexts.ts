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

import { ContextProvider } from '@lit/context';
import { NameIndex } from '../../src/core/interval-names.ts';
import { INITIAL_STATE, type Settings, type SizeUnit } from '../../src/core/state/app-state.ts';
import {
  chordFullContext,
  keyboardContext,
  servicesContext,
  settingsContext,
  type Services,
} from '../../src/ui/contexts.ts';
import { FakeClipboard } from './fake-clipboard.ts';
import { FakePlayer } from './fake-player.ts';

/** Invented: the real names have another license than the code. */
export const NAMES = NameIndex.parse({
  intervals: [
    ['1/1', true, ['zero']],
    ['51/41', true, []],
    ['5/4', true, ['red step', 'narrow green step', 'first leap of the cat']],
    ['4/3', false, ['blue step']],
    ['262144/177147', true, ['crooked leap']],
    ['3/2', true, ['wide green step', 'blue leap']],
    ['27/16', true, ['Zoë’s leap', 'long green step that needs more than one line, because it has so many words']],
    ['2/1', true, ['circle']],
  ],
});

/**
 * Gives the components in `element` what `xc-app` does: at first the settings of the first launch, no keyboard and no
 * sound. `services` replaces some of the fake services.
 */
export function provideContexts(element: HTMLElement, services: Partial<Services> = {}) {
  const clipboard = new FakeClipboard();
  const player = new FakePlayer();
  new ContextProvider(element, {
    context: servicesContext,
    initialValue: { clipboard, player, names: NAMES, ...services },
  });
  const settings = new ContextProvider(element, { context: settingsContext, initialValue: INITIAL_STATE.settings });
  const keyboard = new ContextProvider(element, { context: keyboardContext, initialValue: false });
  const chordFull = new ContextProvider(element, { context: chordFullContext, initialValue: false });
  const change = (changed: Partial<Settings>): void => settings.setValue({ ...settings.value, ...changed });
  return {
    clipboard,
    player,
    change,
    chooseUnit: (unit: SizeUnit): void => change({ unit }),
    fillChord: (): void => chordFull.setValue(true),
    openKeyboard: (): void => keyboard.setValue(true),
    closeKeyboard: (): void => keyboard.setValue(false),
  };
}
