import { describe, expect, it } from 'vitest';
import { lighting, transition } from './lighting';

const at = (minute: number) => new Date(2026, 11, 13, 0, minute);

describe('Garden lighting', () => {
  it('uses neutral surfaces at midnight, including local midnight', () => {
    for (const mode of ['Auto', 'Midnight'] as const) {
      const { surfaces } = lighting(mode, at(0));
      for (const hex of Object.values(surfaces)) {
        expect(new Set(hex.slice(1).match(/../g)).size).toBe(1);
      }
    }
  });

  it('keeps the primary action legible across the local day', () => {
    const luminance = (hex: string) =>
      [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
        const c = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
        return sum + weight * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      }, 0);
    for (let minute = 0; minute < 1440; minute += 15) {
      const { surfaces } = lighting('Auto', at(minute));
      expect(
        (luminance(surfaces['--active']!) + 0.05) / (luminance(surfaces['--field']!) + 0.05),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('uses the same lights for manual presets and the local solar path', () => {
    for (const [choice, minute] of [
      ['Dawn', 345],
      ['Day', 750],
      ['Twilight', 1155],
      ['Evening', 1230],
      ['Night', 1320],
      ['Midnight', 0],
    ] as const) {
      expect(lighting(choice, at(25))).toEqual(lighting('Auto', at(minute)));
    }
    expect(lighting('Midnight', at(0)).midnight).toBe(1);
    expect(lighting('Night', at(0)).midnight).toBe(0);
    expect(lighting('Night', at(0)).blue).toBe(1);
    expect(lighting('Evening', at(0)).blue).toBe(0);
    expect(lighting('Auto', at(180)).surfaces).toEqual(lighting('Night', at(0)).surfaces);
    expect(lighting('Auto', at(270)).surfaces).toEqual(lighting('Evening', at(0)).surfaces);
    expect(lighting('Dawn', at(0)).morning).toBe(1);
    expect(lighting('Twilight', at(0)).morning).toBe(0);
  });
  it('keeps the forest and panels continuous across the full day and midnight', () => {
    let prev = lighting('Auto', at(0));
    let maxStep = 0;
    for (let minute = 1; minute <= 1440; minute++) {
      const next = lighting('Auto', at(minute));
      for (const key of [
        'level',
        'morning',
        'bearing',
        'midnight',
        'blue',
        'dawn',
        'day',
        'twilight',
      ] as const) {
        maxStep = Math.max(maxStep, Math.abs(prev[key] - next[key]));
      }
      for (const [key, hex] of Object.entries(next.surfaces)) {
        for (const offset of [1, 3, 5]) {
          const channel = (s: string) => parseInt(s.slice(offset, offset + 2), 16) / 255;
          maxStep = Math.max(maxStep, Math.abs(channel(hex) - channel(prev.surfaces[key]!)));
        }
      }
      prev = next;
    }
    expect(maxStep).toBeLessThan(0.02);
  });
});

describe('manual lighting changes', () => {
  const day = lighting('Day', at(0));
  const night = lighting('Night', at(0));
  const dawn = lighting('Dawn', at(0));
  it('starts on the first frame and blends directly without a sunset', () => {
    const first = transition(day, night, 16);
    expect(first.sun).toBeLessThan(day.sun);
    expect(first.surfaces).not.toEqual(day.surfaces);
    expect(first.surfaces).not.toEqual(night.surfaces);
    let prev = 1;
    for (let i = 16; i < 720; i += 16) {
      const light = transition(day, night, i);
      expect(light.gold).toBe(0);
      expect(light.dawn + light.twilight).toBe(0);
      expect(light.sun).toBeLessThan(prev);
      prev = light.sun;
    }
    expect(transition(day, night, 720)).toBe(night);
  });
  it('can redirect from an intermediate light, including its surface colors', () => {
    const interrupted = transition(day, night, 320);
    expect(transition(interrupted, dawn, 0)).toEqual(interrupted);
    expect(transition(interrupted, dawn, 1000)).toEqual(dawn);
  });
});
