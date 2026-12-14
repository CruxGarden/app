export const choices = ['Auto', 'Dawn', 'Day', 'Twilight', 'Night', 'Midnight'] as const;
export type Lighting = (typeof choices)[number];
type Preset = Exclude<Lighting, 'Auto'>;

// Plasma Home, Palette.solar and atmosphere.tones (native 919c8d9).
// Panel, selected control, secondary text, primary text, inset.
const roles = ['--panel', '--accept', '--sub', '--ink', '--field'] as const;
const tones = {
  Midnight: [0x112236, 0x324e69, 0xc3d4e6, 0xedf5ff, 0x081323],
  Night: [0x18352f, 0x426858, 0xd1e8dc, 0xf5fff9, 0x0a231f],
  Dawn: [0x513e49, 0x795364, 0xe9d9df, 0xfff8f5, 0x302630],
  Day: [0x405942, 0x42664c, 0xdcebd6, 0xf6fff5, 0x21392e],
  Twilight: [0x514439, 0x755637, 0xece0ca, 0xfffbf4, 0x302923],
};
const hours = { Midnight: 0, Night: 22, Dawn: 5.75, Day: 12.5, Twilight: 19.25 };
const path: [number, Preset, number][] = [
  [0, 'Midnight', 0],
  [3, 'Night', 0],
  [hours.Dawn, 'Dawn', 0.42],
  [8.5, 'Day', 0.93],
  [hours.Day, 'Day', 1],
  [16.5, 'Day', 0.93],
  [hours.Twilight, 'Twilight', 0.42],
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
  return {
    level: low + (high - low) * t,
    bearing,
    morning: x * x * x * (10 + x * (-15 + 6 * x)),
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
