import { useEffect, useState } from 'react';
import { detect, desktopHint, products, release, type Arch, type Product } from './targets';
import './downloads.css';

export default function Downloads() {
  const [product, choose] = useState<Product>('os');
  const [hint, setHint] = useState<Arch>();
  const [manual, setManual] = useState<Arch>();
  useEffect(() => {
    void detect(navigator).then(setHint);
  }, []);
  const arch = manual ?? hint ?? 'x86_64';
  const { file, disk, guide, notes } = release(product, arch);
  const { title, version } = products[product];
  const system = product === 'os';
  return (
    <section className="downloads" aria-label="Preview downloads">
      <title>Downloads · Crux Garden</title>
      <div className="switches" role="group" aria-label="Choose a preview">
        {(Object.keys(products) as Product[]).map((key) => (
          <button key={key} aria-pressed={product === key} onClick={() => choose(key)}>
            {products[key].label}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <h2>{title}</h2>
        <p>
          {system
            ? 'Try the interactive Garden in a UEFI virtual machine or install from USB on a spare computer.'
            : product === 'home'
              ? 'Explore the interactive demo on Fedora 44. Open Settings and choose Play demo for a guided tour.'
              : 'Prepare an OS drive from Fedora 44. The Installer verifies the image and opens Disks to write it.'}
        </p>
      </div>
      <label htmlFor="processor">
        {system ? 'Target processor' : 'Fedora 44 processor'}
        {hint && !manual ? ' · suggested by browser' : ''}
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
      {disk && (
        <a className="disk" href={disk}>
          Direct disk image (.raw.zst)
        </a>
      )}
      <p className="caution">
        {system
          ? arch === 'arm64'
            ? 'Check board support first. Direct Mac installs are untested. '
            : 'Physical hardware and Secure Boot are untested. '
          : desktopHint(navigator.userAgent) + ' '}
        {product !== 'home' && 'Writing an image erases the selected drive.'}
      </p>
      <footer>
        <a href={guide}>Verify and install</a>
        <a href={notes}>Preview {version} ↗</a>
      </footer>
    </section>
  );
}
