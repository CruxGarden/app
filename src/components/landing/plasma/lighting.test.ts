import { describe, expect, it } from 'vitest';
import { lighting, smooth, transition } from './lighting';

describe('Garden lighting', () => {
  it('follows local civil time and reverses the same five-hour path at twilight', () => {
    const auto = (minute: number) => lighting('Auto', new Date(2026, 11, 13, 0, minute));
    expect(auto(3 * 60).level).toBe(0);
    expect(auto(8 * 60).level).toBe(1);
    expect(auto(17 * 60).level).toBe(1);
    expect(auto(22 * 60).level).toBe(0);
    for (let i = 0; i <= 300; i++) {
      const early = auto(180 + i),
        late = auto(1320 - i);
      expect(smooth(early.level)).toBeCloseTo(smooth(late.level), 10);
      expect(early.rose).toBe(1);
      expect(late.rose).toBe(0);
    }
  });
  it('allows a change of hue at the same brightness and a smooth reversal', () => {
    const d = new Date(2026, 11, 13, 0);
    const rose = lighting('Dawn', d),
      amber = lighting('Twilight', d);
    const mid = transition(rose, amber, 1.3);
    expect(mid).toEqual({ level: 0.45, rose: 0.5 });
    expect(transition(mid, rose, 0)).toEqual(mid);
    expect(transition(mid, rose, 3)).toEqual(rose);
    expect(transition(lighting('Night', d), lighting('Day', d), 2.6).level).toBe(0.5);
  });
});
