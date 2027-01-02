import { canRenderPlasma } from '@/lib/graphics';
import { lighting, transition, type Light, type Lighting } from './lighting';
import type { garden } from './garden';

// One animation clock drives Gyro and the surrounding forest. Local daylight
// uses civil time so sleeping or backgrounding a tab never shifts sunrise.
export function mountScene(
  root: HTMLElement,
  canvas: HTMLCanvasElement,
  mark: HTMLElement,
  onAvailable: (available: boolean) => void,
) {
  let renderer: ReturnType<typeof garden> | undefined;
  let mode: Lighting = 'Auto',
    paused = true;
  let loading = false,
    disposed = false,
    failed = false;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let light = lighting(mode, new Date());
  let fade: { from: Light; to: Light; start: number } | undefined;
  let animation = 0,
    last = 0,
    sec = 0,
    dirty = true;
  const canopy = root.querySelector<HTMLElement>('.canopy')!;
  const blue = root.querySelector<HTMLElement>('.sky-blue')!;
  const rose = root.querySelector<HTMLElement>('.sky-rose')!;
  const amber = root.querySelector<HTMLElement>('.sky-amber')!;
  const day = root.querySelector<HTMLElement>('.sky-day')!;
  function fallback() {
    failed = true;
    renderer?.dispose();
    renderer = undefined;
    delete root.dataset.rendered;
    onAvailable(false);
    invalidate();
  }
  // Avoid even loading the shaders until the visitor requests motion.
  async function start() {
    if (renderer || loading || disposed || failed) return;
    if (!canRenderPlasma()) return fallback();
    loading = true;
    try {
      const { garden } = await import('./garden');
      if (disposed || paused || failed) return;
      renderer = garden(canvas);
      onAvailable(true);
      invalidate();
    } catch {
      if (!disposed) fallback();
    } finally {
      loading = false;
    }
  }
  function restored() {
    failed = false;
    onAvailable(true);
    if (!paused) void start();
  }
  function lost(event: Event) {
    event.preventDefault();
    fallback();
  }
  function illuminate(next: Light) {
    light = next;
    for (const [token, value] of Object.entries(light.surfaces)) {
      root.style.setProperty(token, value);
    }
    // Grade the complete scene, including Gyro, posters and the WebGL fallback.
    canopy.style.filter = light.midnight ? `grayscale(${light.midnight})` : '';
    // Composite the stills from top to bottom. A change of destination
    // mid-fade can leave more than two layers visible at once.
    let remaining = 1;
    function layer(el: HTMLElement, weight: number) {
      el.style.opacity = String(remaining > 1e-8 ? Math.min(1, weight / remaining) : 0);
      remaining -= weight;
    }
    layer(day, light.day);
    layer(amber, light.twilight);
    layer(rose, light.dawn);
    layer(blue, light.blue);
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
    now = Math.max(last, now);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (fade) {
      const next = reduce.matches ? fade.to : transition(fade.from, fade.to, now - fade.start);
      illuminate(next);
      if (next === fade.to) fade = undefined;
    }
    if (dirty) {
      dirty = false;
      const r = mark.getBoundingClientRect();
      const portrait = matchMedia('(max-aspect-ratio:4/5)').matches;
      // The stills were rendered with extra forest beyond the viewport.
      // Keep the pearl centred on the live ring anchor through reflow.
      const [width, height, diameter] = portrait
        ? ([800, 1360, 249.6] as const)
        : ([2880, 1560, 304] as const);
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      // On the longer download page the poster can fade into the garden
      // below the mark. Scaling it to cover would obscure the wordmark.
      const scale = root.dataset.downloads
        ? r.width / diameter
        : Math.max(
            r.width / diameter,
            (2 * Math.max(x, root.clientWidth - x)) / width,
            (2 * Math.max(y, root.clientHeight - y)) / height,
          );
      root.style.setProperty('--poster-width', width * scale + 'px');
      root.style.setProperty('--forest-end', y + (height * scale) / 2 + 'px');
      root.style.setProperty('--poster-x', x - (width * scale) / 2 + 'px');
      root.style.setProperty('--poster-y', y - (height * scale) / 2 + 'px');
      try {
        renderer?.resize(r);
      } catch {
        fallback();
      }
    }
    if (renderer) {
      if (!paused) sec += dt;
      try {
        renderer.draw(sec, light, paused);
        if (!root.dataset.rendered) root.dataset.rendered = 'yes';
      } catch {
        fallback();
      }
    }
    if (fade || (renderer && !paused)) queue();
    else last = 0;
  }
  function visibility() {
    cancelAnimationFrame(animation);
    animation = 0;
    last = 0;
    if (!document.hidden) {
      fade = undefined;
      illuminate(lighting(mode, new Date()));
    }
    invalidate();
  }
  const resize = new ResizeObserver(invalidate);
  // The CSS size can stay fixed when moving between standard and Retina displays.
  if (
    typeof ResizeObserverEntry !== 'undefined' &&
    'devicePixelContentBoxSize' in ResizeObserverEntry.prototype
  ) {
    resize.observe(canvas, { box: 'device-pixel-content-box' });
  }
  resize.observe(mark);
  resize.observe(root);
  if (mark.parentElement) resize.observe(mark.parentElement);
  window.addEventListener('resize', invalidate);
  root.addEventListener('scroll', invalidate);
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  document.addEventListener('visibilitychange', visibility);
  const timer = window.setInterval(() => {
    if (mode === 'Auto' && !fade && !document.hidden) {
      illuminate(lighting(mode, new Date()));
      queue();
    }
  }, 5000);
  return {
    update(next: Lighting, playback: 'poster' | 'paused' | 'playing', downloads: boolean) {
      const now = performance.now();
      paused = playback !== 'playing';
      if (playback === 'poster') {
        renderer?.dispose();
        renderer = undefined;
        delete root.dataset.rendered;
        fade = undefined;
        mode = next;
        illuminate(lighting(mode, new Date()));
      } else if (mode !== next) {
        // Start one display frame into the ease so the selection visibly
        // responds in this paint, even with the animation clock paused.
        fade = { from: light, to: lighting(next, new Date()), start: now - 1000 / 60 };
        mode = next;
      } else if (!fade) {
        illuminate(lighting(mode, new Date()));
      }
      if (!paused) void start();
      if (!downloads) root.scrollTop = 0;
      cancelAnimationFrame(animation);
      dirty = true;
      frame(now);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(animation);
      clearInterval(timer);
      resize.disconnect();
      window.removeEventListener('resize', invalidate);
      root.removeEventListener('scroll', invalidate);
      document.removeEventListener('visibilitychange', visibility);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      renderer?.dispose();
    },
  };
}
