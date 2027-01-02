import type { Lighting } from './lighting';

const rays = 'M12 2v2m7.07.93-1.42 1.42M22 12h-2M4 12H2m2.93-7.07 1.42 1.42';
const horizon = 'M2 17h20M5 20h14M6 14a6 6 0 0 1 12 0M2 13h1m18 0h1M4 7l1 1m14 0 1-1';
const marks: Record<Lighting, string> = {
  Auto: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 6.5V12l3.5 2',
  Dawn: horizon + 'M12 2v4m-2-2 2-2 2 2',
  Day:
    rays +
    'M12 22v-2m7.07-.93-1.42-1.42M4.93 19.07l1.42-1.42M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0Z',
  Twilight: horizon + 'M12 2v4m-2-2 2 2 2-2',
  Evening: 'M2 17h20M5 20h14M7 13a5 5 0 0 1 10 0ZM18 3v4m-2-2h4',
  Night: 'M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z',
  Midnight: 'M12 2C13 9 15 11 22 12 15 13 13 15 12 22 11 15 9 13 2 12 9 11 11 9 12 2Z',
};

export default function LightMark({ choice }: { choice: Lighting }) {
  return (
    <svg className="light-mark" aria-hidden="true" viewBox="0 0 24 24">
      <path d={marks[choice]} />
    </svg>
  );
}
