import { canRenderPlasma } from '@/lib/graphics';
import { lighting, smooth, transition, type Light, type Lighting } from './lighting';
import { garden } from './garden';

// One animation clock drives Gyro and the surrounding forest. Local daylight
// uses civil time so sleeping or backgrounding a tab never shifts sunrise.
export function mountScene(
  root: HTMLElement,
  canvas: HTMLCanvasElement,
  mark: HTMLElement,
  onAvailable: (available: boolean) => void,
) {
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  let renderer: ReturnType<typeof garden> | undefined;
  let mode: Lighting = 'Auto',
    paused = reduced.matches;
  let light = lighting(mode, new Date()),
    blend: { from: Light; elapsed: number } | undefined;
  let animation = 0,
    last = 0,
    sec = 0,
    dirty = true,
    prev = -1;
  const rose = root.querySelector<HTMLElement>('.sky-rose')!;
  const amber = root.querySelector<HTMLElement>('.sky-amber')!;
  const day = root.querySelector<HTMLElement>('.sky-day')!;
  function fallback() {
    renderer?.dispose();
    renderer = undefined;
    delete root.dataset.rendered;
    onAvailable(false);
    invalidate();
  }
  function start() {
    if (!canRenderPlasma()) return fallback();
    try {
      renderer = garden(canvas);
      onAvailable(true);
      invalidate();
    } catch {
      fallback();
    }
  }
  function lost(event: Event) {
    event.preventDefault();
    fallback();
  }
  function poster(tone: Light) {
    const mist = smooth(tone.level / 0.45),
      warm = mist * (1 - tone.rose);
    amber.style.opacity = String(warm);
    rose.style.opacity = String(warm < 1 ? (mist * tone.rose) / (1 - warm) : 0);
    day.style.opacity = String(smooth((tone.level - 0.45) / 0.55));
  }
  function queue() {
    if (!animation && !document.hidden) animation = requestAnimationFrame(frame);
  }
  function invalidate() {
    dirty = true;
    queue();
  }
  function frame(now: number) {
    animation = 0;
    if (document.hidden) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    const target = lighting(mode, new Date());
    const changing = !!blend;
    if (blend && !reduced.matches) {
      blend.elapsed += dt;
      light = transition(blend.from, target, blend.elapsed);
      if (light === target) blend = undefined;
    } else {
      light = target;
      blend = undefined;
    }
    const tone = smooth(light.level);
    if (prev !== tone) {
      root.style.setProperty('--sun', tone * 100 + '%');
      prev = tone;
    }
    if (dirty) {
      dirty = false;
      const r = mark.getBoundingClientRect();
      const portrait = matchMedia('(max-aspect-ratio:4/5)').matches;
      const width = r.width * (portrait ? 390 / 249.6 : 1280 / 304);
      root.style.setProperty('--poster-width', width + 'px');
      root.style.setProperty(
        '--poster-y',
        r.top + r.height / 2 - width * (portrait ? 286.82 / 390 : 264.375 / 1280) + 'px',
      );
      try {
        renderer?.resize(r);
      } catch {
        fallback();
      }
    }
    if (renderer) {
      if (!paused) sec += dt;
      try {
        renderer.draw(sec, tone, light.rose, paused, changing);
        if (!root.dataset.rendered) root.dataset.rendered = 'yes';
      } catch {
        fallback();
      }
    }
    if (!renderer) poster(light);
    if ((renderer && !paused) || blend) queue();
    else last = 0;
  }
  function visibility() {
    cancelAnimationFrame(animation);
    animation = 0;
    last = 0;
    invalidate();
  }
  const resize = new ResizeObserver(invalidate);
  resize.observe(mark);
  resize.observe(root);
  if (mark.parentElement) resize.observe(mark.parentElement);
  window.addEventListener('resize', invalidate);
  root.addEventListener('scroll', invalidate);
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', start);
  document.addEventListener('visibilitychange', visibility);
  const timer = window.setInterval(() => {
    if (mode === 'Auto' && (paused || !renderer)) queue();
  }, 5000);
  start();
  return {
    update(next: Lighting, still: boolean) {
      if (next !== mode) {
        mode = next;
        blend = { from: light, elapsed: 0 };
      }
      paused = still;
      queue();
    },
    dispose() {
      cancelAnimationFrame(animation);
      clearInterval(timer);
      resize.disconnect();
      window.removeEventListener('resize', invalidate);
      root.removeEventListener('scroll', invalidate);
      document.removeEventListener('visibilitychange', visibility);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', start);
      renderer?.dispose();
    },
  };
}
