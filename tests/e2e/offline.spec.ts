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

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BrowserContext, Page } from '@playwright/test';
import { builtVersion, changedVersion, Site } from '../support/site.ts';
import { expect, fontsLoaded, openFromMenu, test as base } from './fixtures.ts';

const PASS_THROUGH = readFileSync(join(import.meta.dirname, '../../scripts/pass-through-worker.js'));

/** `vite preview` has no real worker, so these tests have a server of their own. */
const test = base.extend<{ site: Site }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright asks for it
  site: async ({}, use, testInfo) => {
    const files = builtVersion();
    // The steps in docs/architecture/tooling.md#if-a-bad-version-is-deployed have to get through CI
    testInfo.skip(files.get('sw.js')!.equals(PASS_THROUGH), 'The site is built with the worker that does nothing');
    const site = await Site.start(files);
    await use(site);
    await site.stop();
  },
});

/** The first visit: until the worker is in charge of the page. */
async function visit(context: BrowserContext, site: Site): Promise<Page> {
  const page = await context.newPage();
  await page.goto(site.url);
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
  return page;
}

const isSaved = (page: Page, text: string) =>
  page.waitForFunction((text) => localStorage.getItem('xenharmonic-calculator/state')?.includes(`"${text}"`), text);
const typed = (page: Page) => page.getByRole('textbox', { name: 'Numerator' });
/** Only a `changedVersion` has its name in the page. */
const expectVersion = (page: Page, name: 'first' | 'second' | 'third') =>
  name === 'first'
    ? expect(page.locator('html')).not.toHaveAttribute('data-version')
    : expect(page.locator('html')).toHaveAttribute('data-version', name);
const workerReplaced = (page: Page) =>
  page.evaluate(
    () => new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(true))),
  );

