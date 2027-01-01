import { describe, expect, it } from 'vitest';
import { fallback } from './catalog';
import { detect, release, suggest, teamHelper, testInstaller } from './targets';
describe('public Plasma previews', () => {
  it.each([
    ['x86_64', '53000000001', 5280825344],
    ['arm64', '53000000002', 2645741568],
  ] as const)(
    'keeps the %s test ISO and guide together and separate from releases',
    (arch, run, bytes) => {
      const test = testInstaller(arch, { ...fallback.tests, [arch]: { run: Number(run), bytes } });
      expect(test?.size).toBe((bytes / 1e9).toFixed(1) + ' GB');
      const base = 'https://iso.crux.garden/testing/os/' + run + '/' + arch + '/';
      expect(test?.file).toBe(base + 'Crux-Garden-OS-' + arch + '.iso');
      expect(test?.guide).toBe(base + 'TESTING.txt');
      expect(release('os', arch).file).not.toContain('/testing/');
    },
  );
  it('maps ARM to each channel and never mixes desktop and OS images', () => {
    expect(release('os', 'arm64').disk).toMatch(/-arm64\.raw\.zst$/);
    expect(release('os', 'x86_64').file).toMatch(/-x86_64\.iso$/);
    expect(release('home', 'arm64').file).toMatch(/home-preview-0\.1\.463-aarch64\.rpm$/);
    expect(release('installer', 'x86_64').file).toMatch(/installer-preview-0\.1\.67-x86_64\.rpm$/);
    expect(release('installer', 'arm64').disk).toBeUndefined();
  });
  it('distinguishes the OS destination from the platform running the apps', () => {
    expect(suggest('Macintosh', 'arm64')).toEqual({ machine: 'apple', host: 'mac' });
    expect(suggest('Macintosh', 'x86_64')).toEqual({ machine: 'intel', host: 'mac' });
    expect(suggest('Windows NT', 'arm64')).toEqual({ machine: 'winarm', host: 'windows' });
    expect(suggest('Windows NT', 'x86_64')).toEqual({ machine: 'windows', host: 'windows' });
    expect(suggest('Linux', 'arm64')).toEqual({ machine: 'arm64', host: 'arm64' });
  });
  it('handles ambiguous, mobile, spoofed and blocked hints', async () => {
    expect(await detect({ userAgent: 'Linux aarch64' })).toBe('arm64');
    expect(await detect({ userAgent: 'Android arm64' })).toBeUndefined();
    expect(await detect({ userAgent: 'Macintosh Intel x86_64' })).toBeUndefined();
    expect(
      await detect({
        userAgent: 'Win64 x64',
        userAgentData: {
          getHighEntropyValues: async () => ({ architecture: 'arm', bitness: '64' }),
        },
      }),
    ).toBe('arm64');
    expect(
      await detect({
        userAgent: 'Linux x86_64',
        userAgentData: {
          getHighEntropyValues: async () => {
            throw Error();
          },
        },
      }),
    ).toBe('x86_64');
  });
});

it.each([
  ['mac', 'Crux-Garden-Installer.dmg'],
  ['windows', 'Crux-Garden-Installer-Setup-x64.exe'],
  ['x86_64', 'crux-garden-installer-preview-0.1.67-x86_64.rpm'],
  ['arm64', 'crux-garden-installer-preview-0.1.67-aarch64.rpm'],
] as const)('uses the unsigned helper for %s', (host, filename) => {
  expect(teamHelper(host)).toBe('https://iso.crux.garden/testing/installer/0.1.67/' + filename);
});
