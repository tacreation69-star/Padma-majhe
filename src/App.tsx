import {
  ArrowUp,
  Bell,
  Camera,
  CarFront,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Gauge,
  LogOut,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  Moon,
  OctagonX,
  Pause,
  Play,
  RotateCcw,
  Star,
  Sun,
  Sunrise,
  Volume2,
  VolumeX,
  Waves,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MiniMap, WorldMapModal } from './components/CityMap';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SatmathaTitle } from './components/SatmathaTitle';
import { VirtualJoystick } from './components/VirtualJoystick';
import { SatmathaEngine } from './game/engine';
import { HudSnapshot, LANDMARKS, TimeOfDay, VehicleKind } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  state: 'TITLE_MENU',
  timeOfDay: 'GOLDEN_HOUR',
  cameraMode: 'THIRD_PERSON',
  discoveredIds: [],
  totalLandmarks: LANDMARKS.length,
  starsCollected: 0,
  totalStars: 30,
  nearbyLandmark: null,
  discoveryBanner: null,
  shoutBubble: null,
  muted: false,
  isSprinting: false,
  nearbyVehicle: null,
  drivingVehicle: null,
  speedKmh: 0,
  playerX: 0,
  playerZ: 30.8,
  playerYaw: 0,
  vehicleDots: [],
  fpsMode: 'full',
  webglError: false,
};

const VEHICLE_NAMES: Record<VehicleKind, string> = {
  rickshaw: 'রিকশা',
  cng: 'সিএনজি',
  bus: 'বাস (হিনো)',
  bike: 'বাইক (R15)',
};

const TIME_OPTIONS: { value: TimeOfDay; label: string; short: string; Icon: typeof Sun }[] = [
  { value: 'MORNING', label: 'সকাল', short: 'সকাল', Icon: Sun },
  { value: 'GOLDEN_HOUR', label: 'সোনালি বিকাল', short: 'বিকাল', Icon: Sunrise },
  { value: 'NIGHT', label: 'রাত', short: 'রাত', Icon: Moon },
];

const NEXT_TIME: Record<TimeOfDay, TimeOfDay> = {
  GOLDEN_HOUR: 'NIGHT',
  NIGHT: 'MORNING',
  MORNING: 'GOLDEN_HOUR',
};