/** A window can't be hidden in a test, so the page is told that it is. */
async function hide(page: Page): Promise<void> {
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

test('after one visit, the app opens offline, with the names and the font (PLT-6)', async ({ context, site }) => {
  const visited = await visit(context, site);
  await visited.close();
  await site.stop();

  const page = await context.newPage();
  await page.goto(site.url);

  await expect(page.getByRole('heading', { name: 'From Ratio' })).toBeVisible();
  await expect(page.locator('xc-interval-names').getByRole('listitem')).not.toHaveCount(0);
  await fontsLoaded(page);
  const fonts = await page.evaluate(() => [...document.fonts].map(({ family, status }) => `${family} ${status}`));
  expect(fonts.filter((font) => /Archivo Variable\W* loaded/.test(font))).not.toEqual([]);
  expect(fonts.filter((font) => font.endsWith('error'))).toEqual([]);
});

test('the license texts are in the app, also offline (PLT-6)', async ({ context, site, press }) => {
  const visited = await visit(context, site);
  await visited.close();
  await site.stop();
  const page = await context.newPage();
  await page.goto(site.url);

  await openFromMenu(page, press, 'Credits and licenses');

  const texts = page.getByRole('region', { name: 'License texts' });
  const libraries = texts.getByRole('heading', { level: 4 });
  for (const library of ['@lit/reactive-element', 'workbox-precaching', 'archivo']) {
    await expect(libraries.filter({ hasText: library })).toHaveCount(1);
  }
  await expect(libraries.filter({ hasText: 'capacitor' })).toHaveCount(0); // it is only in the iPhone app
  await expect(libraries.first()).toHaveText('Xenharmonic Calculator');
  await expect(texts.locator('pre').first()).toContainText('END OF TERMS AND CONDITIONS'); // the Apache License, whole
  await expect(texts).toContainText('Redistributions in binary form must reproduce the above copyright notice');
});

test("the ă in the copyright holder's name is in our font, also offline (PLT-6)", async ({ context, site, press }) => {
  const visited = await visit(context, site);
  await visited.close();
  await site.stop();
  const page = await context.newPage();
  await page.goto(site.url);
  // It isn't in the file with the basic letters, so the browser needs another one, which it requests only now
  const loaded = () =>
    page.evaluate(() =>
      [...document.fonts]
        .filter(({ status, unicodeRange }) => status === 'loaded' && /U\+10[02]-1/i.test(unicodeRange))
        .map(({ family }) => family.replaceAll(/["']/g, '')),
    );
  await fontsLoaded(page);
  expect(await loaded()).toEqual([]);

  await openFromMenu(page, press, 'About');

  await expect(page.getByText('© 2026 Călin-Andrei Burloiu', { exact: true })).toBeVisible();
  await expect.poll(loaded).toContain('Archivo Variable');
});

test('the old page with the licenses, which an old version may still link to, is the calculator (PLT-6)', async ({
  context,
  site,
}) => {
  const page = await visit(context, site);
  await typed(page).fill('7');
  await isSaved(page, '7');

  await page.goto(`${site.url}licenses.html`);
  await expect(typed(page)).toHaveValue('7');

  await site.stop();
  await page.reload();
  await expect(typed(page)).toHaveValue('7');
});

test('the worker and its cache keep to our part of the host (PLT-6)', async ({ context, site }) => {
  const page = await visit(context, site);

  expect(await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)).toBe(site.url);
  expect(await page.evaluate(() => caches.keys())).toEqual([expect.stringMatching(/^xenharmonic-calculator-/)]);

  await page.goto(`${site.origin}/another-site/`);
  await expect(page).toHaveTitle('Another page');
  expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
});

test('a new version takes over each window while it is hidden, with what was typed (PLT-6, SET-1)', async ({
  context,
  site,
}) => {
  const first = await visit(context, site);
  const second = await visit(context, site);
  await typed(first).fill('7');
  await isSaved(first, '7');
  const replaced = [workerReplaced(first), workerReplaced(second)];

  site.deploy(changedVersion(builtVersion(), 'second'));
  const third = await context.newPage();
  await third.goto(site.url); // opening the app is what makes the browser look for a new version
  await Promise.all(replaced);

  await expect(typed(third)).toHaveValue('7');
  // Nothing happens to a page that is seen. The third one can have either version: WebKit also looks for a new one 1 s
  // after a page has loaded, so sometimes it has taken over before the third one opens
  await expectVersion(first, 'first');
  await expectVersion(second, 'first');

  await typed(first).fill('11');
  await hide(first);
  await expectVersion(first, 'second');
  await expect(typed(first)).toHaveValue('11');

  // It shows what it had from before, which nobody has saved: so it keeps that until it is closed
  await hide(second);
  await second.waitForTimeout(500);
  await expectVersion(second, 'first');

  await second.close();
  await site.stop();
  await first.reload();
  await expect(typed(first)).toHaveValue('11');
  await expectVersion(first, 'second');
});

for (const [name, fail] of [
  ['breaks off', (site: Site) => (site.brokenOff = /^assets\/index-second/)],
  ['brings an old page, because a server on the way still has it', (site: Site) => (site.outdated = /^index\.html$/)],
] as const) {
  test(`if the download of a new version ${name}, the old one goes on (PLT-6)`, async ({ context, site }) => {
    const page = await visit(context, site);
    /** What becomes of the worker of the new version. */
    const update = () =>
      page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready;
        return new Promise<string>((resolve) => {
          registration.addEventListener('updatefound', () => {
            const worker = registration.installing!;
            worker.addEventListener('statechange', () => {
              if (worker.state === 'redundant' || worker.state === 'activated') {
                resolve(worker.state);
              }
            });
          });
          registration.update().catch(() => {}); // rejects if the download fails, but not in every browser
        });
      });

    fail(site);
    site.deploy(changedVersion(builtVersion(), 'second'));
    expect(await update()).toBe('redundant');
    await page.reload();
    await expect(typed(page)).toBeVisible();
    await expectVersion(page, 'first');

    site.brokenOff = undefined;
    site.outdated = undefined;
    await expect(async () => {
      await page.reload(); // each visit tries again
      await expectVersion(page, 'second');
    }).toPass();
    await expect(typed(page)).toBeVisible();
  });
}

/** Playwright can't hold back what comes from the worker, so the page in its cache doesn't ask for the script itself. */
const holdScript = (page: Page) =>
  page.evaluate(async () => {
    const cache = await caches.open((await caches.keys())[0]!);
    const key = (await cache.keys()).find(({ url }) => url.includes('/index.html'))!;
    const html = await (await cache.match(key))!.text();
    const held = html.replace('type="module"', 'type="held"');
    await cache.put(key, new Response(held, { headers: { 'Content-Type': 'text/html' } }));
  });

const releaseScript = (page: Page) =>
  page.evaluate(() => {
    const script = document.createElement('script');
    script.type = 'module';
    script.src = document.querySelector<HTMLScriptElement>('script[type=held]')!.src;
    document.head.append(script);
  });

test('a page that loads while a new version takes over comes back with that one, each time (PLT-6)', async ({
  context,
  site,
}) => {
  site.maxAge = 0; // users have the old version for longer than the browser keeps its files
  const open = await visit(context, site);
  await typed(open).fill('7');
  await isSaved(open, '7');
  const page = await context.newPage();

  for (const version of ['second', 'third'] as const) {
    await open.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
    await holdScript(open);
    await page.goto(site.url);

    const replaced = [workerReplaced(open), workerReplaced(page)];
    site.deploy(changedVersion(builtVersion(), version));
    await open.evaluate(async () => void (await navigator.serviceWorker.ready).update());
    await Promise.all(replaced);
    await releaseScript(page);

    await expectVersion(page, version);
    await expect(typed(page)).toHaveValue('7');
  }
});

/** How often the page loads within a second after it was opened. */
async function countLoads(page: Page, site: Site): Promise<number> {
  let loads = 0;
  page.on('console', (message) => (loads += Number(message.text() === 'loading')));
  await page.addInitScript(() => console.log('loading')); // `framenavigated` also tells when the app changes the address
  await page.goto(site.url).catch(() => {}); // rejects if a reload comes first
  await page.waitForTimeout(1000);
  return loads;
}

for (const [name, missing, loads, refuseStorage] of [
  ['script is really missing reloads only once', /^assets\/index-.*\.js$/, 2, false],
  ['stylesheet is really missing reloads only once', /^assets\/index-.*\.css$/, 2, false],
  ['script is really missing does not reload where storage is refused', /^assets\/index-.*\.js$/, 1, true],
] as const) {
  test(`a page whose ${name} (PLT-6)`, async ({ context, site }) => {
    site.maxAge = 0;
    const visited = await visit(context, site);
    await visited.evaluate(
      async (missing) => {
        const cache = await caches.open((await caches.keys())[0]!);
        const files = (await cache.keys()).filter(({ url }) => missing.test(url.slice(url.indexOf('assets/'))));
        await Promise.all(files.map((file) => cache.delete(file)));
      },
      new RegExp(missing.source.replace('$', '')),
    );
    await visited.close();
    site.deploy(new Map([...builtVersion()].filter(([path]) => !missing.test(path))));

    const page = await context.newPage();
    if (refuseStorage) {
      await page.addInitScript(() =>
        Object.defineProperty(window, 'sessionStorage', {
          get: () => {
            throw new DOMException('Refused', 'SecurityError');
          },
        }),
      );
    }
    expect(await countLoads(page, site)).toBe(loads);

    site.deploy(builtVersion());
    await page.reload();
    await expect(typed(page)).toBeVisible();
  });
}

for (const [name, waitsFor] of [
  ['before the app has started', 'head'],
  ['once the app has started', 'xc-app'],
] as const) {
  test(`what a browser extension adds ${name} never reloads the page (PLT-6)`, async ({ context, site }) => {
    await (await visit(context, site)).close();
    const page = await context.newPage();
    // Runs at every load, as an extension does
    await page.addInitScript((waitsFor) => {
      const add = () => {
        if (document.querySelector(waitsFor) === null) {
          return;
        }
        observer.disconnect();
        // Once the app runs, not even a file of our own may reload the page
        const paths = waitsFor === 'xc-app' ? ['/broken.png', 'assets/missing.png'] : ['/broken.png'];
        for (const path of paths) {
          const image = new Image();
          image.onerror = () => (document.documentElement.dataset.broken = path);
          image.src = path;
          document.querySelector('head')!.append(image);
        }
      };
      const observer = new MutationObserver(add);
      observer.observe(document, { childList: true, subtree: true });
    }, waitsFor);

    expect(await countLoads(page, site)).toBe(1);
    await expect(page.locator('html')).toHaveAttribute('data-broken');
    await expect(typed(page)).toBeVisible();
  });
}

test('there is a way out of a worker that went wrong (PLT-6)', async ({ context, site }) => {
  const page = await visit(context, site);
  await typed(page).fill('7');
  await page.evaluate(() => caches.open('another-site'));
  const replaced = workerReplaced(page);

  const files = changedVersion(builtVersion(), 'second');
  site.deploy(new Map(files).set('sw.js', PASS_THROUGH));
  await page.evaluate(async () => void (await navigator.serviceWorker.ready).update());
  await replaced;
  await hide(page);

  await expectVersion(page, 'second');
  await expect(typed(page)).toHaveValue('7');
  expect(await page.evaluate(() => caches.keys())).toEqual(['another-site']);
});

test('`vite preview` serves no worker that could keep an old build', async ({ page, request }) => {
  await page.goto('./');

  expect(await (await request.get('./sw.js')).body()).toEqual(PASS_THROUGH);
});
