export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED';
export type TimeOfDay = 'GOLDEN_HOUR' | 'MORNING' | 'NIGHT';
export type CameraMode = 'THIRD_PERSON' | 'FIRST_PERSON';
export type VehicleKind = 'rickshaw' | 'cng' | 'bus' | 'bike';

// Shared open-world geometry constants (used by 3D engine & interactive maps)
export const WORLD_BOUND = 285;
export const RIVER_CENTER_X = 76;
export const RIVER_HALF_W = 19;
export const BRIDGE_ZS = [-72, 0, 72] as const;
export const EAST_NS_ROADS = [116, 174, 232] as const;
export const EAST_EW_ROADS = [-140, -72, 0, 72, 140] as const;
export const AVENUE_COUNT = 7;

export interface LandmarkDef {
  id: string;
  nameBn: string;
  hintBn: string;
  x: number;
  z: number;
  radius: number;
}

export const LANDMARKS: LandmarkDef[] = [
  {
    id: 'satmatha',
    nameBn: 'সাতমাথা গোলচত্বর',
    hintBn: 'শহরের কেন্দ্রবিন্দু',
    x: 0,
    z: 0,
    radius: 17,
  },
  {
    id: 'tower',
    nameBn: 'সোনালি টাওয়ার',
    hintBn: 'উত্তর দিকের বড় ভবন',
    x: -16,
    z: -54,
    radius: 13,
  },
  {
    id: 'bazar',
    nameBn: 'বড় বাজার সড়ক',
    hintBn: 'পশ্চিমের ব্যস্ত বাজার',
    x: -66,
    z: -12,
    radius: 14,
  },
  {
    id: 'tea_stall',
    nameBn: 'সাতমাথা চায়ের টং',
    hintBn: 'দক্ষিণ ফুটপাতের আড্ডা',
    x: -12,
    z: 36,
    radius: 11,
  },
  {
    id: 'river_bridge',
    nameBn: 'করতোয়া সেতু',
    hintBn: 'মূল নদীর ওপর বড় সেতু',
    x: RIVER_CENTER_X,
    z: 0,
    radius: 15,
  },
  {
    id: 'river_ghat',
    nameBn: 'নদীর ঘাট',
    hintBn: 'নদীর পাড়ে সিঁড়িঘাট',
    x: 52,
    z: 28,
    radius: 12,
  },
  {
    id: 'park_corner',
    nameBn: 'বটতলা মোড়',
    hintBn: 'ছায়াঘেরা চত্বর',
    x: 25,
    z: 44,
    radius: 12,
  },
  {
    id: 'north_bridge',
    nameBn: 'উত্তর সেতু',
    hintBn: 'উত্তর প্রান্তের নদী সেতু',
    x: RIVER_CENTER_X,
    z: -72,
    radius: 15,
  },
  {
    id: 'south_bridge',
    nameBn: 'দক্ষিণ সেতু',
    hintBn: 'দক্ষিণ প্রান্তের নদী সেতু',
    x: RIVER_CENTER_X,
    z: 72,
    radius: 15,
  },
  {
    id: 'east_park',
    nameBn: 'ওপার সবুজ পার্ক',
    hintBn: 'নদীর পূর্ব পাড়ের উদ্যান',
    x: 145,
    z: 36,
    radius: 20,
  },
  {
    id: 'west_gate',
    nameBn: 'পশ্চিম বাস স্ট্যান্ড',
    hintBn: 'দূর পশ্চিমের সড়ক মোড়',
    x: -124,
    z: -44,
    radius: 16,
  },
  {
    id: 'south_plaza',
    nameBn: 'দক্ষিণ মার্কেট',
    hintBn: 'দক্ষিণ প্রান্তের বাজার এলাকা',
    x: -34,
    z: 128,
    radius: 16,
  },
  {
    id: 'east_plaza',
    nameBn: 'পূর্ব সিটি চত্বর',
    hintBn: 'পূর্ব শহরের প্রধান মোড়',
    x: 174,
    z: 0,
    radius: 18,
  },
  {
    id: 'east_tower',
    nameBn: 'করতোয়া টাওয়ার',
    hintBn: 'পূর্ব পাড়ের উঁচু ভবন',
    x: 232,
    z: -72,
    radius: 16,
  },
  {
    id: 'east_market',
    nameBn: 'নতুন বাজার মোড়',
    hintBn: 'পূর্ব দক্ষিণের ব্যস্ত বাজার',
    x: 174,
    z: 140,
    radius: 16,
  },
  {
    id: 'east_terminal',
    nameBn: 'পূর্ব বাস টার্মিনাল',
    hintBn: 'নতুন পূর্ব শহরের স্ট্যান্ড',
    x: 232,
    z: 72,
    radius: 16,
  },
];

export interface MinimapVehicleDot {
  x: number;
  z: number;
  kind: VehicleKind;
}

export interface ShoutBubble {
  x: number;
  y: number;
  text: string;
}

export interface HudSnapshot {
  state: GameState;
  timeOfDay: TimeOfDay;
  cameraMode: CameraMode;
  discoveredIds: string[];
  totalLandmarks: number;
  starsCollected: number;
  totalStars: number;
  nearbyLandmark: string | null;
  discoveryBanner: { id: number; title: string; subtitle: string } | null;
  shoutBubble: ShoutBubble | null;
  muted: boolean;
  isSprinting: boolean;
  nearbyVehicle: VehicleKind | null;
  drivingVehicle: VehicleKind | null;
  speedKmh: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  vehicleDots: MinimapVehicleDot[];
  fpsMode: 'full' | 'compat';
  webglError: boolean;
}

export interface PersistedProgress {
  discoveredIds: string[];
  starsCollected: number;
  muted: boolean;
  timeOfDay: TimeOfDay;
}

const STORAGE_KEY = 'satmatha_3d_openworld_v1';

export function loadProgress(): PersistedProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { discoveredIds: [], starsCollected: 0, muted: false, timeOfDay: 'GOLDEN_HOUR' };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedProgress>;
    const tod: TimeOfDay =
      parsed.timeOfDay === 'MORNING' || parsed.timeOfDay === 'NIGHT' ? parsed.timeOfDay : 'GOLDEN_HOUR';
    return {
      discoveredIds: Array.isArray(parsed.discoveredIds) ? parsed.discoveredIds : [],
      starsCollected:
        typeof parsed.starsCollected === 'number' && Number.isFinite(parsed.starsCollected)
          ? Math.max(0, Math.floor(parsed.starsCollected))
          : 0,
      muted: Boolean(parsed.muted),
      timeOfDay: tod,
    };
  } catch {
    return { discoveredIds: [], starsCollected: 0, muted: false, timeOfDay: 'GOLDEN_HOUR' };
  }
}

export function saveProgress(p: PersistedProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // Ignore storage quota errors
  }
}
