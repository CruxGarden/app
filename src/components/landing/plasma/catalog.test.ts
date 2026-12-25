// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { fallback, testIndex, signedPreview, fedoraRelease } from './catalog';
import { teamApp, teamHelper, release, testInstaller } from './targets';
const channel = {
  data: 'eyJjaGFubmVsIjogImNydXgtb3MtcHJldmlldy12MSIsICJjb21taXQiOiAiODJhZGEzZmNkM2UwMmNlNWU2MzQ5YTYwYjEyYzhjNDEyYWFhMDE5NCIsICJpbWFnZXMiOiB7ImFybTY0IjogeyJkaWdlc3QiOiAic2hhMjU2OjQ1Y2M3N2M2NjJmYWE0ZTQ2NDkxZTFlZjA1ZDEzMTY0YWQ5ODExNmFmMDhkMDFjYTllZDdkNGY1OWNkYzQwNzEiLCAibWVkaWFUeXBlIjogImFwcGxpY2F0aW9uL3ZuZC5vY2kuaW1hZ2UubWFuaWZlc3QudjEranNvbiIsICJzaXplIjogMTE5OTB9LCAieDg2XzY0IjogeyJkaWdlc3QiOiAic2hhMjU2OjExMzRmYWI5OTY5NmNmOGM0Mjc2M2RhN2E4NWQ3NWI1ZjZiYjljMDJhODZhNzhkYzFmYjllM2YyODQwNTdkZWYiLCAibWVkaWFUeXBlIjogImFwcGxpY2F0aW9uL3ZuZC5vY2kuaW1hZ2UubWFuaWZlc3QudjEranNvbiIsICJzaXplIjogMTE5OTB9fSwgImlzc3VlZCI6IDE3OTc2MzE3MjcsICJzZXF1ZW5jZSI6IDQ4LCAidGFnIjogIm9zLXYwLjIuMC1hbHBoYS40OCJ9',
  signature:
    'ZDnkACL8W+RjioBkd1g6CauPlzCXdhPIZKEl8AYuAbUlVhgq4E7vUW7C5kosZx2YF+v9pGhifsQFxsuBNbQfYVnVgvZMTJEc/k7qbS2UJvW2rHdavr5ajUXgAj52QUhgtbmYioh97XVI4mgBKKN1W9wkBsBDmN1Tz95nQBsO8lX1Nlmi6ISObVQjZtCa0eJHkpckSl5CNbXV4y6sxvdxef54mmBzWjKgjWhM5XjptNqRfkOKSpBuGc2cpvUkIJ4w3nQsYu9GcF5eIQr+dzWT7K0Hjs17gd7Lyp6sBIwxaYw5CrG85/BhOa2pJjw6OZ/xdd2a1rJ9E4C0UPEXZTipDzv1kWHxlqdudJ1ILomrMT7NgkyaatAajXX5GeWGcP/ayD32pttMJ+LnhJllCBXVV9L84Na5RA+CD6ozhTApE41KK3Wh5ZY+Nb7FqAEdeUjmo0oxAr85AtVDMsrMy/WoMFL2r3Yn0lQyUV90wuj+lMF7I1qRyQ/RVK0jjO/B1x1s',
};
describe('Download sources', () => {
  it('verifies the signed OS channel and rejects changed data', async () => {
    expect(await signedPreview(channel)).toBe(48);
    const altered = { ...channel, data: btoa(atob(channel.data).replace('alpha.48', 'alpha.49')) };
    await expect(signedPreview(altered)).rejects.toThrow();
    const current = release('os', 'arm64', { ...fallback, preview: 98 });
    expect(current.file).toContain('/os-v0.2.0-alpha.98/Crux-Garden-OS-0.2.0-alpha.98-arm64.iso');
    expect(current.disk).toBe(current.file.replace('.iso', '.raw.zst'));
    expect(current.guide).toContain('/os-v0.2.0-alpha.98/');
  });
  it('updates only approved testing slots with numeric IDs', () => {
    const next = testIndex({
      schema: 1,
      home: 345,
      installer: 60,
      arm64: { run: 51800000000, bytes: 2703142912 },
      x86_64: { run: 'https://invalid', bytes: 50 },
      preview: 999,
    });
    expect(teamApp('macIntel', next)).toContain('/testing/home/0.1.345/Crux-Garden-Home-0.1.345-');
    expect(teamHelper('arm64', next)).toContain(
      '/testing/installer/0.1.60/crux-garden-installer-preview-0.1.60-aarch64.rpm',
    );
    expect(testInstaller('arm64', next).size).toBe('2.7 GB');
    expect(testInstaller('arm64', next).guide).toContain('/51800000000/');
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
