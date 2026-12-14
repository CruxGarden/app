import { useEffect, useState } from 'react';
import { detect, desktopHint, products, release, type Arch, type Product } from './targets';
import './downloads.css';

const descriptions = {
  os: 'Try the interactive Garden in a UEFI virtual machine or install from USB on a spare computer.',
  home: 'Explore the interactive demo on Fedora 44. Open Settings and choose Play demo for a guided tour.',
  installer:
    'Prepare an OS drive from Fedora 44. The Installer verifies the image and opens Disks to write it.',
};
const tabs = Object.keys(products) as Product[];

export default function Downloads() {
  const [product, choose] = useState<Product>('os');
  const [hint, setHint] = useState<Arch>();
  const [manual, setManual] = useState<Arch>();
  useEffect(() => {
    void detect(navigator).then(setHint);
  }, []);
  const arch = manual ?? hint ?? 'x86_64';
  const { file, disk, guide, notes } = release(product, arch);
  const { version } = products[product];
  const system = product === 'os';
  const desktop = desktopHint(navigator.userAgent);
  const warning = ' Writing an image erases the selected drive.';
  const cautions = {
    os:
      (arch === 'arm64'
        ? 'Check board support first. Direct Mac installs are untested.'
        : 'Physical hardware and Secure Boot are untested.') + warning,
    home: desktop,
    installer: desktop + warning,
  };
  return (
    <section className="downloads" aria-label="Preview downloads">
      <title>Downloads · Crux Garden</title>
      <div className="switches" role="group" aria-label="Choose a preview">
        {tabs.map((key) => (
          <button key={key} aria-pressed={product === key} onClick={() => choose(key)}>
            {products[key].label}
          </button>
        ))}
      </div>
      {/* Measure the longest copy at the current font and width. Hidden
          variants stay out of the reading order and never contain controls. */}
      <div className="choices-copy" aria-live="polite" aria-atomic="true">
        {tabs.map((key) => (
          <div key={key} aria-hidden={key !== product}>
            <h2>{products[key].title}</h2>
            <p>{descriptions[key]}</p>
          </div>
        ))}
      </div>
      <label htmlFor="processor">
        Target processor
        {hint && !manual ? ' · suggested' : ''}
      </label>
      <div className="lighting">
        <select id="processor" value={arch} onChange={(e) => setManual(e.target.value as Arch)}>
          <option value="x86_64">Intel or AMD (x86-64)</option>
          <option value="arm64">ARM64{system ? ' (UEFI)' : ' (aarch64)'}</option>
        </select>
        <svg aria-hidden="true" viewBox="0 0 16 16">
          <path d="M3.5 6 8 10.5 12.5 6" />
        </svg>
      </div>
      <a className="primary" href={file}>
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
        </svg>
        Download {system ? 'ISO' : products[product].label + ' RPM'}
      </a>
      <div className="choices-copy">
        {tabs.map((key) => (
          <div key={key} aria-hidden={key !== product}>
            {key === 'os' &&
              (disk ? (
                <a className="disk" href={disk}>
                  Direct disk image (.raw.zst)
                </a>
              ) : (
                <span className="disk">Direct disk image (.raw.zst)</span>
              ))}
            <p className="caution">{cautions[key]}</p>
          </div>
        ))}
      </div>
      <footer>
        <a href={guide}>Verify and install</a>
        <a href={notes}>Preview {version} ↗</a>
      </footer>
    </section>
  );
}
