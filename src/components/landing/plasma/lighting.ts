export const choices = ['Auto', 'Dawn', 'Day', 'Twilight', 'Evening', 'Night', 'Midnight'] as const;
export type Lighting = (typeof choices)[number];
type Preset = Exclude<Lighting, 'Auto'>;

// Home's six-light design moves the former green Night to Evening and
// the former blue Midnight to Night. Midnight keeps the blue scene's
// geometry, with neutral surfaces and a neutral sky behind softly colored petals and Gyro.
// Panel, selected control, secondary text, primary text, inset, primary action.
const roles = ['--panel', '--accept', '--sub', '--ink', '--field', '--active'] as const;
const tones = {
  Midnight: [0x161616, 0x494949, 0xcacaca, 0xf7f7f7, 0x101010, 0xababab],
  Night: [0x112236, 0x324e69, 0xc3d4e6, 0xedf5ff, 0x081323, 0xa0b4c8],
  Evening: [0x18352f, 0x426858, 0xd1e8dc, 0xf5fff9, 0x0a231f, 0xafc9bc],
  Dawn: [0x513e49, 0x795364, 0xe9d9df, 0xfff8f5, 0x302630, 0xceb9c1],
  Day: [0x405942, 0x42664c, 0xdcebd6, 0xf6fff5, 0x21392e, 0xb7cbb5],
  Twilight: [0x514439, 0x755637, 0xece0ca, 0xfffbf4, 0x302923, 0xcfbfa7],
};
const hours = { Midnight: 0, Night: 22, Evening: 20.5, Dawn: 5.75, Day: 12.5, Twilight: 19.25 };
const path: [number, Preset, number][] = [
  [0, 'Midnight', 0],
  [3, 'Night', 0],
  [4.5, 'Evening', 0],
  [hours.Dawn, 'Dawn', 0.42],
  [8.5, 'Day', 0.93],
  [hours.Day, 'Day', 1],
  [16.5, 'Day', 0.93],
  [hours.Twilight, 'Twilight', 0.42],
  [hours.Evening, 'Evening', 0],
  [hours.Night, 'Night', 0],
  [24, 'Midnight', 0],
];

function mix(a: number, b: number, t: number) {
  const channel = (shift: number) => {
    const from = (a >> shift) & 255,
      to = (b >> shift) & 255;
    return Math.round(from + (to - from) * t)
      .toString(16)
      .padStart(2, '0');
  };
  return '#' + channel(16) + channel(8) + channel(0);
}

// A preset samples one instant. Only Auto follows the local civil clock.
export function lighting(choice: Lighting, now: Date) {
  const h =
    choice === 'Auto'
      ? now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600
      : hours[choice];
  let i = 1;
  // Civil hours are in [0, 24), bracketed by the two Midnight entries.
  while (h > path[i]![0]) i++;
  const [start, first, low] = path[i - 1]!,
    [end, last, high] = path[i]!;
  const u = (h - start) / (end - start);
  const t = u * u * (3 - 2 * u);
  const bearing = Math.sin(((h - hours.Day) * Math.PI) / 12);
  const x = Math.max(0, Math.min(1, 0.5 - bearing));
  const weight = (preset: Preset) => (first === preset ? 1 - t : 0) + (last === preset ? t : 0);
  const level = low + (high - low) * t;
  const smooth = (lo: number, hi: number) => {
    const v = Math.max(0, Math.min(1, (level - lo) / (hi - lo)));
    return v * v * (3 - 2 * v);
  };
  return {
    level,
    sun: smooth(0.17, 0.99),
    gold: smooth(0.015, 0.43) * (1 - smooth(0.44, 0.92)),
    bearing,
    morning: x * x * x * (10 + x * (-15 + 6 * x)),
    blue: weight('Night') + weight('Midnight'),
    midnight: weight('Midnight'),
    dawn: weight('Dawn'),
    twilight: weight('Twilight'),
    day: weight('Day'),
    surfaces: Object.fromEntries(
      roles.map((role, k) => [role, mix(tones[first][k]!, tones[last][k]!, t)]),
    ),
  };
}
export type Light = ReturnType<typeof lighting>;

// A manual change blends the two views directly. The low sun is an
// independent channel so Day to Night never flashes orange halfway through.
export function transition(from: Light, to: Light, elapsedMs: number): Light {
  const duration = 720;
  if (elapsedMs >= duration) return to;
  const u = Math.max(0, elapsedMs) / duration;
  const t = u * (2 - u);
  const lerp = (a: number, b: number) => a + (b - a) * t;
  return {
    level: lerp(from.level, to.level),
    bearing: lerp(from.bearing, to.bearing),
    morning: lerp(from.morning, to.morning),
    sun: lerp(from.sun, to.sun),
    gold: lerp(from.gold, to.gold),
    blue: lerp(from.blue, to.blue),
    midnight: lerp(from.midnight, to.midnight),
    dawn: lerp(from.dawn, to.dawn),
    twilight: lerp(from.twilight, to.twilight),
    day: lerp(from.day, to.day),
    surfaces: Object.fromEntries(
      roles.map((role) => [
        role,
        mix(
          parseInt(from.surfaces[role]!.slice(1), 16),
          parseInt(to.surfaces[role]!.slice(1), 16),
          t,
        ),
      ]),
    ),
  };
}
