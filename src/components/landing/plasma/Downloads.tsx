import { useEffect, useState } from 'react';
import {
  appRun,
  appVersion,
  teamApp,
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
import './downloads.css';

const tabs: Product[] = ['home', 'os', 'installer'];
const appHosts = {
  ...hosts,
  mac: 'macOS · Apple silicon',
  windows: 'Windows · Intel or AMD (x64)',
};

export default function Downloads() {
  const [product, choose] = useState<Product>('home');
  const [now, setNow] = useState(Date.now);
  const [hint, setHint] = useState<Arch>();
  const [destination, setDestination] = useState<Machine>();
  const [computer, setComputer] = useState<Host>();
  useEffect(() => {
    void detect(navigator).then(setHint);
    const refresh = () => setNow(Date.now());
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  const suggested = suggest(navigator.userAgent, hint);
  const machine = destination ?? suggested.machine;
  const host = computer ?? suggested.host;
  const system = product === 'os';
  const mac = machine === 'apple' || machine === 'intel';
  const windows = machine === 'windows' || machine === 'winarm';
  const inTesting = host === 'mac' || host === 'windows';
  const app = product === 'home' ? teamApp(host, now) : undefined;
  const unavailable = !system && inTesting && !app;
  const arch = machines[machine].arch;
  const { file, disk, guide, notes } =
    system || inTesting ? release('os', arch) : release(product, host);
  const descriptions = {
    os: mac
      ? 'Run Crux Garden OS in a virtual machine on your Mac. Choose the chip listed in About This Mac.'
      : windows
        ? 'Try Crux Garden OS in a virtual machine on Windows or make a USB drive for a spare PC.'
        : 'Try Crux Garden OS in a virtual machine or install it from USB on a spare computer.',
    home: 'Install Crux Garden Home on your computer. Keep your current operating system.',
    installer:
      'Create a bootable USB drive. The Installer downloads and verifies Crux Garden OS before you write it.',
  };
  const warning = 'Writing an image erases the selected drive.';
  const cautions = {
    os: mac
      ? 'Use the ISO as a virtual DVD. Direct installation on a Mac is unsupported.'
      : (arch === 'arm64'
          ? 'Check ARM64 UEFI support first. '
          : 'Physical hardware and Secure Boot are untested. ') + warning,
    home: app
      ? 'Unsigned team preview. Sign in to GitHub and unzip the download to find the ' +
        app.format +
        ' file. Available until December 28.'
      : inTesting
        ? 'The team preview has expired. The standalone app is available on Fedora 44.'
        : 'The app opens as Crux Garden Home on Fedora Linux 44.',
    installer: inTesting
      ? 'The ' +
        hosts[host] +
        ' installer is in testing. You can download the OS image directly and use a USB writer.'
      : warning,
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
          value={system ? machine : host}
          onChange={(e) =>
            system ? setDestination(e.target.value as Machine) : setComputer(e.target.value as Host)
          }
        >
          {system
            ? Object.entries(machines).map(([key, { label }]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))
            : Object.entries(product === 'home' ? appHosts : hosts).map(([key, label]) => (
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
        <button
          className="primary"
          onClick={() => (product === 'home' ? setComputer('x86_64') : choose('os'))}
        >
          {product === 'home' ? 'View Fedora app' : 'View OS images'}
        </button>
      ) : (
        <a className="primary" href={app?.file ?? file}>
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
          </svg>
          Download {app ? 'app preview' : system ? 'ISO' : products[product].label + ' RPM'}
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
            <p className="caution">{cautions[key]}</p>
          </div>
        ))}
      </div>
      <footer>
        {app ? (
          <>
            {inTesting ? <a href={appRun}>Build details</a> : <a href={file}>Released App RPM</a>}
            <a href={appRun + '/artifacts/17484230966'}>All apps {appVersion} ↗</a>
          </>
        ) : product === 'home' && unavailable ? (
          <a href={appRun}>Build details ↗</a>
        ) : (
          <>
            <a href={guide}>{unavailable ? 'OS installation guide' : 'Verify and install'}</a>
            <a href={notes}>
              {unavailable ? 'OS preview' : 'Preview ' + products[product].version} ↗
            </a>
          </>
        )}
      </footer>
    </section>
  );
}
