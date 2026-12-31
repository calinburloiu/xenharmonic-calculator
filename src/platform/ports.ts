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

export type ClipboardRead =
  { readonly ok: true; readonly text: string } | { readonly ok: false; readonly reason: 'empty' | 'refused' };

/** Call both methods inside a tap, before anything is awaited, or the browser refuses. */
export interface ClipboardPort {
  /** Returns whether the browser has allowed it. */
  writeText(text: string): Promise<boolean>;
  /** A blank text is `empty`. */
  readText(): Promise<ClipboardRead>;
}

/** Where the state is kept between launches. Neither method fails: if storage is refused, nothing is kept. */
export interface StatePort {
  /** `null` if nothing was saved, or if it can't be read. */
  load(): Promise<string | null>;
  save(json: string): Promise<void>;
}

export interface PlayRequest {
  /** In Hz, ascending. */
  readonly frequencies: readonly number[];
  readonly mode: 'together' | 'oneAtATime';
}

/** Plays one thing at a time. Its owner is the component that plays it. */
export interface PlayerPort {
  /** The owner of what sounds now. */
  readonly current: object | undefined;
  /** Stops what sounds. Call it inside a tap, or the browser may refuse to play. */
  play(owner: object, request: PlayRequest): void;
  /** Does nothing if another owner is playing. */
  stop(owner: object): void;
  /** The listener is called when `current` changes. Returns the function that unsubscribes. */
  subscribe(listener: () => void): () => void;
}
