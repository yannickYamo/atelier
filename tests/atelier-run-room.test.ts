// tests/atelier-run-room.test.ts — A LONG PIECE GETS THE TIME AND THE CALLS ITS CHECKS NEED.
//
// The run's default deadline (360 s) and call count (18) were sized for a piece of about a thousand words. Two pieces of
// 2,100 and 2,450 words spent both on the draft and the review, and every check after them, the claim reading among
// them, was refused in a millisecond: the pieces were delivered unread. Pinned here: the room a length is given
// (cli/direct.ts `roomFor`), and that a run's limits are widened, never narrowed (core/inference/client.ts).
import { describe, it, expect } from 'vitest';
import { roomFor } from '../cli/direct.js';
import { withInferenceLimits, widenInferenceLimits, inferenceLimits } from '../core/inference/client.js';

describe('the room a run is given', () => {
  it('is the default up to 1,200 words, and grows with the length past it', () => {
    expect(roomFor(null)).toEqual({ ms: 360_000, calls: 18 });
    expect(roomFor(800)).toEqual({ ms: 360_000, calls: 18 });
    expect(roomFor(1200)).toEqual({ ms: 360_000, calls: 18 });
    // the two pieces that ran out: each now has room past what it had spent (360 s, 18 calls) before its checks
    expect(roomFor(2100)).toEqual({ ms: 540_000, calls: 24 });
    expect(roomFor(2450)).toEqual({ ms: 610_000, calls: 27 });
  });
  it('widens a run\'s deadline and calls, never narrows them, and does nothing outside a run', () => {
    expect(() => { widenInferenceLimits({ ms: 1, calls: 1 }); }).not.toThrow();
    withInferenceLimits({ spentUsd: 0, capUsd: 3, maxCalls: 18 }, 360_000, () => {
      widenInferenceLimits({ ms: 610_000, calls: 27 });
      const wide = inferenceLimits()!;
      expect(wide.maxCalls).toBe(27);
      expect(wide.remainingMs).toBeGreaterThan(600_000);
      widenInferenceLimits({ ms: 1_000, calls: 5 });
      expect(inferenceLimits()!.maxCalls).toBe(27);
      expect(inferenceLimits()!.remainingMs).toBeGreaterThan(600_000);
    });
  });
});
