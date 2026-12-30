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

// Makes licenses.html while the app is built. See docs/architecture/tooling.md#licenses-of-the-libraries

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** The web app, and the two parts of the iPhone app: its web files, and its Swift packages. */
export type Part = 'web' | 'native' | 'swift';

export interface Library {
  /** As `libraryOf` and `swiftLibraries` return it: usually the npm package. */
  readonly name: string;
  /** Where it is shipped, if not in the web files of both apps. */
  readonly parts?: readonly Part[];
  /** Only if the text isn't simply what the folder of the package has. `file` is a path in `node_modules`. */
  readonly license?: { readonly file: string; readonly until?: string; readonly note?: string };
}

/** Everything of others that the web app or the iPhone app ships. A build fails if it ships anything else. */
export const LIBRARIES: readonly Library[] = [
  { name: '@fontsource-variable/archivo' },
  { name: 'lit' },
  { name: 'lit-html' },
  { name: 'lit-element' },
  { name: '@lit/reactive-element' },
  { name: '@lit/context' },
  { name: '@capacitor/core', parts: ['native'] },
  { name: '@capacitor/ios', parts: ['swift'] },
  { name: '@capacitor/preferences', parts: ['native', 'swift'] },
  { name: 'workbox-core', parts: ['web'] },
  { name: 'workbox-precaching', parts: ['web'] },
  { name: 'workbox-routing', parts: ['web'] },
  { name: 'workbox-strategies', parts: ['web'] },
  // It adds some code of its own to each build. The rest of its file is about code that stays in the build tool
  { name: 'vite', license: { file: 'vite/LICENSE.md', until: '# Licenses of bundled dependencies' } },
  {
    // What Lit's decorators are compiled to. It comes from inside of Rolldown, so the package isn't installed. This is
    // what the file and LICENSE-typescript in there say
    name: '@oxc-project/runtime/decorate',
    license: {
      file: 'typescript/LICENSE.txt',
      note:
        'Copyright (c) Microsoft Corporation. Copied from TypeScript, and modified by Oxc to export the helper as a\n' +
        'module.',
    },
  },
];

const TITLE = 'Licenses of the libraries in Xenharmonic Calculator';

/** The colors are those of src/ui/tokens.css. The page has no script and needs no other file. */
const HEAD = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${TITLE}</title>
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#DDE9E3">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0F2520">
<style>
  :root {
    --ground: #dde9e3;
    --ink: #10302a;
    --accent: #0a5b49;
    color-scheme: light dark;
    -webkit-text-size-adjust: 100%;
    text-size-adjust: 100%;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --ground: #0f2520;
      --ink: #e6f2ed;
      --accent: #86d9bc;
    }
  }
  /* iOS only: 1rem follows the text size set in the system */
  @supports (-webkit-touch-callout: none) {
    html {
      font: -apple-system-body;
    }
  }
  body {
    margin: 0;
    background: var(--ground);
    color: var(--ink);
    font-family: system-ui, sans-serif;
    line-height: 1.4;
  }
  nav,
  main {
    --side: calc((100% - 45rem) / 2); /* the text is at most 45rem wide */
    padding: 0 max(16px, env(safe-area-inset-right), var(--side)) 0 max(16px, env(safe-area-inset-left), var(--side));
  }
  main {
    padding-top: 16px;
    padding-bottom: max(24px, env(safe-area-inset-bottom));
  }
  /* In a browser, the page has a tab of its own. The installed app shows it in place of itself, without a way back */
  nav {
    display: none;
  }
  @media (display-mode: standalone) {
    nav {
      display: block;
      position: sticky;
      top: 0;
      padding-top: env(safe-area-inset-top);
      background: var(--ground);
    }
  }
  a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    margin: 0 -8px; /* room for the focus ring */
    padding: 0 8px;
    color: var(--accent);
    font-weight: 600;
  }
  a:focus-visible {
    outline: 3px solid var(--accent);
    outline-offset: -3px;
  }
  h1 {
    margin: 0;
    font-size: 1.25rem;
  }
  h2 {
    margin: 32px 0 8px;
    font-size: 1rem;
  }
  h1,
  h2,
  pre {
    overflow-wrap: anywhere;
  }
  pre {
    margin: 0;
    font: inherit;
    font-size: 0.8125rem;
    white-space: pre-wrap;
  }
