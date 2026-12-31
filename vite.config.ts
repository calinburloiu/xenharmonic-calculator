import { createHash } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { playwright } from '@vitest/browser-playwright';
import { VitePWA, type VitePWAOptions } from 'vite-plugin-pwa';
import { configDefaults, defineConfig } from 'vitest/config';
import { checkLibraries, LIBRARIES, libraryOf, licenseTexts, ownLicense, type Part } from './scripts/licenses.ts';

const BASE = '/xenharmonic-calculator/';

/** See docs/ux/app-icon.md#manifest. */
const MANIFEST: VitePWAOptions['manifest'] = {
  name: 'Xenharmonic Calculator',
  short_name: 'Xenharmonic',
  description: 'A pocket calculator for composers of microtonal music: just intonation ratios, cents, EDOs and chords.',
  lang: 'en',
  start_url: '.',
  scope: '.',
  display: 'standalone',
  theme_color: '#DDE9E3',
  background_color: '#DDE9E3',
  icons: [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};

/** See docs/architecture/tooling.md#pwa. */
const SERVICE_WORKER: VitePWAOptions['workbox'] = {
  cacheId: 'xenharmonic-calculator', // all sites of calinburloiu.github.io share their caches
  // A new version doesn't wait until all windows are closed. When they reload is up to src/app/update.ts
  skipWaiting: true,
  clientsClaim: true,
  importScripts: ['sw-cache-errors.js'],
  globPatterns: ['**/*.{js,css,html,woff2,json,svg,png}'],
  globIgnores: ['sw*.js'], // the worker itself
  // The app has only one address. Older versions had a page for the license texts, too, and a window that still runs one
  // links to it. The installed app shows it in place of itself: without this, that is a 404 without a way back
  navigateFallback: 'index.html',
  navigateFallbackAllowlist: [/\/licenses\.html$/],
  inlineWorkboxRuntime: true,
  sourcemap: true, // only for `licensesPlugin`, which deletes it
  manifestTransforms: [
    // So a version is installed only if every file is the one of this build, and not one that some server still had.
    // Only the manifest gets no hash: the plugin adds it later
    (entries) => ({
      manifest: entries.map((entry) => ({ ...entry, integrity: integrityOf(join(builtInto, entry.url)) })),
    }),
  ],
};

const integrityOf = (path: string): string =>
  `sha256-${createHash('sha256').update(readFileSync(path)).digest('base64')}`;

/** Not `build.outDir` below, because `--outDir` can replace it. */
let builtInto: string;
const outDirPlugin: Plugin = {
  name: 'out-dir',
  configResolved({ root, build }) {
    builtInto = resolve(root, build.outDir);
  },
};

/** Browsers keep a service worker, so the next build on the same port would first show this one. */
const previewWithoutWorker: Plugin = {
  name: 'preview-without-worker',
  configurePreviewServer(server) {
    server.middlewares.use(`${BASE}sw.js`, (_, response) => {
      response.setHeader('Content-Type', 'text/javascript');
      response.end(readFileSync(join(import.meta.dirname, 'scripts/pass-through-worker.js')));
    });
  },
};

/** Without the usual `\0` before it: `libraryOf` would take the module for one that a build tool has added. */
const LICENSES_MODULE = 'virtual:licenses';

/**
 * Gives the app its own license text and those of what it contains, and fails if it contains a library that isn't in
 * the list. See docs/architecture/tooling.md#licenses-of-the-libraries.
 */
function licensesPlugin(part: Exclude<Part, 'swift'>): Plugin {
  const shipped = new Set<string>();
  let failed = false;
  const add = (id: string) => {
    const library = libraryOf(id);
    if (library !== undefined) {
      shipped.add(library);
    }
  };
  return {
    name: 'licenses',
    resolveId: (id) => (id === LICENSES_MODULE ? id : undefined),
    load(id) {
      if (id !== LICENSES_MODULE) {
        return undefined;
      }
      const texts = [
        ownLicense(import.meta.dirname),
        ...licenseTexts(part, LIBRARIES, join(import.meta.dirname, 'node_modules')),
      ];
      return `export const LICENSE_TEXTS = ${JSON.stringify(texts)};`;
    },
    transform: {
      order: 'pre',
      filter: { id: /\.css$/ },
      handler(code) {
        // Vite puts imported styles into the file that imports them, so they are no modules of the bundle
        for (const [, file] of code.matchAll(/@import\s+(?:url\()?['"]([^'"./][^'"]*)/g)) {
          add(`node_modules/${file!}`);
        }
      },
    },
    buildEnd(error) {
      failed = error !== undefined; // `closeBundle` runs also then, but isn't always given the error
    },
    generateBundle(_, bundle) {
      for (const file of Object.values(bundle)) {
        (file.type === 'chunk' ? Object.keys(file.modules) : file.originalFileNames).forEach(add);
      }
    },
    closeBundle: {
      order: 'post', // after the service worker is written
      sequential: true,
      handler(error) {
        if (error || failed) {
          return;
        }
        if (part === 'web') {
          const worker = join(builtInto, 'sw.js');
          const map = JSON.parse(readFileSync(`${worker}.map`, 'utf8')) as { readonly sources: readonly string[] };
          map.sources.forEach(add);
          rmSync(`${worker}.map`);
          writeFileSync(worker, readFileSync(worker, 'utf8').replaceAll(/^\/\/# sourceMappingURL=.*\n?/gm, ''));
        }
        checkLibraries(part, shipped, LIBRARIES);
      },
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: mode === 'native' ? './' : BASE,
  build: {
    outDir: mode === 'native' ? 'dist/native' : 'dist/web',
    target: 'baseline-widely-available',
  },
  plugins: [
    outDirPlugin,
    previewWithoutWorker,
    VitePWA({
      disable: mode === 'native', // a web view doesn't support workers for local files
      injectRegister: null, // src/app/main.ts does it
      includeManifestIcons: false, // they are in `globPatterns`
      manifest: MANIFEST,
      workbox: SERVICE_WORKER,
    }),
    licensesPlugin(mode === 'native' ? 'native' : 'web'),
  ],
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'core',
          environment: 'node',
          include: ['{src/{core,platform,app},scripts}/**/*.test.ts'],
          exclude: [...configDefaults.exclude, '**/*.browser.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'browser',
          include: ['src/**/*.browser.test.ts'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }, { browser: 'webkit' }, { browser: 'firefox' }],
          },
        },
      },
    ],
  },
}));
