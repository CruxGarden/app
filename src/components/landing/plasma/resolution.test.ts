import { describe, expect, it } from 'vitest';
import { sceneResolution } from './resolution';

describe('Plasma render resolution', () => {
  it('uses physical pixels at the same CSS size on two displays', () => {
    expect(sceneResolution(1440, 900, 1).screen).toEqual({ width: 1440, height: 900 });
    expect(sceneResolution(1440, 900, 2)).toEqual({
      screen: { width: 2880, height: 1800 },
      forest: { width: 1821, height: 1138 },
    });
  });
  it('keeps 4K edges while bounding the expensive flower pass', () => {
    expect(sceneResolution(3840, 2160, 1)).toEqual({
      screen: { width: 3840, height: 2160 },
      forest: { width: 1920, height: 1080 },
    });
    expect(sceneResolution(3840, 2160, 2)).toEqual(sceneResolution(3840, 2160, 1));
  });
  it('keeps portrait proportions and never allocates an empty attachment', () => {
    expect(sceneResolution(390, 844, 3).screen).toEqual({ width: 1170, height: 2532 });
    expect(sceneResolution(0, 0, 1).forest).toEqual({ width: 1, height: 1 });
    expect(sceneResolution(1, 12000, 2).screen).toEqual({ width: 1, height: 4096 });
  });
});
