// Spend the most pixels on the moving silhouette. The near flowers refresh at
// 24 Hz and the canopy is deliberately blurred by the lens in garden.frag.
export function sceneResolution(cssWidth: number, cssHeight: number, density: number) {
  const w = Math.max(1, cssWidth);
  const h = Math.max(1, cssHeight);
  function fit(pixels: number, longest: number) {
    const scale = Math.min(density, Math.sqrt(pixels / (w * h)), longest / Math.max(w, h));
    return {
      width: Math.max(1, Math.round(w * scale)),
      height: Math.max(1, Math.round(h * scale)),
    };
  }
  return { screen: fit(3840 * 2160, 4096), forest: fit(1920 * 1080, 2048) };
}
