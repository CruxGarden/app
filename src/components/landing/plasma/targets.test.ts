import { describe, expect, it } from 'vitest';
import { detect, release } from './targets';
describe('public Plasma previews', () => {
  it('maps ARM to each channel and never mixes desktop and OS images', () => {
    expect(release('os', 'arm64').disk).toMatch(/-arm64\.raw\.zst$/);
    expect(release('os', 'x86_64').file).toMatch(/-x86_64\.iso$/);
    expect(release('home', 'arm64').file).toMatch(/home-preview-0\.1\.35-aarch64\.rpm$/);
    expect(release('installer', 'x86_64').file).toMatch(/installer-preview-0\.1\.23-x86_64\.rpm$/);
    expect(release('installer', 'arm64').disk).toBeUndefined();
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
