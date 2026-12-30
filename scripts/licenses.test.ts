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

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkLibraries, libraryOf, licensesPage, swiftLibraries } from './licenses.ts';

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'licenses-'));
});
afterEach(() => rmSync(folder, { recursive: true }));

function write(path: string, text: string): string {
  const file = join(folder, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  return file;
}

describe('the library that a file of the build comes from', () => {
  it.each([
    ['/home/me/app/node_modules/lit-html/directives/live.js', 'lit-html'],
    ['../../../app/node_modules/workbox-core/_version.js', 'workbox-core'],
    ['node_modules/@lit/context/index.js?url', '@lit/context'],
    ['/app/node_modules/one/node_modules/@two/three/index.js', '@two/three'],
    ['C:\\app\\node_modules\\lit\\index.js', 'lit'],
    ['\0/app/node_modules/lit/index.js?commonjs-module', 'lit'],
    ['\0vite/preload-helper.js', 'vite'],
    ['\0rolldown/runtime.js', 'rolldown'],
    ['\0@oxc-project+runtime@0.164.0/helpers/esm/decorate.js', '@oxc-project/runtime/decorate'],
  ])('%j: %s', (id, library) => {
    expect(libraryOf(id)).toBe(library);
  });

  it.each(['/app/src/app/main.ts', '/app/index.html', 'data/xen-wiki/interval-names.json'])('%s: ours', (id) => {
    expect(libraryOf(id)).toBeUndefined();
  });

  it('is unknown for other code that a build tool adds, so that the check fails', () => {
    expect(libraryOf('\0plugin-helpers.js')).toBe('plugin-helpers.js');
  });
});

describe('the libraries of the Swift package', () => {
  const swift = (...dependencies: string[]) => `let package = Package(dependencies: [${dependencies.join(', ')}])`;

  it('are the npm packages that it needs, also through another one', () => {
    write('node_modules/@capacitor/ios/package.json', '{ "name": "@capacitor/ios" }');
    write('node_modules/@capacitor/ios/Package.swift', swift());
    write('node_modules/plugin/package.json', '{ "name": "plugin" }');
    write('node_modules/plugin/Package.swift', swift('.package(name: "ios", path: "../@capacitor/ios")'));
    const app = write('ios/Package.swift', swift('.package(name: "Plugin", path: "../node_modules/plugin")'));

    expect(swiftLibraries(app)).toEqual(new Set(['plugin', '@capacitor/ios']));
  });

  it('include those from the network and those that are no npm package', () => {
    write('ios/local/Package.swift', swift());
    const app = write(
      'ios/Package.swift',
      swift('.package(url: "https://example.org/x.git", from: "1.0.0")', '.package(path: "local")'),
    );

    expect(swiftLibraries(app)).toEqual(new Set(['https://example.org/x.git', 'local']));
  });

  it.each(['Cordova', 'CapacitorCordova'])('include Cordova, which is in the package of Capacitor: %s', (product) => {
    const app = write('Package.swift', `.product(name: "${product}", package: "capacitor-ios")`);

    expect(swiftLibraries(app)).toEqual(new Set(['Cordova']));
  });
});

describe('the check of what is shipped', () => {
  const libraries = [
    { name: 'both' },
    { name: 'worker', parts: ['web'] },
    { name: 'plugin', parts: ['native', 'swift'] },
  ] as const;

  it('accepts exactly what is in the list for the part', () => {
    expect(() => checkLibraries('web', new Set(['worker', 'both']), libraries)).not.toThrow();
    expect(() => checkLibraries('native', new Set(['plugin', 'both']), libraries)).not.toThrow();
    expect(() => checkLibraries('swift', new Set(['plugin']), libraries)).not.toThrow();
  });

  it('names every library that is not in the list, or only for another part', () => {
    expect(() => checkLibraries('web', new Set(['both', 'worker', 'plugin', 'new']), libraries)).toThrow(
      /ships new, plugin.*scripts\/licenses\.ts/s,
    );
  });

  it('names every library that is no longer shipped', () => {
    expect(() => checkLibraries('web', new Set(['both']), libraries)).toThrow(/doesn't ship worker/);
  });
});

describe('the page with the license texts', () => {
  const page = (...libraries: Parameters<typeof licensesPage>[0]) =>
    licensesPage(libraries, join(folder, 'node_modules'));

  it('has each text once, with the names of its libraries and where they are used', () => {
    write('node_modules/a/LICENSE', 'Copyright A\r\n\r\nDo it.  \r\n');
    write('node_modules/@b/b/LICENSE.md', 'Copyright A\n\nDo it.\n');
    write('node_modules/c/license.txt', 'Copyright C');

    const html = page({ name: 'a' }, { name: 'c', parts: ['swift'] }, { name: '@b/b', parts: ['web'] });

    expect(html.match(/Copyright A\n\nDo it\./g)).toHaveLength(1);
    expect(html).toContain('<h2>a, @b/b (only in the web app)</h2>\n<pre>Copyright A\n\nDo it.</pre>');
    expect(html).toContain('<h2>c (only in the iPhone app)</h2>\n<pre>Copyright C</pre>');
  });

  it('shows the texts as they are, whatever is in them', () => {
    write('node_modules/a/LICENSE', 'Copyright <a@example.org> & "others"\n</pre><script>alert(1)</script> &lt;');

    expect(page({ name: 'a' })).toContain(
      '<pre>Copyright &lt;a@example.org> &amp; "others"\n&lt;/pre>&lt;script>alert(1)&lt;/script> &amp;lt;</pre>',
    );
  });

  it('has a link to the start of the app, which only the installed app shows', () => {
    write('node_modules/a/LICENSE', 'Copyright A');

    const html = page({ name: 'a' });

    expect(html).toContain('<a href="./">Back to the calculator</a>');
    expect(html).toMatch(/nav \{\s+display: none;/);
    expect(html).toMatch(/@media \(display-mode: standalone\) \{\s+nav \{\s+display: block;/);
  });

  it('has a notice, too, which the Apache License asks for', () => {
    write('node_modules/a/LICENSE', 'Copyright A');
    write('node_modules/a/NOTICE', 'Notice of A');

    expect(page({ name: 'a' })).toContain('<pre>Copyright A\n\nNotice of A</pre>');
  });

  it('takes the text from where the list says, up to a line, after a note', () => {
    write('node_modules/other/LICENSE.md', 'Copyright O\n\n# Not shipped\nCopyright P');

    const html = page({ name: 'a', license: { file: 'other/LICENSE.md', until: '# Not shipped', note: 'Changed.' } });

    expect(html).toContain('<h2>a</h2>\n<pre>Changed.\n\nCopyright O</pre>');
  });

  it('fails for a library without a text, and names each one', () => {
    write('node_modules/a/README.md', 'MIT');
    write('node_modules/b/LICENSE', ' \n');
    write('node_modules/c/LICENSE', 'Copyright C');

    expect(() =>
      page(
        { name: 'a' },
        { name: 'b' },
        { name: 'c', license: { file: 'c/LICENSE', until: '# Gone' } },
        { name: 'd', license: { file: 'gone/LICENSE' } },
        { name: 'not-installed' },
      ),
    ).toThrow(/No license text for a, b, c, d, not-installed.*scripts\/licenses\.ts/s);
  });
});
