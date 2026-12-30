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

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';

const BUILD = join(import.meta.dirname, '../../dist/web');
const BASE = '/xenharmonic-calculator/';
const TYPES: Readonly<Record<string, string>> = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};

/** The files of the site, by their path. */
export type Version = ReadonlyMap<string, Buffer>;

/** The site that `npm run build` has made. */
export function builtVersion(): Version {
  const files = readdirSync(BUILD, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
  return new Map(
    files.map(({ parentPath, name }) => {
      const path = join(parentPath, name);
      return [path.slice(BUILD.length + 1), readFileSync(path)];
    }),
  );
}

/**
 * The same site after a change of the code, as a build would make it: the script has another name, and the page and the
 * worker know it. The script writes `name` into `data-version` of the page.
 */
export function changedVersion(version: Version, name: string): Version {
  const files = new Map(version);
  const page = files.get('index.html')!;
  const oldPath = /assets\/index-[^"]+\.js/.exec(page.toString())![0];
  const newPath = `assets/index-${name}.js`;
  const oldScript = files.get(oldPath)!;
  const newScript = Buffer.from(`document.documentElement.dataset.version = '${name}';\n${oldScript.toString()}`);
  const newPage = Buffer.from(page.toString().replaceAll(oldPath, newPath));
  files.delete(oldPath);
  files.set(newPath, newScript);
  files.set('index.html', newPage);
  let worker = files.get('sw.js')!.toString();
  for (const [before, after] of [
    [oldPath, newPath],
    [integrityOf(oldScript), integrityOf(newScript)],
    [integrityOf(page), integrityOf(newPage)],
    [revisionOf(page), revisionOf(newPage)],
  ] as const) {
    if (!worker.includes(before)) {
      throw new Error(`Not in sw.js: ${before}`);
    }
    worker = worker.replaceAll(before, after);
  }
  return files.set('sw.js', Buffer.from(worker));
}

const integrityOf = (file: Buffer) => `sha256-${createHash('sha256').update(file).digest('base64')}`;
const revisionOf = (file: Buffer) => createHash('md5').update(file).digest('hex');

/** Serves the site as GitHub Pages does, also in the middle of a deployment that goes wrong. */
export class Site {
  readonly #server: Server;
  readonly origin: string;
  #files: Version;
  #filesBefore: Version;
  /** Files whose download breaks off in the middle. */
  brokenOff: RegExp | undefined;
  /** Files that are still served as they were before the last deployment. */
  outdated: RegExp | undefined;
  /** For how many seconds the browser may keep a file. */
  maxAge = 600;

  private constructor(files: Version, server: Server) {
    this.#files = this.#filesBefore = files;
    this.#server = server;
    this.origin = `http://localhost:${(server.address() as AddressInfo).port}`;
    server.on('request', (request, response) => this.#answer(request.url!, response));
  }

  /** Without a port, on one that is free. */
  static async start(files: Version, port = 0): Promise<Site> {
    const server = createServer();
    await new Promise<void>((resolve) => server.listen(port, 'localhost', resolve));
    return new Site(files, server);
  }

  get url(): string {
    return this.origin + BASE;
  }

  deploy(files: Version): void {
    this.#filesBefore = this.#files;
    this.#files = files;
  }

  /** From now on, whoever opens the site is offline. */
  async stop(): Promise<void> {
    const stopped = new Promise((resolve) => this.#server.close(resolve)); // also if it has stopped already
    this.#server.closeAllConnections();
    await stopped;
  }

  #answer(url: string, response: ServerResponse): void {
    const { pathname } = new URL(url, this.origin);
    const path = pathname.startsWith(BASE) ? pathname.slice(BASE.length) || 'index.html' : undefined;
    const files = this.outdated?.test(path ?? '') ? this.#filesBefore : this.#files;
    const file = path === undefined ? undefined : files.get(path);
    if (path === undefined || file === undefined) {
      // Any other address is a page of another site of the same owner
      response.writeHead(path === undefined ? 200 : 404, { 'Content-Type': 'text/html' });
      response.end('<!doctype html><title>Another page</title>');
      return;
    }
    response.writeHead(200, {
      'Content-Type': TYPES[extname(path)]!,
      'Content-Length': file.length,
      'Cache-Control': this.maxAge > 0 ? `max-age=${this.maxAge}` : 'no-store',
    });
    if (this.brokenOff?.test(path)) {
      response.write(file.subarray(0, file.length / 2), () => response.destroy());
    } else {
      response.end(file);
    }
  }
}

// By hand: `node tests/support/site.ts <port> [<name of a changed version>]`
if (import.meta.main) {
  const [port, name] = process.argv.slice(2);
  const built = builtVersion();
  const { url } = await Site.start(name === undefined ? built : changedVersion(built, name), Number(port ?? 0));
  console.log(url);
}
