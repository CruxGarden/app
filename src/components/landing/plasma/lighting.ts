export const choices = ['Auto', 'Dawn', 'Day', 'Twilight', 'Night'] as const;
export type Lighting = (typeof choices)[number];
export type Light = { level: number; rose: number };

// Local civil time matches Home.qml. No date, timezone or location is sent.
export function lighting(choice: Lighting, now: Date): Light {
  switch (choice) {
    case 'Night':
      return { level: 0, rose: 0 };
    case 'Dawn':
      return { level: 0.45, rose: 1 };
    case 'Day':
      return { level: 1, rose: 1 };
    case 'Twilight':
      return { level: 0.45, rose: 0 };
    case 'Auto': {
      const h =
        now.getHours() +
        (now.getMinutes() + (now.getSeconds() + now.getMilliseconds() / 1000) / 60) / 60;
      return { level: Math.max(0, Math.min(1, (h - 3) / 5, (22 - h) / 5)), rose: Number(h < 12) };
    }
  }
}

export function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * t * (10 + t * (-15 + 6 * t));
}

export function transition(start: Light, target: Light, elapsed: number): Light {
  const f = smooth(elapsed / Math.max(2.6, 5.2 * Math.abs(start.level - target.level)));
  if (f >= 1) return target;
  // At either endpoint the canopy carries no dawn or twilight tint.
  const rose = start.level === 0 || start.level === 1 ? target.rose : start.rose;
  return {
    level: start.level + (target.level - start.level) * f,
    rose: rose + (target.rose - rose) * f,
  };
}