function toBnDigits(n: number): string {
  const digits = '০১২৩৪৫৬৭৮৯';
  return String(n).replace(/\d/g, (d) => digits[Number(d)]);
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SatmathaEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [isTouch, setIsTouch] = useState(false);
  const [isPortrait, setIsPortrait] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    setIsTouch(
      typeof window !== 'undefined' &&
        (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window)
    );
    const updateOrient = () => setIsPortrait(window.innerHeight > window.innerWidth);
    updateOrient();
    window.addEventListener('resize', updateOrient);
    window.addEventListener('orientationchange', updateOrient);
    return () => {
      window.removeEventListener('resize', updateOrient);
      window.removeEventListener('orientationchange', updateOrient);
    };
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' && !e.repeat && hud.state === 'PLAYING') {
        setShowMap((prev) => !prev);
      } else if (e.code === 'Escape' && showMap) {
        setShowMap(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.state, showMap]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new SatmathaEngine(el, setHud);
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const enterLandscapeFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
      const orient = screen.orientation as unknown as { lock?: (mode: string) => Promise<void> };
      if (orient && typeof orient.lock === 'function') {
        await orient.lock('landscape').catch(() => {});
      }
    } catch {
      // Ignore if fullscreen or orientation lock is blocked by browser sandbox
    }
  }, []);

  const toggleLandscapeFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await enterLandscapeFullscreen();
      } else {
        const orient = screen.orientation as unknown as { unlock?: () => void };
        orient?.unlock?.();
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if fullscreen or orientation lock is unsupported by browser
    }
  }, [enterLandscapeFullscreen]);

  const handleStartGame = useCallback(() => {
    void enterLandscapeFullscreen();
    engineRef.current?.startGame();
  }, [enterLandscapeFullscreen]);

  const handleJoystickMove = useCallback((x: number, y: number) => {
    engineRef.current?.setJoystick(x, y);
  }, []);

  const handleSprintStart = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    engineRef.current?.setSprintTouch(true);
  }, []);

  const handleSprintEnd = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    engineRef.current?.setSprintTouch(false);
  }, []);

  const handleSteerLeft = useCallback((active: boolean) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    engineRef.current?.setSteerLeft(active);
  }, []);

  const handleSteerRight = useCallback((active: boolean) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    engineRef.current?.setSteerRight(active);
  }, []);

  const handleGas = useCallback((active: boolean) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    engineRef.current?.setGas(active);
  }, []);

  const handleBrake = useCallback((active: boolean) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    engineRef.current?.setBrake(active);
  }, []);

  const handleHandbrake = useCallback((active: boolean) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    engineRef.current?.setHandbrake(active);
  }, []);

  const handleJump = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    engineRef.current?.triggerJump();
  }, []);

  const handleBell = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    engineRef.current?.ringBell();
  }, []);

  const handleVehicleToggle = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    engineRef.current?.enterOrExitVehicle();
  }, []);

  const handleFastTravel = useCallback((x: number, z: number) => {
    engineRef.current?.teleportTo(x, z);
  }, []);

  const currentTimeOption =
    TIME_OPTIONS.find((t) => t.value === hud.timeOfDay) ?? TIME_OPTIONS[1];
  const TimeIcon = currentTimeOption.Icon;

  const discoveredSet = new Set(hud.discoveredIds);

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#0d131d] text-[#f1f5f9]">
      {/* Isolated WebGL canvas host */}
      <div
        ref={mountRef}
        className="w-full h-full touch-none"
        aria-label="সাতমাথা ৩ডি ওপেন ওয়ার্ল্ড"
      />

      {/* WebGL Error Fallback */}
      {hud.webglError && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0d131d] p-6 text-center">
          <div className="max-w-sm rounded-2xl border border-[#38bdf8]/40 bg-[#131c2b] p-6">
            <h2 className="font-display text-2xl font-bold text-[#7dd3fc]">
              ৩ডি গ্রাফিক্স চালু করা যায়নি
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              এই ব্রাউজার বা ডিভাইসে WebGL বন্ধ রয়েছে। অনুগ্রহ করে হার্ডওয়্যার অ্যাক্সিলারেশন চালু
              করে আবার চেষ্টা করুন।
            </p>
          </div>
        </div>
      )}

      {/* TITLE SCREEN over live orbiting 3D Satmatha (Portrait & Landscape safe!) */}
      {!hud.webglError && hud.state === 'TITLE_MENU' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 sm:p-5 [@media(max-height:500px)]:p-3 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(6,10,18,0.68) 0%, rgba(6,10,18,0.08) 38%, rgba(6,10,18,0.08) 62%, rgba(6,10,18,0.78) 100%)',
            }}
          />

          {/* Top Bar */}
          <div className="relative flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 rounded-xl border border-[#38bdf8]/35 bg-[#0d131d]/82 px-3 py-1.5 text-sm font-semibold text-[#f1f5f9] tabular-nums shadow-[0_6px_16px_rgba(2,6,23,0.45)]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#38bdf8]" />
                {toBnDigits(hud.discoveredIds.length)}/{toBnDigits(hud.totalLandmarks)}
              </span>
              <span className="h-3.5 w-px bg-slate-600/70" />
              <span className="inline-flex items-center gap-1.5">
                <Star className="h-4 w-4 text-[#fbbf24]" />
                {toBnDigits(hud.starsCollected)}
              </span>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5">
              <PWAInstallButton />
              <button
                type="button"
                onClick={toggleLandscapeFullscreen}
                aria-label="ফুলস্ক্রিন ল্যান্ডস্কেপ"
                title="ফুলস্ক্রিন / পাতাল মোড"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#38bdf8]/40 bg-[#0d131d]/85 text-[#e0f2fe] active:scale-95 transition-transform"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                aria-label={hud.muted ? 'শব্দ চালু করুন' : 'শব্দ বন্ধ করুন'}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#38bdf8]/40 bg-[#0d131d]/85 text-[#e0f2fe] active:scale-95 transition-transform"
              >
                {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Center Title Lockup */}
          <div className="relative -mt-4 [@media(max-height:500px)]:-mt-2 flex flex-col items-center">
            <SatmathaTitle />
          </div>

          {/* Bottom CTA & Time-of-Day Switch */}
          <div className="relative flex flex-col items-center gap-3 [@media(max-height:500px)]:gap-2">
            <button
              type="button"
              onClick={handleStartGame}
              className="pointer-events-auto inline-flex min-h-[52px] [@media(max-height:500px)]:min-h-[44px] min-w-[210px] items-center justify-center gap-2.5 rounded-2xl border-2 border-[#bae6fd]/90 bg-[#0284c7] px-8 py-2.5 font-display text-xl font-extrabold text-white shadow-[0_10px_28px_rgba(2,132,199,0.42)] active:scale-95 transition-transform hover:bg-[#0ea5e9]"
            >
              <Play className="h-5 w-5 fill-current" />
              খেলা শুরু
            </button>

            <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-[#38bdf8]/30 bg-[#0d131d]/88 p-1">
              {TIME_OPTIONS.map(({ value, label, Icon }) => {
                const active = hud.timeOfDay === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => engineRef.current?.setTimeOfDay(value)}
                    className={`flex min-h-[36px] [@media(max-height:500px)]:min-h-[32px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#0ea5e9] text-[#04101a]'
                        : 'text-slate-200 hover:bg-slate-800/80'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                );
              })}
            </div>

            <p className="text-center text-xs [@media(max-height:500px)]:hidden font-medium text-slate-200/90 drop-shadow-[0_1px_4px_rgba(2,6,23,0.9)]">
              {isTouch
                ? 'GTA স্টাইল: বামে স্টিয়ারিং/জয়স্টিক · ডানে গ্যাস, ব্রেক, হ্যান্ডব্রেক · স্ক্রিন ঘোরান'
                : 'WASD চালান/হাঁটুন · Space হ্যান্ডব্রেক/লাফ · E/F গাড়ি · Shift স্পিড · M ম্যাপ'}
            </p>
          </div>
        </div>
      )}

      {/* ACTIVE PLAY HUD (Portrait & Landscape optimized!) */}
      {!hud.webglError && hud.state === 'PLAYING' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 [@media(max-height:500px)]:p-2 pt-[max(0.65rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]">
          {/* Top Row */}
          <div className="flex items-start justify-between gap-2">
            {/* Top-Left MiniMap + Compact Counters (stacked vertically on narrow portrait so Pause never clips!) */}
            <div className="flex flex-col sm:flex-row items-start gap-1.5 sm:gap-2 shrink-0">
              <MiniMap
                playerX={hud.playerX}
                playerZ={hud.playerZ}
                playerYaw={hud.playerYaw}
                discoveredIds={hud.discoveredIds}
                vehicleDots={hud.vehicleDots}
                onOpenFullMap={() => setShowMap(true)}
              />

              <div className="flex flex-col gap-1">
                <div className="flex w-fit items-center gap-1.5 sm:gap-2 rounded-xl border border-[#38bdf8]/40 bg-[#0d131d]/88 px-2 py-1 sm:px-2.5 sm:py-1.5 text-[11px] sm:text-xs font-bold tabular-nums shadow-[0_4px_14px_rgba(2,6,23,0.45)]">
                  <span className="inline-flex items-center gap-1 text-[#7dd3fc]">
                    <MapPin className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#38bdf8]" />
                    {toBnDigits(hud.discoveredIds.length)}/{toBnDigits(hud.totalLandmarks)}
                  </span>
                  <span className="h-3 w-px bg-slate-600/80" />
                  <span className="inline-flex items-center gap-1 text-[#f1f5f9]">
                    <Star className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#fbbf24]" />
                    {toBnDigits(hud.starsCollected)}
                  </span>
                </div>

                {hud.drivingVehicle && (
                  <div className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-[#38bdf8]/55 bg-[#092030]/92 px-2 py-1 sm:px-2.5 text-[10px] sm:text-[11px] font-bold text-[#e0f2fe] tabular-nums shadow-[0_4px_14px_rgba(2,6,23,0.5)]">
                    <Gauge className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#38bdf8]" />
                    <span>{VEHICLE_NAMES[hud.drivingVehicle]}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-[#34d399]">{toBnDigits(hud.speedKmh)} কিমি/ঘ</span>
                  </div>
                )}

                {!hud.drivingVehicle && hud.nearbyLandmark && (
                  <div className="inline-flex w-fit items-center gap-1 rounded-lg bg-[#0d131d]/88 px-2 py-0.5 text-[10px] font-semibold text-[#7dd3fc] border border-[#38bdf8]/35">
                    <Compass className="h-3 w-3 text-[#38bdf8]" />
                    {hud.nearbyLandmark}
                  </div>
                )}
              </div>
            </div>

            {/* Top-Right Single Non-Wrapping Controls Row */}
            <div className="pointer-events-auto flex flex-nowrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowMap(true)}
                aria-label="ম্যাপ দেখুন"
                title="ম্যাপ"
                className="flex h-9 w-9 sm:w-auto sm:px-2.5 items-center justify-center gap-1 rounded-xl border border-[#38bdf8]/50 bg-[#0d131d]/88 text-xs font-bold text-[#7dd3fc] active:scale-95 transition-transform"
              >
                <MapIcon className="h-4 w-4" />
                <span className="hidden sm:inline">ম্যাপ</span>
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.setTimeOfDay(NEXT_TIME[hud.timeOfDay])}
                aria-label={`সময় বদলান: ${currentTimeOption.label}`}
                title={currentTimeOption.label}
                className="flex h-9 w-9 sm:w-auto sm:px-2.5 items-center justify-center gap-1 rounded-xl border border-slate-600/75 bg-[#0d131d]/88 text-xs font-bold text-[#fbbf24] active:scale-95 transition-transform"
              >
                <TimeIcon className="h-4 w-4" />
                <span className="hidden sm:inline">{currentTimeOption.short}</span>
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.toggleCamera()}
                aria-label="ক্যামেরা বদলান"
                title="ক্যামেরা"
                className="flex h-9 items-center justify-center gap-1 rounded-xl border border-slate-600/75 bg-[#0d131d]/88 px-2.5 text-[11px] font-bold text-[#f1f5f9] active:scale-95 transition-transform"
              >
                <Camera className="h-3.5 w-3.5 text-[#38bdf8]" />
                <span>{hud.cameraMode === 'THIRD_PERSON' ? '৩য়' : '১ম'}</span>
              </button>

              <button
                type="button"
                onClick={toggleLandscapeFullscreen}
                aria-label="ফুলস্ক্রিন পাতাল মোড"
                title="ফুলস্ক্রিন / পাতাল মোড"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-600/75 bg-[#0d131d]/88 text-[#f1f5f9] active:scale-95 transition-transform"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                aria-label="বিরতি"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#f43f5e]/55 bg-[#1e1018]/92 text-[#fda4af] active:scale-95 transition-transform"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Subtle non-blocking Landscape Fullscreen chip on portrait touch phones */}
          {isTouch && isPortrait && !isFullscreen && (
            <button
              type="button"
              onClick={enterLandscapeFullscreen}
              className="pointer-events-auto absolute left-1/2 top-16 z-30 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-xl border border-[#38bdf8]/65 bg-[#0d131d]/92 px-3.5 py-1.5 text-[11px] font-bold text-[#7dd3fc] shadow-[0_6px_18px_rgba(2,6,23,0.55)] active:scale-95 transition-transform"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              পাতাল ফুলস্ক্রিন করুন
            </button>
          )}

          {/* Floating Landmark Discovery Banner */}
          {hud.discoveryBanner && (
            <div
              key={hud.discoveryBanner.id}
              className="animate-banner-float absolute left-1/2 top-24 [@media(max-height:500px)]:top-12 z-30 flex flex-col items-center rounded-2xl border border-[#38bdf8]/60 bg-[#0d131d]/94 px-5 py-2 text-center shadow-[0_10px_28px_rgba(2,6,23,0.58)]"
            >
              <span className="font-display text-base sm:text-lg font-extrabold text-[#7dd3fc]">
                {hud.discoveryBanner.title}
              </span>
              <span className="text-[11px] font-medium text-slate-200">
                {hud.discoveryBanner.subtitle}
              </span>
            </div>
          )}

          {/* Floating Carjack Speech Bubble (Zero backdrop-blur for silky mobile WebGL!) */}
          {hud.shoutBubble && (
            <div
              className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-full"
              style={{
                left: `${hud.shoutBubble.x}%`,
                top: `${hud.shoutBubble.y}%`,
              }}
            >
              <div className="relative whitespace-nowrap rounded-2xl border-2 border-[#f43f5e] bg-[#fff7ed] px-3.5 py-1.5 text-sm sm:text-base font-extrabold text-[#881337] shadow-[0_8px_20px_rgba(2,6,23,0.55)]">
                {hud.shoutBubble.text}
                <span className="absolute left-1/2 -bottom-[7px] h-3 w-3 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-[#f43f5e] bg-[#fff7ed]" />
              </div>
            </div>
          )}

          {/* Bottom Controls Row: Authentic GTA 5 Driving Pedals OR On-Foot Action Cluster */}
          {hud.drivingVehicle ? (
            <div className="flex items-end justify-between gap-2 [@media(max-height:500px)]:pb-0.5">
              {/* GTA 5 Left Steering Buttons (Left / Right) */}
              <div className="pointer-events-auto flex items-end gap-2 sm:gap-3">
                <button
                  type="button"
                  onPointerDown={handleSteerLeft(true)}
                  onPointerUp={handleSteerLeft(false)}
                  onPointerCancel={handleSteerLeft(false)}
                  onPointerLeave={handleSteerLeft(false)}
                  aria-label="বামে ঘোরান"
                  className="flex h-16 w-16 sm:h-[72px] sm:w-[72px] [@media(max-height:500px)]:h-14 [@media(max-height:500px)]:w-14 items-center justify-center rounded-2xl border-2 border-[#38bdf8]/55 bg-[#0d131d]/84 text-[#e0f2fe] shadow-[0_6px_18px_rgba(2,6,23,0.5)] active:scale-95 active:border-[#bae6fd] active:bg-[#0ea5e9] active:text-[#04101a] transition-all touch-none"
                >
                  <ChevronLeft className="h-9 w-9 stroke-[2.6]" />
                </button>
                <button
                  type="button"
                  onPointerDown={handleSteerRight(true)}
                  onPointerUp={handleSteerRight(false)}
                  onPointerCancel={handleSteerRight(false)}
                  onPointerLeave={handleSteerRight(false)}
                  aria-label="ডানে ঘোরান"
                  className="flex h-16 w-16 sm:h-[72px] sm:w-[72px] [@media(max-height:500px)]:h-14 [@media(max-height:500px)]:w-14 items-center justify-center rounded-2xl border-2 border-[#38bdf8]/55 bg-[#0d131d]/84 text-[#e0f2fe] shadow-[0_6px_18px_rgba(2,6,23,0.5)] active:scale-95 active:border-[#bae6fd] active:bg-[#0ea5e9] active:text-[#04101a] transition-all touch-none"
                >
                  <ChevronRight className="h-9 w-9 stroke-[2.6]" />
                </button>
              </div>

              {/* GTA 5 Right Pedals & Utility Buttons */}
              <div className="pointer-events-auto flex flex-col items-end gap-2">
                {/* Secondary Driving Row: Exit, Horn/Bell, Turbo/Boost */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onPointerDown={handleVehicleToggle}
                    aria-label="গাড়ি থেকে নামুন"
                    className="flex h-11 min-w-[60px] items-center justify-center gap-1 rounded-xl border-2 border-[#fda4af]/80 bg-[#be123c] px-2.5 text-[11px] font-bold text-white shadow-[0_4px_14px_rgba(2,6,23,0.48)] active:scale-95 transition-transform"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>নামুন</span>
                  </button>

                  <button
                    type="button"
                    onPointerDown={handleBell}
                    aria-label={hud.drivingVehicle !== 'rickshaw' ? 'হর্ন বাজান' : 'ঘণ্টা বাজান'}
                    className="flex h-11 w-11 flex-col items-center justify-center rounded-xl border-2 border-[#38bdf8]/55 bg-[#0d131d]/88 text-[#7dd3fc] active:scale-90 transition-transform"
                  >
                    <Bell className="h-4 w-4" />
                    <span className="text-[8px] font-bold leading-none mt-0.5">
                      {hud.drivingVehicle !== 'rickshaw' ? 'হর্ন' : 'ঘণ্টা'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onPointerDown={handleSprintStart}
                    onPointerUp={handleSprintEnd}
                    onPointerCancel={handleSprintEnd}
                    onPointerLeave={handleSprintEnd}
                    aria-label="স্পিড বুস্ট"
                    className={`flex h-11 w-11 flex-col items-center justify-center rounded-xl border-2 active:scale-90 transition-transform touch-none ${
                      hud.isSprinting
                        ? 'border-[#fef3c7] bg-[#f59e0b] text-[#0f172a]'
                        : 'border-[#fbbf24]/60 bg-[#0d131d]/88 text-[#fbbf24]'
                    }`}
                  >
                    <Zap className="h-4 w-4" />
                    <span className="text-[8px] font-bold leading-none mt-0.5">স্পিড</span>
                  </button>
                </div>

                {/* Primary Pedals Row: Handbrake, Brake/Reverse, Tall Gas Pedal */}
                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    onPointerDown={handleHandbrake(true)}
                    onPointerUp={handleHandbrake(false)}
                    onPointerCancel={handleHandbrake(false)}
                    onPointerLeave={handleHandbrake(false)}
                    aria-label="হ্যান্ডব্রেক"
                    className="flex h-12 w-12 [@media(max-height:500px)]:h-11 [@media(max-height:500px)]:w-11 flex-col items-center justify-center rounded-xl border-2 border-[#fbbf24]/65 bg-[#0d131d]/88 text-[#fbbf24] active:scale-90 active:bg-[#f59e0b] active:text-[#0f172a] transition-all touch-none"
                  >
                    <OctagonX className="h-4 w-4" />
                    <span className="text-[7px] font-bold leading-none mt-0.5">ড্রিফট</span>
                  </button>

                  <button
                    type="button"
                    onPointerDown={handleBrake(true)}
                    onPointerUp={handleBrake(false)}
                    onPointerCancel={handleBrake(false)}
                    onPointerLeave={handleBrake(false)}
                    aria-label="ব্রেক বা পেছনে যান"
                    className="flex h-14 w-14 sm:h-16 sm:w-16 [@media(max-height:500px)]:h-12 [@media(max-height:500px)]:w-14 flex-col items-center justify-center rounded-2xl border-2 border-[#fda4af]/80 bg-[#9f1239]/92 text-[#fff1f2] shadow-[0_6px_16px_rgba(2,6,23,0.48)] active:scale-95 active:bg-[#e11d48] transition-all touch-none"
                  >
                    <span className="text-xs font-extrabold leading-none">ব্রেক</span>
                    <span className="text-[9px] font-semibold opacity-85 leading-tight">রিভার্স</span>
                  </button>

                  <button
                    type="button"
                    onPointerDown={handleGas(true)}
                    onPointerUp={handleGas(false)}
                    onPointerCancel={handleGas(false)}
                    onPointerLeave={handleGas(false)}
                    aria-label="গ্যাস বা সামনে চালান"
                    className="flex h-20 w-16 sm:h-24 sm:w-[72px] [@media(max-height:500px)]:h-[72px] [@media(max-height:500px)]:w-16 flex-col items-center justify-center rounded-2xl border-2 border-[#6ee7b7]/85 bg-[#059669]/92 text-white shadow-[0_6px_18px_rgba(2,6,23,0.5)] active:scale-95 active:bg-[#10b981] transition-all touch-none"
                  >
                    <ArrowUp className="h-6 w-6 stroke-[2.8]" />
                    <span className="text-xs font-extrabold leading-tight">গ্যাস</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-end justify-between gap-3">
              <VirtualJoystick onMove={handleJoystickMove} />

              {/* GTA 5 On-Foot Right Action Cluster */}
              <div className="pointer-events-auto flex items-end gap-2">
                {hud.nearbyVehicle && (
                  <button
                    type="button"
                    onPointerDown={handleVehicleToggle}
                    aria-label="গাড়িতে উঠুন"
                    className="flex h-14 sm:h-16 min-w-[68px] flex-col items-center justify-center rounded-2xl border-2 border-[#bae6fd]/90 bg-[#0284c7] px-2.5 text-white shadow-[0_8px_20px_rgba(2,132,199,0.45)] active:scale-95 transition-transform"
                  >
                    <CarFront className="h-5 w-5" />
                    <span className="text-[10px] font-bold leading-tight mt-0.5 whitespace-nowrap">
                      {VEHICLE_NAMES[hud.nearbyVehicle]}
                    </span>
                    <span className="text-[9px] font-semibold leading-none opacity-90">উঠুন</span>
                  </button>
                )}

                <button
                  type="button"
                  onPointerDown={handleBell}
                  aria-label="রিকশার ঘণ্টা বাজান"
                  className="flex h-11 w-11 sm:h-12 sm:w-12 flex-col items-center justify-center rounded-xl border-2 border-[#38bdf8]/50 bg-[#0d131d]/88 text-[#7dd3fc] active:scale-90 transition-transform"
                >
                  <Bell className="h-4 w-4 sm:h-5 sm:w-5" />
                  <span className="text-[9px] font-bold leading-none mt-0.5">ঘণ্টা</span>
                </button>

                <div className="flex flex-col items-end gap-2">
                  <button
                    type="button"
                    onPointerDown={handleJump}
                    aria-label="লাফ দিন"
                    className="flex h-12 w-12 sm:h-14 sm:w-14 flex-col items-center justify-center rounded-xl border-2 border-slate-400/60 bg-[#0d131d]/88 text-[#f1f5f9] active:scale-90 active:bg-[#1e293b] transition-transform"
                  >
                    <ArrowUp className="h-4 w-4 sm:h-5 sm:w-5" />
                    <span className="text-[10px] font-bold leading-none">লাফ</span>
                  </button>

                  <button
                    type="button"
                    onPointerDown={handleSprintStart}
                    onPointerUp={handleSprintEnd}
                    onPointerCancel={handleSprintEnd}
                    onPointerLeave={handleSprintEnd}
                    aria-label="দৌড়ান"
                    className={`flex h-14 w-14 sm:h-16 sm:w-16 flex-col items-center justify-center rounded-2xl border-2 transition-transform active:scale-95 touch-none ${
                      hud.isSprinting
                        ? 'border-[#fef3c7] bg-[#f59e0b] text-[#0f172a]'
                        : 'border-[#fbbf24]/65 bg-[#0d131d]/88 text-[#fbbf24]'
                    }`}
                  >
                    <Zap className="h-5 w-5" />
                    <span className="text-[10px] sm:text-[11px] font-bold leading-tight">দৌড়</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* FULLSCREEN INTERACTIVE WORLD MAP MODAL */}
      {!hud.webglError && hud.state === 'PLAYING' && showMap && (
        <WorldMapModal
          playerX={hud.playerX}
          playerZ={hud.playerZ}
          playerYaw={hud.playerYaw}
          discoveredIds={hud.discoveredIds}
          vehicleDots={hud.vehicleDots}
          onFastTravel={handleFastTravel}
          onClose={() => setShowMap(false)}
        />
      )}

      {/* PAUSE MODAL */}
      {!hud.webglError && hud.state === 'PAUSED' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060a12]/78 p-4">
          <div className="animate-modal-enter max-h-[92dvh] w-full max-w-md flex flex-col overflow-hidden rounded-2xl border border-[#38bdf8]/40 bg-[#0d131d] p-4 sm:p-5 shadow-[0_20px_50px_rgba(2,6,23,0.72)]">
            <div className="flex items-center justify-between border-b border-slate-700/70 pb-3 shrink-0">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-[#e0f2fe]">
                  খেলা বিরতি
                </h2>
                <p className="text-xs font-medium text-slate-400 tabular-nums">
                  আবিষ্কৃত স্থান {toBnDigits(hud.discoveredIds.length)}/{toBnDigits(hud.totalLandmarks)} · তারা {toBnDigits(hud.starsCollected)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                aria-label={hud.muted ? 'শব্দ চালু করুন' : 'শব্দ বন্ধ করুন'}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-600/80 bg-[#1e293b] text-[#f1f5f9]"
              >
                {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>

            <div className="mt-3 min-h-0 flex-1 overflow-y-auto pr-1 space-y-1.5">
              {LANDMARKS.map((lm) => {
                const found = discoveredSet.has(lm.id);
                return (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => {
                      engineRef.current?.teleportTo(lm.x, lm.z);
                      engineRef.current?.togglePause();
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left border ${
                      found
                        ? 'border-[#38bdf8]/45 bg-[#12263a]'
                        : 'border-slate-700/70 bg-[#151e2e]'
                    }`}
                  >
                    <div>
                      <div className={`text-sm font-bold ${found ? 'text-[#7dd3fc]' : 'text-slate-100'}`}>
                        {lm.nameBn}
                      </div>
                      <div className="text-xs text-slate-400">{lm.hintBn}</div>
                    </div>
                    {found ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-[#38bdf8]" />
                    ) : (
                      <MapPin className="h-4 w-4 shrink-0 text-slate-500" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.teleportToSatmatha();
                  engineRef.current?.togglePause();
                }}
                className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-600/80 bg-[#162032] text-xs font-bold text-[#f1f5f9] active:scale-95 transition-transform"
              >
                <Compass className="h-4 w-4 text-[#38bdf8]" />
                সাতমাথায় যান
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.teleportToBridge();
                  engineRef.current?.togglePause();
                }}
                className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-600/80 bg-[#162032] text-xs font-bold text-[#34d399] active:scale-95 transition-transform"
              >
                <Waves className="h-4 w-4" />
                করতোয়া সেতুতে যান
              </button>
            </div>

            <div className="mt-3 flex flex-col gap-2 shrink-0">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0284c7] font-display text-lg font-extrabold text-white hover:bg-[#0ea5e9] active:scale-95 transition-transform"
              >
                <Play className="h-4 w-4 fill-current" />
                চালিয়ে যান
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl border border-slate-600/80 bg-transparent text-sm font-semibold text-slate-300 hover:bg-slate-800/80 active:scale-95 transition-transform"
              >
                <RotateCcw className="h-4 w-4" />
                শিরোনামে ফিরুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
