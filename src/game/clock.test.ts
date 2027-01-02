import { describe, expect, it } from 'vitest';
import { flagged, newClock, playerMoved, resumePlayerClock, runFor, timeLeft } from './clock';

const initial = () => newClock({ minutes: 15, increment: 10 });
describe('player-only clock', () => {
  for (const me of ['white', 'black'] as const) {
    const bot = me === 'white' ? 'black' : 'white';
    it(`charges only ${me}, with exactly one increment per timed move`, () => {
      const first = playerMoved(initial(), me, 1000, 10000);
      expect(first[me]).toBe(900000);
      const next = playerMoved(runFor(first, me, 5000), me, 20000, 10000);
      expect(next.running).toBeNull();
      expect(timeLeft(next, me, 2000000)).toBe(895000);
      expect(flagged(next, 2000000)).toBeNull();
      const reply = runFor(next, me, 2000000);
      expect(timeLeft(reply, me, 2001000)).toBe(894000);
      expect(flagged(reply, 2895000)).toBe(me);
    });
    it(`ignores old ${bot} bot timers and preserves the player's time on resume`, () => {
      const old: ReturnType<typeof initial> = { ...initial(), running: bot, [bot]: 1 };
      expect(resumePlayerClock(old, me, 1000000).running).toBeNull();
      const resumed = resumePlayerClock({ ...old, running: me }, me, 1000000);
      expect(timeLeft(resumed, me, 1000000)).toBe(900000);
    });
  }
});