</style>
</head>
<body>
<nav><a href="./">Back to the calculator</a></nav>
<main>
<h1>${TITLE}</h1>
<p>The web app and the iPhone app contain code and a font of others, under the licenses below.</p>
`;
const EVERYWHERE: readonly Part[] = ['web', 'native'];
const WHERE: Readonly<Record<Part, string>> = {
  web: 'the web app',
  native: 'the iPhone app',
  swift: 'the Swift part of the iPhone app',
};
const HOW_TO_FIX = 'See LIBRARIES in scripts/licenses.ts, and docs/architecture/tooling.md#licenses-of-the-libraries';

/** Which library a module or a file of the build comes from, or `undefined` if it is our own. */
export function libraryOf(id: string): string | undefined {
  const inPackage = /.*[\\/]?\bnode_modules[\\/]((?:@[^\\/]+[\\/])?[^\\/]+)/.exec(id)?.[1];
  if (inPackage !== undefined) {
    return inPackage.replace('\\', '/');
  }
  if (!id.startsWith('\0')) {
    return undefined;
  }
  // A build tool has added it. The helpers of Oxc have different licenses, so each one counts on its own
  const helper = /^\0@oxc-project\+runtime@.*\/(\w+)\.js$/.exec(id)?.[1];
  return helper === undefined ? id.slice(1).replace(/^(vite|rolldown)\/.*/, '$1') : `@oxc-project/runtime/${helper}`;
}

/** What a `Package.swift` brings into the app, also through the packages that it needs. */
export function swiftLibraries(manifest: string): ReadonlySet<string> {
  const libraries = new Set<string>();
  const seen = new Set<string>();
  const read = (file: string): void => {
    if (seen.has(file)) {
      return;
    }
    seen.add(file);
    const text = readFileSync(file, 'utf8');
    for (const [, kind, location] of text.matchAll(/\.package\([^)]*?\b(path|url):\s*"([^"]+)"/g)) {
      if (kind === 'url') {
        libraries.add(location!);
        continue;
      }
      const folder = join(dirname(file), location!);
      const npm = join(folder, 'package.json');
      libraries.add(existsSync(npm) ? (JSON.parse(readFileSync(npm, 'utf8')) as { name: string }).name : location!);
      read(join(folder, 'Package.swift'));
    }
    // Code of Apache Cordova, in the npm package of Capacitor but under another license. Only some plugins need it
    if (/\.product\(\s*name:\s*"(Capacitor)?Cordova"/.test(text)) {
      libraries.add('Cordova');
    }
  };
  read(manifest);
  return libraries;
}

/** Throws unless `part` ships exactly what is in the list for it. */
export function checkLibraries(part: Part, shipped: ReadonlySet<string>, libraries: readonly Library[]): void {
  const listed = new Set(libraries.filter(({ parts = EVERYWHERE }) => parts.includes(part)).map(({ name }) => name));
  const problems = [
    ['ships', 'without their licenses', [...shipped].filter((name) => !listed.has(name))],
    ["doesn't ship", 'but licenses.html says so', [...listed].filter((name) => !shipped.has(name))],
  ] as const;
  const messages = problems
    .filter(([, , names]) => names.length > 0)
    .map(([verb, what, names]) => `${WHERE[part]} ${verb} ${names.sort().join(', ')}, ${what}.`);
  if (messages.length > 0) {
    throw new Error(`Licenses: ${messages.join(' ')}\n${HOW_TO_FIX}`);
  }
}

/** The content of licenses.html. Throws if a library has no text. */
export function licensesPage(libraries: readonly Library[], modules: string): string {
  const namesOf = new Map<string, string[]>();
  const missing: string[] = [];
  for (const library of libraries) {
    const text = textOf(library, modules);
    if (text === undefined) {
      missing.push(library.name);
      continue;
    }
    const names = namesOf.get(text) ?? [];
    names.push(library.name + whereOnly(library));
    namesOf.set(text, names);
  }
  if (missing.length > 0) {
    throw new Error(`Licenses: No license text for ${missing.join(', ')}.\n${HOW_TO_FIX}`);
  }
  const sections = [...namesOf].map(
    ([text, names]) => `<h2>${escaped(names.join(', '))}</h2>\n<pre>${escaped(text)}</pre>\n`,
  );
  return `${HEAD}${sections.join('')}</main>\n</body>\n</html>\n`;
}

/** For the content of an element, not for an attribute. */
function escaped(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
}

function whereOnly({ parts = EVERYWHERE }: Library): string {
  if (!parts.includes('web')) {
    return ' (only in the iPhone app)';
  }
  return parts.length === 1 ? ' (only in the web app)' : '';
}

function textOf({ name, license }: Library, modules: string): string | undefined {
  const files = license === undefined ? licenseFiles(name, modules) : [license.file];
  const texts = files.map((file) => {
    const path = join(modules, file);
    const text = existsSync(path) ? readFileSync(path, 'utf8') : '';
    const end = license?.until === undefined ? text.length : text.indexOf(license.until);
    return text
      .slice(0, Math.max(end, 0))
      .replaceAll(/[^\S\n]+$/gm, '')
      .replace(/^\n+/, '')
      .trimEnd();
  });
  if (texts.length === 0 || texts.includes('')) {
    return undefined;
  }
  return [...(license?.note === undefined ? [] : [license.note]), ...texts].join('\n\n');
}

function licenseFiles(name: string, modules: string): readonly string[] {
  const folder = join(modules, name);
  const all = existsSync(folder) ? readdirSync(folder).sort() : [];
  const license = all.filter((file) => /^(licen[cs]e|copying)\b/i.test(file));
  // The Apache License asks for the notice, too
  return license.length === 0
    ? []
    : [...license, ...all.filter((file) => /^notice\b/i.test(file))].map((file) => join(name, file));
}

// At the end of `npm run ios:sync`, because only `cap sync` brings the Swift packages up to date
if (import.meta.main) {
  checkLibraries('swift', swiftLibraries(join(import.meta.dirname, '../ios/App/CapApp-SPM/Package.swift')), LIBRARIES);
}
