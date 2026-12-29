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

import type { TemplateResult } from 'lit';
import type { SizeUnit } from '../src/core/state/app-state.ts';

/** One state of a component on the page. */
export interface ComponentState {
  readonly title: string;
  /** In px. */
  readonly width: number;
  readonly template: TemplateResult;
  /** Cents, unless told otherwise. */
  readonly unit?: SizeUnit;
  /** In px, for a phone on its side with the on-screen keyboard open: the height of the app. */
  readonly lowHeight?: number;
  /** Without the surface behind it, for a component that brings its own. */
  readonly isOnGround?: boolean;
}
