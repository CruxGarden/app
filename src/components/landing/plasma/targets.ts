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

// Short-lived Actions downloads are separate from the signed release channel.
const appArtifacts = {
  mac: [17484210796, 'DMG'],
  windows: [17483937630, 'EXE'],
  x86_64: [17483267043, 'RPM'],
  arm64: [17483943018, 'RPM'],
} as const;
export const appRun = repo + '/actions/runs/50904861646';
export const appVersion = '0.1.153';
export const appExpiry = Date.parse('2026-12-28T21:48:00Z');
export function teamApp(host: Host, now: number) {
  if (now >= appExpiry) return;
  const [id, format] = appArtifacts[host];
  return { file: appRun + '/artifacts/' + id, format };
}
