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
import { INITIAL_STATE, type SizeUnit } from '../../src/core/state/app-state.ts';
import { keyboardContext, settingsContext } from '../../src/ui/contexts.ts';

/** Gives the components in `element` what `xc-app` does: at first the settings of the first launch, and no keyboard. */
export function provideContexts(element: HTMLElement) {
  const settings = new ContextProvider(element, { context: settingsContext, initialValue: INITIAL_STATE.settings });
  const keyboard = new ContextProvider(element, { context: keyboardContext, initialValue: false });
  return {
    chooseUnit: (unit: SizeUnit): void => settings.setValue({ ...INITIAL_STATE.settings, unit }),
    openKeyboard: (): void => keyboard.setValue(true),
  };
}
