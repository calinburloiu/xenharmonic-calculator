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

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkLibraries, libraryOf, licenseTexts, ownLicense, swiftLibraries } from './licenses.ts';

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

describe('the license texts of an app', () => {
  const textsOf = (app: 'web' | 'native', ...libraries: Parameters<typeof licenseTexts>[1]) =>
    licenseTexts(app, libraries, join(folder, 'node_modules'));

  it('are there once each, with the names of their libraries', () => {
    write('node_modules/a/LICENSE', 'Copyright A\r\n\r\nDo it.  \r\n');
    write('node_modules/@b/b/LICENSE.md', 'Copyright A\n\nDo it.\n');
    write('node_modules/c/license.txt', 'Copyright C');

    expect(textsOf('web', { name: 'a' }, { name: 'c' }, { name: '@b/b' })).toEqual([
      { libraries: ['a', '@b/b'], text: 'Copyright A\n\nDo it.' },
      { libraries: ['c'], text: 'Copyright C' },
    ]);
  });

  it('are only those of what the app contains, in the iPhone app also of its Swift part', () => {
    const libraries = [
      { name: 'both' },
      { name: 'worker', parts: ['web'] },
      { name: 'plugin', parts: ['native', 'swift'] },
      { name: 'swift', parts: ['swift'] },
    ] as const;
    libraries.forEach(({ name }) => write(`node_modules/${name}/LICENSE`, `Copyright ${name}`));
    const namesIn = (app: 'web' | 'native') => textsOf(app, ...libraries).flatMap(({ libraries }) => libraries);

    expect(namesIn('web')).toEqual(['both', 'worker']);
    expect(namesIn('native')).toEqual(['both', 'plugin', 'swift']);
  });

  it('have a notice, too, which the Apache License asks for', () => {
    write('node_modules/a/LICENSE', 'Copyright A');
    write('node_modules/a/NOTICE', 'Notice of A');

    expect(textsOf('web', { name: 'a' })).toEqual([{ libraries: ['a'], text: 'Copyright A\n\nNotice of A' }]);
  });

  it('are taken from where the list says, up to a line, after a note', () => {
    write('node_modules/other/LICENSE.md', 'Copyright O\n\n# Not shipped\nCopyright P');
    const license = { file: 'other/LICENSE.md', until: '# Not shipped', note: 'Changed.' };

    expect(textsOf('web', { name: 'a', license })).toEqual([{ libraries: ['a'], text: 'Changed.\n\nCopyright O' }]);
  });

  it('fail for a library without a text, and name each one', () => {
    write('node_modules/a/README.md', 'MIT');
    write('node_modules/b/LICENSE', ' \n');
    write('node_modules/c/LICENSE', 'Copyright C');

    expect(() =>
      textsOf(
        'web',
        { name: 'a' },
        { name: 'b' },
        { name: 'c', license: { file: 'c/LICENSE', until: '# Gone' } },
        { name: 'd', license: { file: 'gone/LICENSE' } },
        { name: 'not-installed' },
      ),
    ).toThrow(/No license text for a, b, c, d, not-installed.*scripts\/licenses\.ts/s);
  });
});

describe('the license text of our own code', () => {
  it('is the one of the repository, under the name of the app', () => {
    write('LICENSE.txt', '\n   Apache License\r\n\r\nDo it.  \n');

    expect(ownLicense(folder)).toEqual({
      libraries: ['Xenharmonic Calculator'],
      text: '   Apache License\n\nDo it.',
    });
  });

  it('fails if there is none', () => {
    write('LICENSE.txt', ' \n');

    expect(() => ownLicense(folder)).toThrow(/LICENSE\.txt/);
  });
});
