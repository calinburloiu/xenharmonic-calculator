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

/* global self, caches */

// A service worker that does nothing, so every request goes to the network. It takes the place of the real `sw.js`:
// in `vite preview` always, and on the live site if that worker ever goes wrong. See docs/architecture/tooling.md#pwa.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(takeOver()));

async function takeOver() {
  const names = await caches.keys(); // of all sites of calinburloiu.github.io, so delete only our own
  await Promise.all(
    names.filter((name) => name.startsWith('xenharmonic-calculator-')).map((name) => caches.delete(name)),
  );
  await self.clients.claim(); // tells the open pages, which reload once they are hidden
}
