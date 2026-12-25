// Reviewed public builds. Promote these together after checking signature and provenance.
const repo = 'https://github.com/CruxGarden/crux-garden';
const os = '0.2.0-alpha.39';
const fedora = 'fedora-preview-4';
export const products = {
  os: { label: 'OS', title: 'Crux Garden OS', version: os, tag: 'os-v' + os },
  home: { label: 'App', title: 'Crux Garden App', version: '0.1.50', tag: fedora },
  installer: { label: 'Installer', title: 'OS Installer', version: '0.1.37', tag: fedora },
};
export type Product = keyof typeof products;
export type Arch = 'x86_64' | 'arm64';

// Each architecture advances only after its own offline install and disk boot checks.
export function testInstaller(arch: Arch) {
  const run = '51791949087';
  const base = 'https://iso.crux.garden/testing/os/' + run + '/' + arch + '/';
  return {
    file: base + 'Crux-Garden-OS-' + arch + '.iso',
    guide: base + 'TESTING.txt',
    size: arch === 'x86_64' ? '5.3 GB' : '2.6 GB',
  };
}

export function release(product: Product, arch: Arch) {
  const { tag, version } = products[product];
  const prefix = 'https://iso.crux.garden/' + tag + '/Crux-Garden-OS-' + os + '-' + arch;
  return {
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
export const appVersion = '0.1.311';
export const appBase = 'https://iso.crux.garden/testing/home/' + appVersion + '/';
const appPackages = {
  mac: 'macOS-arm64.dmg',
  macIntel: 'macOS-x86_64.dmg',
  windows: 'Windows-x64.exe',
  x86_64: 'Fedora44-x86_64.rpm',
  arm64: 'Fedora44-aarch64.rpm',
};
export function teamApp(host: keyof typeof appPackages) {
  return appBase + 'Crux-Garden-Home-' + appVersion + '-' + appPackages[host];
}

export const helperVersion = '0.1.49';
export const helperBase = 'https://iso.crux.garden/testing/installer/' + helperVersion + '/';
const helpers = {
  mac: 'Crux-Garden-Installer.dmg',
  windows: 'Crux-Garden-Installer-Setup-x64.exe',
  x86_64: 'crux-garden-installer-preview-' + helperVersion + '-x86_64.rpm',
  arm64: 'crux-garden-installer-preview-' + helperVersion + '-aarch64.rpm',
};
export function teamHelper(host: Host) {
  return helperBase + helpers[host];
}
