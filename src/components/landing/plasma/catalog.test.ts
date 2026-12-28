// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { fallback, testIndex, signedPreview, fedoraRelease } from './catalog';
import { teamApp, teamHelper, release, testInstaller } from './targets';
const channel = {
  data: 'eyJjaGFubmVsIjogImNydXgtb3MtcHJldmlldy12MSIsICJjb21taXQiOiAiOGM3NzU4NjQyNTg3NWM2MTQ3YWYzYTczZGY0Y2NlZTMzMzIzNTk4YiIsICJpbWFnZXMiOiB7ImFybTY0IjogeyJkaWdlc3QiOiAic2hhMjU2OjhiZWZlYzk2OTRmYWRiYmY1NjJhMWI2YjE2MmY4N2EwNWNkNDNkMGUxNTEwNmYwYTFlYWU3MjQyNjZkYmNiZmMiLCAibWVkaWFUeXBlIjogImFwcGxpY2F0aW9uL3ZuZC5vY2kuaW1hZ2UubWFuaWZlc3QudjEranNvbiIsICJzaXplIjogMTIyOTd9LCAieDg2XzY0IjogeyJkaWdlc3QiOiAic2hhMjU2OmUxY2Y0OTU5MGFmZTkzMmI0NDY2OGE3MjNhNDg2ZTBhYmI4ZWNkYjRmZTBkYmEyNTA5ZGVjNTMxNzlmM2FkNjIiLCAibWVkaWFUeXBlIjogImFwcGxpY2F0aW9uL3ZuZC5vY2kuaW1hZ2UubWFuaWZlc3QudjEranNvbiIsICJzaXplIjogMTIzMDN9fSwgImlzc3VlZCI6IDE3OTg0MTkwNDYsICJzZXF1ZW5jZSI6IDM5NywgInRhZyI6ICJvcy12MC4yLjAtYWxwaGEuMzk3In0=',
  signature:
    'cu9djXgY3idRVi+X/mBbRP004UgxTEudth2I+R9nHto5UrbRadZKVRMafJmS+hfQnBZpAsWdJ6qENtyuvJr+Y06V0zpC2+Qaq45/3blfPKOtUdAkLBEX9H5psgllUUTWMy0v0kx0oz6XE6Wfq2rHpXIe1WNCJsXitQthHOgFaEhK6D6SWpcHQBQIba9FBUv13p/FHfQFAaSsBV/nUD0h/Pj43AEFuwLM3VsvqXNi9s4EE44NJjTImECALZAIbOmwMBhmNPvkSiIg+iXEk3FrGmNICaRRrcu6BZh03aJBvVrLm5rsfKVhD6j/PkPUXjA78JHExx/ZyibuMlE0YYlwfAYRROma+esahTiytgeVm4zf0uxC0L2QUbanvrvWeQQyp0hPi82dQyugmGJ37iskUuVdisPXwccrDnpBzSLCmy6bir2kdM7VtzPrCJ+SpfnM+OnLgGyVWcWVwYREBUHrHY4s3ZsPL+bor5FTPxzGBCQX+dkCPfmUuJkJ38KBmUhG',
};
describe('Download sources', () => {
  it('verifies the signed OS channel and rejects changed data', async () => {
    expect(await signedPreview(channel)).toBe(397);
    const altered = {
      ...channel,
      data: btoa(atob(channel.data).replace('alpha.397', 'alpha.398')),
    };
    await expect(signedPreview(altered)).rejects.toThrow();
    const current = release('os', 'arm64', { ...fallback, preview: 498 });
    expect(current.file).toContain('/os-v0.2.0-alpha.498/Crux-Garden-OS-0.2.0-alpha.498-arm64.iso');
    expect(current.disk).toBe(current.file.replace('.iso', '.raw.zst'));
    expect(current.guide).toContain('/os-v0.2.0-alpha.498/');
  });
  it('keeps superseded and missing test ISOs off the download page', () => {
    const previous = testIndex({
      schema: 1,
      home: 395,
      x86_64: { run: 52165624700, bytes: 5448466432 },
    });
    expect(testInstaller('x86_64', previous)).toBeUndefined();
    expect(testInstaller('arm64', previous)).toBeUndefined();
    expect(testInstaller('arm64')).toBeUndefined();
  });
  it('updates only approved testing slots with numeric IDs', () => {
    const next = testIndex({
      schema: 1,
      home: 445,
      installer: 60,
      arm64: { run: 53000000000, bytes: 2703142912 },
      x86_64: { run: 'https://invalid', bytes: 50 },
      preview: 999,
    });
    expect(teamApp('macIntel', next)).toContain('/testing/home/0.1.445/Crux-Garden-Home-0.1.445-');
    expect(teamHelper('arm64', next)).toContain(
      '/testing/installer/0.1.60/crux-garden-installer-preview-0.1.60-aarch64.rpm',
    );
    expect(testInstaller('arm64', next)?.size).toBe('2.7 GB');
    expect(testInstaller('arm64', next)?.guide).toContain('/53000000000/');
    expect(testInstaller('x86_64', next)).toEqual(testInstaller('x86_64'));
    expect(testIndex({ ...next, schema: 0 })).toEqual(fallback.tests);
    expect(testIndex({ schema: 1, home: 2, installer: 1.3, arm64: { run: 2, bytes: 0 } })).toEqual(
      fallback.tests,
    );
  });
  it('ignores draft and incomplete Fedora releases and builds the links itself', () => {
    const assets = ['home', 'installer'].flatMap((p) =>
      ['aarch64', 'x86_64'].map((a) => ({
        state: 'uploaded',
        size: 500,
        name: 'crux-garden-' + p + '-preview-0.1.92-' + a + '.rpm',
      })),
    );
    const valid = { draft: false, tag_name: 'fedora-preview-7', assets };
    const fedora = fedoraRelease([
      { ...valid, tag_name: 'fedora-preview-10', draft: true },
      { ...valid, tag_name: 'fedora-preview-9', assets: assets.slice(1) },
      valid,
    ]);
    expect(fedora.number).toBe(7);
    expect(release('home', 'arm64', { ...fallback, fedora }).file).toContain(
      'fedora-preview-7/crux-garden-home-preview-0.1.92-aarch64.rpm',
    );
  });
});
