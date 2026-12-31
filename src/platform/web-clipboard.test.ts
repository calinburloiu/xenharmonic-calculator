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

import { afterEach, describe, expect, it, vi } from 'vitest';
import { WebClipboard } from './web-clipboard.ts';

afterEach(() => vi.unstubAllGlobals());

const writeText = vi.fn<(text: string) => Promise<void>>();
const readText = vi.fn<() => Promise<string>>();

/** Takes the place of the browser's clipboard. */
function stubClipboard(clipboard: object | undefined = { writeText, readText }): void {
  vi.stubGlobal('navigator', { clipboard });
}

const refusal = () => new DOMException('Refused', 'NotAllowedError');

describe('WebClipboard (RAT-7)', () => {
  it('writes the text', async () => {
    stubClipboard();
    writeText.mockResolvedValueOnce();

    expect(await new WebClipboard().writeText('5/4')).toBe(true);
    expect(writeText).toHaveBeenLastCalledWith('5/4');
  });

  it('reads the text as it is', async () => {
    stubClipboard();
    readText.mockResolvedValueOnce(' 5/4\n');

    expect(await new WebClipboard().readText()).toEqual({ ok: true, text: ' 5/4\n' });
  });

  it.each(['', ' \n\t'])('reads %j as empty', async (text) => {
    stubClipboard();
    readText.mockResolvedValueOnce(text);

    expect(await new WebClipboard().readText()).toEqual({ ok: false, reason: 'empty' });
  });

  it('asks the browser before it returns, or the browser refuses', () => {
    stubClipboard();
    writeText.mockClear().mockResolvedValueOnce();
    readText.mockClear().mockResolvedValueOnce('5/4');
    const clipboard = new WebClipboard();

    void clipboard.writeText('5/4');
    void clipboard.readText();

    expect(writeText).toHaveBeenCalledOnce();
    expect(readText).toHaveBeenCalledOnce();
  });

  it('tells when the browser refuses', async () => {
    stubClipboard();
    writeText.mockRejectedValueOnce(refusal());
    readText.mockRejectedValueOnce(refusal());
    const clipboard = new WebClipboard();

    expect(await clipboard.writeText('5/4')).toBe(false);
    expect(await clipboard.readText()).toEqual({ ok: false, reason: 'refused' });
  });

  it.each([
    ['a clipboard, as on a page without HTTPS', undefined],
    ['reading', {}],
  ])('is refused where the browser has not got %s', async (_, clipboard) => {
    vi.stubGlobal('navigator', { clipboard });

    expect(await new WebClipboard().writeText('5/4')).toBe(false);
    expect(await new WebClipboard().readText()).toEqual({ ok: false, reason: 'refused' });
  });
});
