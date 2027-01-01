// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { fallback, testIndex, signedPreview, fedoraRelease } from './catalog';
import { teamApp, teamHelper, release, testInstaller } from './targets';
const channel = {
  data: 'eyJjaGFubmVsIjogImNydXgtb3MtcHJldmlldy12MSIsICJjb21taXQiOiAiYjUwMzU2MDQzOTc3MDE2YmY2MDNkNzEzODEzNDFiNmY1ZjY3MGU2YyIsICJpbWFnZXMiOiB7ImFybTY0IjogeyJkaWdlc3QiOiAic2hhMjU2OjUyYjQ4NzFhMGNmZjQ0NjgxMTU2YTE0MDVhMTRmOTkyNTM0ZDYwYmU3ODhiZmM3Y2Q2Zjc4OWE4NzRkZDRjZjYiLCAibWVkaWFUeXBlIjogImFwcGxpY2F0aW9uL3ZuZC5vY2kuaW1hZ2UubWFuaWZlc3QudjEranNvbiIsICJzaXplIjogMTIyOTd9LCAieDg2XzY0IjogeyJkaWdlc3QiOiAic2hhMjU2OjBiOWQ4NTI3YzRiYjQ5ODUxMjFiYWVlZTJmMjZiYzkwZTM3NjZiYTE5NjlmYTk3YjBhNDM4YmI1MzA2MjVjMjMiLCAibWVkaWFUeXBlIjogImFwcGxpY2F0aW9uL3ZuZC5vY2kuaW1hZ2UubWFuaWZlc3QudjEranNvbiIsICJzaXplIjogMTIzMDN9fSwgImlzc3VlZCI6IDE3OTg3NjEzNjgsICJzZXF1ZW5jZSI6IDQ2NiwgInRhZyI6ICJvcy12MC4yLjAtYWxwaGEuNDY2In0=',
  signature:
    'dpBDMs58wRstgZi7gWcYNbdmO2pwulBEYzUp68LJ9CzmVSm7hx62XkryFzLxs8f8r13dOwp7tw0KYQYTjVqv57oMigxp21o1Hu+CafpSDX4av9z5EHtmApUVJGfWKw74Qww4J7yA15lscNyvZy4i+Bi4orqwIT+sNUh0Bi9aDZu6mO6A0KHbby7I14YHTnwuzxy/e8RbEcQD9jMs9+P/csbg+eJs+2SLZKzq7t46Ihj/kzr66jVE6EmoZAu4eFnTBHCkcj5TnamfyPE/gtIMu3aauauCQ651JzISdTPu4FvudUHxKU9R4gAW5i01dr1zdS4HUFrmoTJQHKGV2tUITF5FGcYMka6N0X6PKCVFy7SQWFgR7iDhULaudQXOF7ElseFE9u74+pAfDDSEqBsyV95s+tK9Rv4J/s1WgoxmCu3x/DkYQLhki269k7TKR/ENFwL2XwgfYE3tkZOzVQ560UuLBcSHtWzh7o/eSzq6BoEL7mCAKeULcRlhzCJUEAou',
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
    const home = fallback.tests.home + 1;
    const installer = fallback.tests.installer + 1;
    const next = testIndex({
      schema: 1,
      home,
      installer,
      arm64: { run: 53000000000, bytes: 2703142912 },
      x86_64: { run: 'https://invalid', bytes: 50 },
      preview: 999,
    });
    expect(teamApp('macIntel', next)).toContain(
      `/testing/home/0.1.${home}/Crux-Garden-Home-0.1.${home}-`,
    );
    expect(teamHelper('arm64', next)).toContain(
      `/testing/installer/0.1.${installer}/crux-garden-installer-preview-0.1.${installer}-aarch64.rpm`,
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
    const number = fallback.fedora.number + 1;
    const valid = { draft: false, tag_name: 'fedora-preview-' + number, assets };
    const fedora = fedoraRelease([
      { ...valid, tag_name: 'fedora-preview-' + (number + 2), draft: true },
      { ...valid, tag_name: 'fedora-preview-' + (number + 1), assets: assets.slice(1) },
      valid,
    ]);
    expect(fedora.number).toBe(number);
    expect(release('home', 'arm64', { ...fallback, fedora }).file).toContain(
      `fedora-preview-${number}/crux-garden-home-preview-0.1.92-aarch64.rpm`,
    );
  });
});
