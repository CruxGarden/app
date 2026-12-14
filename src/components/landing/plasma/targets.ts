// Reviewed public builds. Promote these together after checking signature and provenance.
const repo = 'https://github.com/CruxGarden/crux-garden';
const os = '0.2.0-alpha.23';
const fedora = 'fedora-preview-3';
export const products = {
  os: { label: 'OS', title: 'Crux Garden OS', version: os, tag: 'os-v' + os },
  home: { label: 'Home', title: 'Crux Garden Home', version: '0.1.35', tag: fedora },
  installer: { label: 'Installer', title: 'OS Installer', version: '0.1.23', tag: fedora },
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

export function desktopHint(agent: string) {
  if (/Mobile|Android|iPhone|iPad/i.test(agent))
    return 'Choose a Fedora 44 computer for this download.';
  if (/Windows/i.test(agent))
    return 'This RPM runs on Fedora 44. On Windows, try the OS in a virtual machine.';
  if (/Macintosh/i.test(agent))
    return 'This RPM runs on Fedora 44. On Mac, try the OS in a virtual machine.';
  return 'Check that your computer runs Fedora 44 before installing.';
}
