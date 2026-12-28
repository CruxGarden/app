import { fallback } from './catalog';
const repo = 'https://github.com/CruxGarden/crux-garden';
export const products = {
  os: { label: 'OS', title: 'Crux Garden OS' },
  home: { label: 'App', title: 'Crux Garden App' },
  installer: { label: 'Installer', title: 'OS Installer' },
};
export type Product = keyof typeof products;
export type Arch = 'x86_64' | 'arm64';

// Each architecture advances only after its own offline install and disk boot checks.
export function testInstaller(arch: Arch, tests = fallback.tests) {
  const image = tests[arch];
  if (!image) return undefined;
  const { run, bytes } = image;
  const base = 'https://iso.crux.garden/testing/os/' + run + '/' + arch + '/';
  return {
    file: base + 'Crux-Garden-OS-' + arch + '.iso',
    guide: base + 'TESTING.txt',
    size: (bytes / 1e9).toFixed(1) + ' GB',
  };
}

export function release(product: Product, arch: Arch, catalog = fallback) {
  const os = '0.2.0-alpha.' + catalog.preview;
  const tag = product === 'os' ? 'os-v' + os : 'fedora-preview-' + catalog.fedora.number;
  const version = product === 'os' ? os : catalog.fedora[product];
  const prefix = 'https://iso.crux.garden/' + tag + '/Crux-Garden-OS-' + os + '-' + arch;
  return {
    version,
    notes: repo + '/releases/tag/' + tag,
    guide:
      repo +
      '/blob/' +
      tag +
      (product === 'os' ? '/docs/projects/os/preview.md' : '/tools/distribution/fedora-notes.md'),
    file:
      product === 'os'
        ? prefix + '.iso'
        : repo +
          '/releases/download/' +
          tag +
          '/crux-garden-' +
          product +
          '-preview-' +
          version +
          '-' +
          (arch === 'arm64' ? 'aarch64' : arch) +
          '.rpm',
    disk: product === 'os' ? prefix + '.raw.zst' : undefined,
  };
}

type Browser = Pick<Navigator, 'userAgent'> & {
  userAgentData?: {
    getHighEntropyValues?(keys: string[]): Promise<{ architecture?: string; bitness?: string }>;
  };
};

// A browser can suggest a CPU. It cannot establish firmware or Fedora compatibility.
export async function detect(browser: Browser): Promise<Arch | undefined> {
  if (/Android|iPhone|iPad|Mobile/i.test(browser.userAgent)) return;
  const hints = await browser.userAgentData
    ?.getHighEntropyValues?.(['architecture', 'bitness'])
    .catch(() => undefined);
  if (hints?.bitness === '32') return;
  if (hints?.bitness === '64') {
    if (hints.architecture === 'arm') return 'arm64';
    if (hints.architecture === 'x86') return 'x86_64';
  }
  if (/aarch64|arm64/i.test(browser.userAgent)) return 'arm64';
  // Mac browsers can report Intel on Apple silicon.
  if (!/Macintosh/i.test(browser.userAgent) && /x86_64|x64|amd64/i.test(browser.userAgent))
    return 'x86_64';
}

// The OS image matches the destination. The desktop app and the USB
// helper must run on the host. Keep these selections independent.
export const machines = {
  apple: { label: 'macOS · Apple silicon', arch: 'arm64' },
  intel: { label: 'macOS · Intel', arch: 'x86_64' },
  windows: { label: 'Windows · Intel or AMD', arch: 'x86_64' },
  winarm: { label: 'Windows · ARM64', arch: 'arm64' },
  x86_64: { label: 'Linux PC · Intel or AMD', arch: 'x86_64' },
  arm64: { label: 'Linux or ARM board · ARM64', arch: 'arm64' },
} as const;
export type Machine = keyof typeof machines;
export const hosts = {
  mac: 'macOS',
  windows: 'Windows',
  x86_64: 'Fedora 44 · Intel or AMD',
  arm64: 'Fedora 44 · ARM64',
};
export type Host = keyof typeof hosts;

export function suggest(agent: string, arch?: Arch): { machine: Machine; host: Host } {
  if (!/Mobile|Android|iPhone|iPad/i.test(agent)) {
    if (/Macintosh/i.test(agent))
      return { machine: arch === 'x86_64' ? 'intel' : 'apple', host: 'mac' };
    if (/Windows/i.test(agent))
      return { machine: arch === 'arm64' ? 'winarm' : 'windows', host: 'windows' };
  }
  return { machine: arch ?? 'x86_64', host: arch ?? 'x86_64' };
}

// Immutable standalone test downloads. Never pass these to a release updater.
export function testBase(product: 'home' | 'installer', tests = fallback.tests) {
  return 'https://iso.crux.garden/testing/' + product + '/0.1.' + tests[product] + '/';
}
const appPackages = {
  mac: 'macOS-arm64.dmg',
  macIntel: 'macOS-x86_64.dmg',
  windows: 'Windows-x64.exe',
  x86_64: 'Fedora44-x86_64.rpm',
  arm64: 'Fedora44-aarch64.rpm',
};
export function teamApp(host: keyof typeof appPackages, tests = fallback.tests) {
  return testBase('home', tests) + 'Crux-Garden-Home-0.1.' + tests.home + '-' + appPackages[host];
}

export function teamHelper(host: Host, tests = fallback.tests) {
  const base = testBase('installer', tests);
  if (host === 'mac') return base + 'Crux-Garden-Installer.dmg';
  if (host === 'windows') return base + 'Crux-Garden-Installer-Setup-x64.exe';
  return (
    base +
    'crux-garden-installer-preview-0.1.' +
    tests.installer +
    '-' +
    (host === 'arm64' ? 'aarch64' : 'x86_64') +
    '.rpm'
  );
}
