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

import { html, render } from 'lit';
import { provideContexts } from '../tests/support/contexts.ts';
import type { ComponentState } from './component-state.ts';
import { candidateDetailsStates } from './xc-candidate-details.ts';
import { chordRatioStates } from './xc-chord-ratio.ts';
import { factorizationStates } from './xc-factorization.ts';
import { fractionStates } from './xc-fraction.ts';
import { intervalNamesStates } from './xc-interval-names.ts';
import { nameSearchSheetStates } from './xc-name-search-sheet.ts';
import { numberFieldStates } from './xc-number-field.ts';
import { ratioStates } from './xc-ratio.ts';
import { ratioRowStates } from './xc-ratio-row.ts';
import { ratioSheetStates } from './xc-ratio-sheet.ts';
import { resultRatioStates } from './xc-result-ratio.ts';
import { rulerStates } from './xc-ruler.ts';
import { searchSettingsStates } from './xc-search-settings.ts';
import { segmentedStates } from './xc-segmented.ts';
import { stepperFieldStates } from './xc-stepper-field.ts';

const COMPONENTS: Readonly<Record<string, readonly ComponentState[]>> = {
  'xc-ratio': ratioStates,
  'xc-ratio-sheet': ratioSheetStates,
  'xc-result-ratio': resultRatioStates,
  'xc-segmented': segmentedStates,
  'xc-stepper-field': stepperFieldStates,
  'xc-number-field': numberFieldStates,
  'xc-ratio-row': ratioRowStates,
  'xc-candidate-details': candidateDetailsStates,
  'xc-search-settings': searchSettingsStates,
  'xc-chord-ratio': chordRatioStates,
  'xc-ruler': rulerStates,
  'xc-fraction': fractionStates,
  'xc-factorization': factorizationStates,
  'xc-interval-names': intervalNamesStates,
  'xc-name-search-sheet': nameSearchSheetStates,
};

const app = document.querySelector('xc-app')!;

/** All components, or the one in the hash. */
function show(): void {
  const chosen = location.hash.slice(1);
  const tags = Object.keys(COMPONENTS);
  render(
    html`
      <nav><a href="#">All</a>${tags.map((tag) => html`<a href="#${tag}">${tag}</a>`)}</nav>
      ${tags
        .filter((tag) => chosen === '' || chosen === tag)
        .map(
          (tag) => html`
            <h2>${tag}</h2>
            <div class="states">${COMPONENTS[tag]!.map(createState)}</div>
          `,
        )}
    `,
    app,
  );
}

/** Each state has its own contexts. */
function createState({ title, width, template, unit, lowHeight, isOnGround = false }: ComponentState): HTMLElement {
  const figure = document.createElement('figure');
  const contexts = provideContexts(figure);
  if (unit !== undefined) {
    contexts.chooseUnit(unit);
  }
  let style = `width: ${width}px`;
  if (lowHeight !== undefined) {
    contexts.openKeyboard();
    style += `; height: ${lowHeight}px; display: flex; flex-direction: column; container: app / size`;
  }
  render(
    html`
      <figcaption>${title}</figcaption>
      <div class=${isOnGround ? 'stage ground' : 'stage'} style=${style}>${template}</div>
    `,
    figure,
  );
  return figure;
}

/** Components ask for a change of their value, and here they always get it. */
app.addEventListener('xc-change', (event) => {
  Object.assign(event.composedPath()[0]!, { value: (event as CustomEvent<{ readonly value: unknown }>).detail.value });
});
window.addEventListener('hashchange', show);
show();
