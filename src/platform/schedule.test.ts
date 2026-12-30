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

import { describe, expect, it } from 'vitest';
import { schedule } from './schedule.ts';

describe('schedule (SND-2)', () => {
  it('starts all notes together, and shares the loudness between them', () => {
    expect(schedule({ frequencies: [200, 250, 300, 400], mode: 'together' })).toEqual([
      { frequency: 200, start: 0, duration: 3, gain: 0.2 },
      { frequency: 250, start: 0, duration: 3, gain: 0.2 },
      { frequency: 300, start: 0, duration: 3, gain: 0.2 },
      { frequency: 400, start: 0, duration: 3, gain: 0.2 },
    ]);
  });

  it('plays a note alone more softly than its share, because its peak is higher than that of several notes', () => {
    expect(schedule({ frequencies: [200], mode: 'together' })).toEqual([
      { frequency: 200, start: 0, duration: 3, gain: 0.68 },
    ]);
  });

  it('starts one note after the other', () => {
    const events = schedule({ frequencies: [200, 250, 300], mode: 'oneAtATime' });

    expect(events.map(({ frequency }) => frequency)).toEqual([200, 250, 300]);
    expect(events.map(({ start }) => start)).toEqual([0, expect.closeTo(0.6), expect.closeTo(1.2)]);
    for (const { duration, gain } of events) {
      expect({ duration, gain }).toEqual({ duration: 0.55, gain: 0.4 });
    }
  });
});
