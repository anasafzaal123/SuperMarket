export type GraphicsQuality = 'low' | 'medium' | 'high';
export type TimeOfDay = 'morning' | 'noon' | 'golden' | 'evening';

export interface QualityPreset {
  id: GraphicsQuality;
  label: string;
  description: string;
  pixelRatioCap: number;
  shadowMapSize: number;
  shadowsEnabled: boolean;
  envMapIntensity: number;
  anisotropyCap: number;
  exposureBoost: number;
  lodDistance: number;
  animCullDistance: number;
  maxTextureSize: number;
}

export const QUALITY_PRESETS: Record<GraphicsQuality, QualityPreset> = {
  low: {
    id: 'low',
    label: 'Low',
    description: 'Intel HD / Mobile · Maximum FPS',
    pixelRatioCap: 0.78,
    shadowMapSize: 512,
    shadowsEnabled: false,
    envMapIntensity: 0.55,
    anisotropyCap: 1,
    exposureBoost: 0.0,
    lodDistance: 9.5,
    animCullDistance: 11.0,
    maxTextureSize: 256,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    description: 'Balanced shadows & sharpness',
    pixelRatioCap: 1.0,
    shadowMapSize: 1024,
    shadowsEnabled: true,
    envMapIntensity: 0.82,
    anisotropyCap: 4,
    exposureBoost: 0.02,
    lodDistance: 16.0,
    animCullDistance: 18.0,
    maxTextureSize: 512,
  },
  high: {
    id: 'high',
    label: 'High',
    description: 'Full lighting & crisp shadows',
    pixelRatioCap: 1.75,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    envMapIntensity: 1.02,
    anisotropyCap: 8,
    exposureBoost: 0.04,
    lodDistance: 28.0,
    animCullDistance: 32.0,
    maxTextureSize: 1024,
  },
};

export interface TimeOfDayConfig {
  id: TimeOfDay;
  label: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  ceilingLightIntensity: number;
  ceilingStripEmissive: number;
  exposure: number;
  exteriorTint: number;
}

export const TIME_OF_DAY_CONFIGS: Record<TimeOfDay, TimeOfDayConfig> = {
  morning: {
    id: 'morning',
    label: 'Morning',
    skyTop: '#4e7eb8',
    skyHorizon: '#e2d7be',
    fogColor: 0xded9cf,
    fogDensity: 0.0042,
    sunColor: 0xffebd0,
    sunIntensity: 1.65,
    sunPosition: [-14, 15, 34],
    hemiSky: 0xaec9ec,
    hemiGround: 0x9c9282,
    hemiIntensity: 0.56,
    ceilingLightIntensity: 0.58,
    ceilingStripEmissive: 1.35,
    exposure: 0.96,
    exteriorTint: 0xffffff,
  },
  noon: {
    id: 'noon',
    label: 'Midday',
    skyTop: '#3e77bd',
    skyHorizon: '#d0e0ee',
    fogColor: 0xd6dfe7,
    fogDensity: 0.0038,
    sunColor: 0xfff6e8,
    sunIntensity: 1.85,
    sunPosition: [6, 24, 30],
    hemiSky: 0xc2dcfa,
    hemiGround: 0xa19b92,
    hemiIntensity: 0.62,
    ceilingLightIntensity: 0.54,
    ceilingStripEmissive: 1.25,
    exposure: 0.94,
    exteriorTint: 0xffffff,
  },
  golden: {
    id: 'golden',
    label: 'Golden Hour',
    skyTop: '#394f7a',
    skyHorizon: '#eba363',
    fogColor: 0xd9bc9f,
    fogDensity: 0.0048,
    sunColor: 0xffa652,
    sunIntensity: 1.9,
    sunPosition: [18, 9, 32],
    hemiSky: 0x93a8d1,
    hemiGround: 0x9e8164,
    hemiIntensity: 0.5,
    ceilingLightIntensity: 0.72,
    ceilingStripEmissive: 1.5,
    exposure: 0.98,
    exteriorTint: 0xffe4c4,
  },
  evening: {
    id: 'evening',
    label: 'Evening',
    skyTop: '#11192b',
    skyHorizon: '#28344b',
    fogColor: 0x1d2636,
    fogDensity: 0.0055,
    sunColor: 0x6f94cc,
    sunIntensity: 0.35,
    sunPosition: [-10, 12, 32],
    hemiSky: 0x4b6285,
    hemiGround: 0x4f463c,
    hemiIntensity: 0.44,
    ceilingLightIntensity: 0.98,
    ceilingStripEmissive: 1.95,
    exposure: 1.04,
    exteriorTint: 0x8ea2c2,
  },
};

export interface GraphicsSettings {
  quality: GraphicsQuality;
  timeOfDay: TimeOfDay;
  fov: number;
  headBob: boolean;
  muted: boolean;
}

/**
 * Automatically selects LOW on weak integrated GPUs (Intel HD 2000/3000/4000, software renderers),
 * low-RAM devices, low core counts, or mobile phones.
 */
export function detectRecommendedQuality(rendererString?: string): {
  quality: GraphicsQuality;
  reason: string;
} {
  try {
    const gpu = (rendererString ?? '').toLowerCase();
    const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : null;
    const isMobile = nav ? /android|iphone|ipad|ipod|mobile/i.test(nav.userAgent) : false;
    const mem = nav?.deviceMemory ?? 8;
    const cores = nav?.hardwareConcurrency ?? 8;

    const isWeakGpu = /intel.*hd|intel.*gma|swiftshader|llvmpipe|softpipe|software|basic render|mali-4|mali-t|adreno.*3|adreno.*4|adreno.*5/i.test(
      gpu
    );

    if (isWeakGpu || isMobile || mem <= 4 || cores <= 4) {
      return {
        quality: 'low',
        reason: isWeakGpu
          ? 'Integrated/low-end GPU detected'
          : isMobile
            ? 'Mobile device detected'
            : 'Low system memory detected',
      };
    }
    if (mem <= 6 || cores <= 6) {
      return { quality: 'medium', reason: 'Balanced hardware detected' };
    }
    return { quality: 'high', reason: 'Desktop GPU detected' };
  } catch {
    return { quality: 'medium', reason: 'Default balanced preset' };
  }
}

export const DEFAULT_GRAPHICS_SETTINGS: GraphicsSettings = {
  quality: 'medium',
  timeOfDay: 'morning',
  fov: 66,
  headBob: true,
  muted: false,
};
