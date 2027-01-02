import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { choices, type Lighting } from './lighting';
import { mountScene } from './scene';
import LightMark from './LightMark';
import './plasma.css';

// Match the stacked Downloads layout and keep touch-first landscape devices still.
const mobileQuery = '(max-width: 800px), (pointer: coarse)';
const reducedQuery = '(prefers-reduced-motion: reduce)';

export default function PlasmaLanding({
  children,
  downloads = false,
}: {
  children: ReactNode;
  downloads?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof mountScene> | null>(null);
  const [choice, setChoice] = useState<Lighting>('Auto');
  const [mobile, setMobile] = useState(() => matchMedia(mobileQuery).matches);
  const [paused, setPaused] = useState(() => matchMedia(reducedQuery).matches);
  const [animated, setAnimated] = useState(true);
  useLayoutEffect(() => {
    const viewport = matchMedia(mobileQuery);
    const resize = () => setMobile(viewport.matches);
    viewport.addEventListener('change', resize);
    const motion = matchMedia(reducedQuery);
    const change = () => setPaused(motion.matches);
    motion.addEventListener('change', change);
    scene.current = mountScene(root.current!, canvas.current!, mark.current!, setAnimated);
    return () => {
      viewport.removeEventListener('change', resize);
      motion.removeEventListener('change', change);
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);
  // Re-anchor the same canvas before paint when the layout changes.
  useLayoutEffect(
    () =>
      scene.current?.update(choice, mobile ? 'poster' : paused ? 'paused' : 'playing', downloads),
    [choice, mobile, paused, downloads],
  );
  const action = paused ? 'Play animation' : 'Pause animation';
  return (
    <div className="plasma-landing" data-downloads={downloads || undefined} ref={root}>
      <div className="canopy" aria-hidden="true">
        <div className="sky sky-blue" />
        <div className="sky sky-silver" />
        <div className="sky sky-rose" />
        <div className="sky sky-amber" />
        <div className="sky sky-day" />
        <canvas ref={canvas} />
      </div>
      <nav aria-label="Main">
        <Link viewTransition={!paused} className="garden-link" to={downloads ? '/' : '/#downloads'}>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path
              d={
                downloads
                  ? 'M3 11 12 3l9 8M5 10v10h5v-6h4v6h5V10'
                  : 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4'
              }
            />
          </svg>
          {downloads ? 'Home' : 'Downloads'}
        </Link>
        <a
          className="garden-link github-link"
          title="Crux Garden on GitHub"
          href="https://github.com/CruxGarden"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Crux Garden on GitHub (opens in a new tab)"
        >
          <img src="/github-mark.svg" width="22" height="22" alt="" />
        </a>
      </nav>
      <div
        className="scene-controls"
        data-compact={mobile || undefined}
        role="group"
        aria-label="Garden settings"
      >
        {!mobile && animated && (
          <button
            type="button"
            aria-label={action}
            title={action}
            onClick={() => setPaused(!paused)}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d={paused ? 'm7 4 12 8-12 8Z' : 'M8 5v14m8-14v14'} />
            </svg>
          </button>
        )}
        <span className="lighting">
          <LightMark choice={choice} />
          <select
            aria-label="Lighting"
            value={choice}
            onChange={(e) => setChoice(choices[e.currentTarget.selectedIndex] ?? 'Auto')}
          >
            {choices.map((name) => (
              <option key={name} value={name}>
                {name === 'Day' ? 'Daylight' : name}
              </option>
            ))}
          </select>
          <svg aria-hidden="true" viewBox="0 0 16 16">
            <path d="M3.5 6 8 10.5 12.5 6" />
          </svg>
        </span>
      </div>
      <main>
        <div className="gyro-space" aria-hidden="true" ref={mark} />
        <h1>Crux Garden</h1>
        {downloads ? children : <div className="signup">{children}</div>}
      </main>
    </div>
  );
}
