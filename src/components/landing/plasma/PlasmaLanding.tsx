import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { choices, type Lighting } from './lighting';
import { mountScene } from './scene';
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
      scene.current?.update(
        mobile ? 'Auto' : choice,
        mobile ? 'poster' : paused ? 'paused' : 'playing',
        downloads,
      ),
    [choice, mobile, paused, downloads],
  );
  const action = paused ? 'Play animation' : 'Pause animation';
  return (
    <div className="plasma-landing" data-downloads={downloads || undefined} ref={root}>
      <div className="canopy" aria-hidden="true">
        <div className="sky sky-midnight" />
        <div className="sky sky-rose" />
        <div className="sky sky-amber" />
        <div className="sky sky-day" />
        <canvas ref={canvas} />
      </div>
      <nav aria-label="Garden">
        <Link className="garden-link" to={downloads ? '/' : '/#downloads'}>
          {downloads ? '← Garden' : 'Downloads'}
        </Link>
        {!downloads && (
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
        )}
      </nav>
      {!mobile && (
        <div className="scene-controls" role="group" aria-label="Garden settings">
          {animated && (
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
            <select
              aria-label="Garden lighting"
              value={choice}
              onChange={(e) => setChoice(choices[e.currentTarget.selectedIndex] ?? 'Auto')}
            >
              {choices.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
            <svg aria-hidden="true" viewBox="0 0 16 16">
              <path d="M3.5 6 8 10.5 12.5 6" />
            </svg>
          </span>
        </div>
      )}
      <main>
        <div className="gyro-space" aria-hidden="true" ref={mark} />
        <h1>Crux Garden</h1>
        {downloads ? children : <div className="signup">{children}</div>}
      </main>
    </div>
  );
}
