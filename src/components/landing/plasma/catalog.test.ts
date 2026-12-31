// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { fallback, testIndex, signedPreview, fedoraRelease } from './catalog';
import { teamApp, teamHelper, release, testInstaller } from './targets';
const channel = {
  data: 'eyJjaGFubmVsIjogImNydXgtb3MtcHJldmlldy12MSIsICJjb21taXQiOiAiNWU2MWJkMmZiYjhjNjFiMWZjZjllOGYxNmI1NGEzNTFlMDQ5YjkxYiIsICJpbWFnZXMiOiB7ImFybTY0IjogeyJkaWdlc3QiOiAic2hhMjU2OjAxZjNhNGE2M2FmNjdmNThkOGViNjZiNjQ0YjdjMDUyMDdhNjk5MjE2NTY0OTRjOWJlODgxZGFmZTIwYTczNmUiLCAibWVkaWFUeXBlIjogImFwcGxpY2F0aW9uL3ZuZC5vY2kuaW1hZ2UubWFuaWZlc3QudjEranNvbiIsICJzaXplIjogMTIyOTd9LCAieDg2XzY0IjogeyJkaWdlc3QiOiAic2hhMjU2OmUzMDFiZDk1YWRmM2U5ZjAzYTY1NmU5OTBmOTE0MjA1YTE3ZmMyNzgxMmZiNzllMzFiNzY0Nzk2ZDRlY2JkNzUiLCAibWVkaWFUeXBlIjogImFwcGxpY2F0aW9uL3ZuZC5vY2kuaW1hZ2UubWFuaWZlc3QudjEranNvbiIsICJzaXplIjogMTIzMDN9fSwgImlzc3VlZCI6IDE3OTg0NDMxODQsICJzZXF1ZW5jZSI6IDQwMSwgInRhZyI6ICJvcy12MC4yLjAtYWxwaGEuNDAxIn0=',
  signature:
    'mvUI3f0pP1C/FcYYTq1YPyrazZZACSyuVkeV3rxKRmgQfZeRffF8XX+cZnDTjmIeCjsRH4x/xsCXyJ262VTaN6QrwW5mAqHQ3F69ThOIMqCWV33T32XHfVAEsjfQ1SQm92ai4lDbPBgHzZd7qL2AsryaU1qc5jIFgFYvC+k5VZCdIoBKaXGbv/UP6Zspu2wQ8cJUC3rwmqGzgc0dg0YXxQaJhdx8N+jNLIVrIVZDZ43n87bwcFn75zPlTIxavRMTNp6Jg+0mFi4ecd1ol35fTl1EviNcYmb7pADPcCTUM9VZk+KC6S5ZtZAmFNmxDh/mYpvPBXdvTvat0mNnsJAYjXJQvL5LJ3RAKXxPPWO7bzr1Dkz3wIjvxEakWTBZ/ArMJCzFglfkT+jcLFVcofG6HiupXoibq1FVSu6CR5ZvrDMZUCKXFy4esym2G3tyrbGuiSEYRBgrnuq7GViru/HP4rF3bWm8dnfJ4HRqzfnjGU5Cf7uUcFBdZthGtfgxCt64',
};
describe('Download sources', () => {
  it('verifies the signed OS channel and rejects changed data', async () => {
    expect(await signedPreview(channel)).toBe(fallback.preview);
    const altered = {
      ...channel,
      data: btoa(
        atob(channel.data).replace('alpha.' + fallback.preview, 'alpha.' + (fallback.preview + 1)),
      ),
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
    expect(previous.home).toBe(fallback.tests.home);
    expect(teamApp('mac', previous)).toContain('/testing/home/0.1.' + fallback.tests.home + '/');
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
