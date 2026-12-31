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

/* global Cache */

// Part of the service worker. When a download breaks off, Firefox rejects `put` with something that isn't an `Error`.
// Workbox 7.4 then takes the file for saved, and the new version replaces the old one although it isn't complete.

const put = Cache.prototype.put;
Cache.prototype.put = async function (...args) {
  try {
    await put.apply(this, args);
  } catch (error) {
    throw error instanceof Error ? error : new Error(String(error));
  }
};
