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

import type { ClipboardPort, ClipboardRead } from './ports.ts';

/** The clipboard of the browser, also in the iPhone app. Where it is missing, everything is refused. */
export class WebClipboard implements ClipboardPort {
  async writeText(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  async readText(): Promise<ClipboardRead> {
    try {
      const text = await navigator.clipboard.readText();
      return text.trim() === '' ? { ok: false, reason: 'empty' } : { ok: true, text };
    } catch {
      return { ok: false, reason: 'refused' };
    }
  }
}
