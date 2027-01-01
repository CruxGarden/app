// Keep these last-known-good downloads usable if an index is temporarily unavailable.
// An unsigned promotion may change only testing/ paths, never a signed release.
type TestImage = { run: number; bytes: number };
// The last test run before signed preview 397. A stale cache must not bring
// these superseded images back, even when the signed feed is offline.
const lastArchivedTest = 52165624700;

export const fallback = {
  preview: 466,
  tests: {
    schema: 1,
    home: 463,
    installer: 67,
    x86_64: undefined as TestImage | undefined,
    arm64: undefined as TestImage | undefined,
  },
  fedora: { number: 6, home: '0.1.463', installer: '0.1.67' },
};
export type Catalog = typeof fallback;

function count(n: unknown, min: number): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= min;
}
function record(o: unknown): o is Record<string, unknown> {
  return !!o && typeof o === 'object' && !Array.isArray(o);
}
export function testIndex(input: unknown): Catalog['tests'] {
  const saved = fallback.tests;
  if (!record(input) || input.schema !== 1) return saved;
  const image = (item: unknown) => {
    if (!record(item) || !count(item.run, lastArchivedTest + 1) || !count(item.bytes, 1))
      return undefined;
    return { run: item.run, bytes: item.bytes };
  };
  return {
    schema: 1,
    home: count(input.home, saved.home) ? input.home : saved.home,
    installer: count(input.installer, saved.installer) ? input.installer : saved.installer,
    arm64: image(input.arm64),
    x86_64: image(input.x86_64),
  };
}

// Same SPKI as crux-garden/os/poc/preview.pem. Rotation requires a reviewed key change.
const spki =
  'MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAuGjWpnpaN7m/5jUI4mQgYdzqX18ZShKUsPpVqPagSlLuL+rWfDtLpflXYWYZCtYsNetj6B34H5zEqdmhyeT98Pv9XSsxq/4paHs1tmrflaPdjzdGZt7Qcq+TiXejAeaEGYiueOP6eX4L3R88NVMlO48ZgbGzTrQ7FYdPh1clAWpZIK2KuMRULYmBTJaDxSaape0Z6nEzfg08wmWZ82qk43nIwIeJx4pCoPVEfe7lt2IPejXAtmZzP1LJ5HzpvUQR76Jhgz3YvuLL89/8R+mxX1N4jDANcHG2noOB2Ppd3kknF/AnX6/ANcENRqRfJlnD7BnpnjoVA953wp7YGWItZ4SjzT6xkT2V9Xg2QDhCfkEHPQVPWkJleenjAWBOiqw0C4u61+HbY913lpGkb/eysyshSvaoKB+Rj3815jzjsEtMZSBLlxTyNfAB0LkNK1NPILFtRfIjUjPA+ctECITCfA3gtDlSZsopT2njWYeEX/uPcwywJHD+R4VeObnfCVtZAgMBAAE=';
function decode(value: string) {
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
}
export async function signedPreview(input: unknown) {
  if (!record(input) || typeof input.data !== 'string' || typeof input.signature !== 'string')
    throw Error('Invalid preview envelope');
  const key = await crypto.subtle.importKey(
    'spki',
    decode(spki),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const data = decode(input.data);
  if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, decode(input.signature), data)))
    throw Error('Invalid preview signature');
  const body: unknown = JSON.parse(new TextDecoder().decode(data));
  if (
    !record(body) ||
    body.channel !== 'crux-os-preview-v1' ||
    !count(body.sequence, fallback.preview) ||
    body.tag !== 'os-v0.2.0-alpha.' + body.sequence ||
    !record(body.images) ||
    !body.images.arm64 ||
    !body.images.x86_64
  )
    throw Error('Unknown preview');
  return body.sequence;
}

// Accept complete published pairs only. Construct every download URL ourselves.
export function fedoraRelease(list: unknown) {
  let best = fallback.fedora;
  if (!Array.isArray(list)) return best;
  for (const item of list) {
    if (
      !record(item) ||
      item.draft !== false ||
      typeof item.tag_name !== 'string' ||
      !Array.isArray(item.assets)
    )
      continue;
    const number = Number(/^fedora-preview-([1-9]\d*)$/.exec(item.tag_name)?.[1]);
    if (!count(number, best.number + 1)) continue;
    const names = item.assets
      .filter(record)
      .filter((a) => a.state === 'uploaded' && count(a.size, 1))
      .map((a) => a.name);
    function pair(product: string) {
      const prefix = 'crux-garden-' + product + '-preview-';
      for (const name of names) {
        if (typeof name !== 'string' || !name.startsWith(prefix)) continue;
        const version = /^(\d+\.\d+\.\d+)-x86_64\.rpm$/.exec(name.slice(prefix.length))?.[1];
        if (version && names.includes(prefix + version + '-aarch64.rpm')) return version;
      }
    }
    const home = pair('home'),
      installer = pair('installer');
    if (home && installer) best = { number, home, installer };
  }
  return best;
}

export function watchDownloads(update: (value: Partial<Catalog>) => void, fedoraOnly = false) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  async function read(url: string): Promise<unknown> {
    const response = await fetch(url, {
      cache: 'no-store',
      signal: controller.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
    });
    if (!response.ok) throw Error('Unavailable catalog');
    return response.json();
  }
  const origin = 'https://iso.crux.garden/';
  // Keep working links on timeouts or malformed responses. Never mix the three sources.
  const post = (value: Partial<Catalog>) => {
    if (!controller.signal.aborted) update(value);
  };
  const requests = fedoraOnly
    ? [
        read('https://api.github.com/repos/CruxGarden/crux-garden/releases?per_page=100')
          .then(fedoraRelease)
          .then((fedora) => post({ fedora })),
      ]
    : [
        read(origin + 'os-vpreview/channel.json')
          .then(signedPreview)
          .then((preview) => post({ preview })),
        read(origin + 'testing/latest.json')
          .then(testIndex)
          .then((tests) => post({ tests })),
      ];
  void Promise.allSettled(requests).finally(() => clearTimeout(timer));
  return () => {
    clearTimeout(timer);
    controller.abort();
  };
}
