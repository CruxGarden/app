import { useEffect, useState } from 'react';
import {
  testBase,
  teamApp,
  teamHelper,
  testInstaller,
  detect,
  hosts,
  machines,
  products,
  release,
  suggest,
  type Arch,
  type Host,
  type Machine,
  type Product,
} from './targets';
import { fallback, watchDownloads } from './catalog';
import './downloads.css';

const tabs: Product[] = ['home', 'os', 'installer'];
const appHosts = {
  mac: 'macOS · Apple silicon',
  macIntel: 'macOS · Intel',
  windows: 'Windows · Intel or AMD (x64)',
  x86_64: hosts.x86_64,
  arm64: hosts.arm64,
};

export default function Downloads() {
  const [catalog, setCatalog] = useState(fallback);
  useEffect(() => watchDownloads((patch) => setCatalog((prev) => ({ ...prev, ...patch }))), []);
  const { tests } = catalog;
  const [product, choose] = useState<Product>('home');
  const [hint, setHint] = useState<Arch>();
  const [destination, setDestination] = useState<Machine>();
  const [computer, setComputer] = useState<Host | 'macIntel'>();
  useEffect(() => {
    void detect(navigator).then(setHint);
  }, []);
  const suggested = suggest(navigator.userAgent, hint);
  const machine = destination ?? suggested.machine;
  const appHost = computer ?? (suggested.machine === 'intel' ? 'macIntel' : suggested.host);
  const host = appHost === 'macIntel' ? 'mac' : appHost;
  const docs = testBase(product === 'home' ? 'home' : 'installer', tests);
  const system = product === 'os';
  const mac = machine === 'apple' || machine === 'intel';
  const windows = machine === 'windows' || machine === 'winarm';
  const inTesting = host === 'mac' || host === 'windows';
  // Only request public GitHub release metadata for the Fedora download choices.
  const showFedora = !system && !inTesting;
  useEffect(() => {
    if (showFedora)
      return watchDownloads((patch) => setCatalog((prev) => ({ ...prev, ...patch })), true);
  }, [showFedora]);
  const app = product === 'home';
  const unavailable = product === 'installer' && appHost === 'macIntel';
  const arch = machines[machine].arch;
  const { file, disk, guide, notes, version } =
    system || inTesting ? release('os', arch, catalog) : release(product, host, catalog);
  const test = testInstaller(arch, tests);
  const descriptions = {
    os: mac
      ? 'Run Crux Garden OS in a virtual machine on your Mac. Choose the chip listed in About This Mac.'
      : windows
        ? 'Try Crux Garden OS in a virtual machine on Windows or make a USB drive for a spare PC.'
        : 'Try Crux Garden OS in a virtual machine or install it from USB on a spare computer.',
    home:
      host === 'mac'
        ? 'Install Crux Garden Home on macOS. Check About This Mac for your chip or processor.'
        : 'Install Crux Garden Home on your computer. Keep your current operating system.',
    installer:
      'The helper verifies the signed OS preview. For the newer test ISO, choose OS and follow the test guide.',
  };
  const warning = 'Writing an image erases the selected drive.';
  const cautions = {
    os: mac
      ? 'Use the ISO as a virtual DVD. Direct installation on a Mac is unsupported.'
      : (arch === 'arm64'
          ? 'Check ARM64 UEFI support first. '
          : 'Physical hardware and Secure Boot are untested. ') + warning,
    home:
      'Unsigned test build 0.1.' +
      tests.home +
      '. Your computer may block installation. Keep security protections enabled.',
    installer: unavailable
      ? 'No Intel Mac helper is available. Write the ISO with a USB writer. ' + warning
      : 'Unsigned test helper 0.1.' + tests.installer + '. Your computer may block it. ' + warning,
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
      <div className="choices-copy" aria-live="polite" aria-atomic="true">
        {tabs.map((key) => (
          <div key={key} aria-hidden={key !== product}>
            <h2>{products[key].title}</h2>
            <p>{descriptions[key]}</p>
          </div>
        ))}
      </div>
      <label htmlFor="platform">
        {system
          ? 'Where will you run the OS?'
          : product === 'home'
            ? 'Run the app on'
            : 'Prepare the USB drive on'}
      </label>
      <div className="lighting">
        <select
          id="platform"
          value={system ? machine : appHost}
          onChange={(e) =>
            system
              ? setDestination(e.target.value as Machine)
              : setComputer(e.target.value as keyof typeof appHosts)
          }
        >
          {system
            ? Object.entries(machines).map(([key, { label }]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))
            : Object.entries(appHosts).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
        </select>
        <svg aria-hidden="true" viewBox="0 0 16 16">
          <path d="M3.5 6 8 10.5 12.5 6" />
        </svg>
      </div>
      {unavailable ? (
        <button className="primary" onClick={() => choose('os')}>
          View OS images
        </button>
      ) : (
        <a
          className="primary"
          href={app ? teamApp(appHost, tests) : system ? file : teamHelper(host, tests)}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
          </svg>
          Download {app ? 'test app' : system ? 'ISO' : 'test installer'}
        </a>
      )}
      <div className="choices-copy" aria-live="polite">
        {tabs.map((key) => (
          <div key={key} aria-hidden={key !== product}>
            {key === 'os' &&
              !mac &&
              (system && disk ? (
                <a className="disk" href={disk}>
                  Direct disk image (.raw.zst)
                </a>
              ) : (
                <span className="disk">Direct disk image (.raw.zst)</span>
              ))}
            {key === 'os' && (
              <div className="test-iso">
                <a href={test.file}>Unsigned test ISO ({test.size})</a>
                <a href={test.guide}>Test guide &amp; checksum ↗</a>
              </div>
            )}
            <p className="caution">{cautions[key]}</p>
          </div>
        ))}
      </div>
      <footer>
        {system || unavailable ? (
          <>
            <a href={guide}>OS guide</a>
            <a href={notes}>Preview {version} ↗</a>
          </>
        ) : (
          <>
            <a href={docs + 'TESTING.txt'}>Verify and install</a>
            {inTesting ? (
              <a href={docs + 'SHA256SUMS'}>Checksums ↗</a>
            ) : (
              <a href={file}>Released {products[product].label} RPM ↗</a>
            )}
          </>
        )}
      </footer>
    </section>
  );
}
