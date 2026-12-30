import { CheckCircle2, MapPin, Navigation, X } from 'lucide-react';
import {
  AVENUE_COUNT,
  BRIDGE_ZS,
  EAST_EW_ROADS,
  EAST_NS_ROADS,
  LANDMARKS,
  MinimapVehicleDot,
  RIVER_CENTER_X,
  RIVER_HALF_W,
  WORLD_BOUND,
} from '../game/types';

interface MiniMapProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  discoveredIds: string[];
  vehicleDots: MinimapVehicleDot[];
  onOpenFullMap: () => void;
}

const WORLD_SPAN = WORLD_BOUND * 2;
const VIEW_SIZE = 240;

function wxToMap(x: number): number {
  return ((x + WORLD_BOUND) / WORLD_SPAN) * VIEW_SIZE;
}

function wzToMap(z: number): number {
  return ((z + WORLD_BOUND) / WORLD_SPAN) * VIEW_SIZE;
}

function roadColor(kind: MinimapVehicleDot['kind']): string {
  if (kind === 'cng') return '#10b981';
  if (kind === 'bus') return '#94a3b8';
  if (kind === 'bike') return '#38bdf8';
  return '#f43f5e';
}

function MapSvgContent({
  playerX,
  playerZ,
  playerYaw,
  discoveredIds,
  vehicleDots,
  showLabels,
  onSelectLandmark,
}: {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  discoveredIds: string[];
  vehicleDots: MinimapVehicleDot[];
  showLabels: boolean;
  onSelectLandmark?: (x: number, z: number) => void;
}) {
  const discovered = new Set(discoveredIds);
  const cx = wxToMap(0);
  const cz = wzToMap(0);
  const px = wxToMap(playerX);
  const pz = wzToMap(playerZ);
  // Convert Three.js yaw (0 = -Z up on map) to SVG clockwise degrees
  const headingDeg = (-playerYaw * 180) / Math.PI;

  return (
    <>
      {/* Ground city fill */}
      <rect x="0" y="0" width={VIEW_SIZE} height={VIEW_SIZE} fill="#0f172a" />

      {/* East-Bank Green Park (bounded cleanly inside x=116..174, z=0..72 block) */}
      <rect
        x={wxToMap(123)}
        y={wzToMap(8)}
        width={(44 / WORLD_SPAN) * VIEW_SIZE}
        height={(56 / WORLD_SPAN) * VIEW_SIZE}
        rx="4"
        fill="#14532d"
        opacity="0.94"
      />

      {/* Seven Radiating Avenues (East Ave 0,1,6 capped strictly before Karatoya river!) */}
      {Array.from({ length: AVENUE_COUNT }).map((_, i) => {
        const a = (i * Math.PI * 2) / AVENUE_COUNT;
        const cosA = Math.cos(a);
        const maxD = cosA > 0.12 ? Math.min(186, (RIVER_CENTER_X - RIVER_HALF_W - 2) / cosA) : 186;
        const ex = wxToMap(Math.cos(a) * maxD);
        const ez = wzToMap(Math.sin(a) * maxD);
        return (
          <line
            key={i}
            x1={cx}
            y1={cz}
            x2={ex}
            y2={ez}
            stroke="#59555e"
            strokeWidth={showLabels ? 4.4 : 3.6}
            strokeLinecap="round"
          />
        );
      })}

      {/* East-Bank North-South Boulevards */}
      {EAST_NS_ROADS.map((rx) => (
        <line
          key={`ens-${rx}`}
          x1={wxToMap(rx)}
          y1={wzToMap(-210)}
          x2={wxToMap(rx)}
          y2={wzToMap(210)}
          stroke="#59555e"
          strokeWidth={showLabels ? 4.2 : 3.2}
          strokeLinecap="round"
        />
      ))}

      {/* East-Bank East-West Cross Streets + Bridge Connectors */}
      {EAST_EW_ROADS.map((rz) => {
        const isBridgeRoad = (BRIDGE_ZS as readonly number[]).includes(rz);
        return (
          <line
            key={`eew-${rz}`}
            x1={wxToMap(isBridgeRoad ? RIVER_CENTER_X - RIVER_HALF_W - 24 : RIVER_CENTER_X + RIVER_HALF_W)}
            y1={wzToMap(rz)}
            x2={wxToMap(262)}
            y2={wzToMap(rz)}
            stroke="#59555e"
            strokeWidth={showLabels ? 4.2 : 3.2}
            strokeLinecap="round"
          />
        );
      })}

      {/* Central Satmatha Roundabout */}
      <circle cx={cx} cy={cz} r={(24 / WORLD_SPAN) * VIEW_SIZE} fill="#0f172a" stroke="#64748b" strokeWidth="5" />
      <circle cx={cx} cy={cz} r={(13 / WORLD_SPAN) * VIEW_SIZE} fill="#15803d" />
      <circle cx={cx} cy={cz} r={(4 / WORLD_SPAN) * VIEW_SIZE} fill="#38bdf8" />

      {/* Karatoya River Channel */}
      <rect
        x={wxToMap(RIVER_CENTER_X - RIVER_HALF_W)}
        y={0}
        width={((RIVER_HALF_W * 2) / WORLD_SPAN) * VIEW_SIZE}
        height={VIEW_SIZE}
        fill="#14647a"
      />
      {/* River subtle flow highlight */}
      <line
        x1={wxToMap(RIVER_CENTER_X - 6)}
        y1={0}
        x2={wxToMap(RIVER_CENTER_X - 6)}
        y2={VIEW_SIZE}
        stroke="#3fa3b8"
        strokeWidth="1"
        strokeDasharray="6 10"
        opacity="0.65"
      />
      <line
        x1={wxToMap(RIVER_CENTER_X + 6)}
        y1={12}
        x2={wxToMap(RIVER_CENTER_X + 6)}
        y2={VIEW_SIZE}
        stroke="#3fa3b8"
        strokeWidth="1"
        strokeDasharray="6 10"
        opacity="0.5"
      />

      {/* All 3 River Bridges */}
      {BRIDGE_ZS.map((bz) => (
        <rect
          key={`br-${bz}`}
          x={wxToMap(RIVER_CENTER_X - RIVER_HALF_W - 4)}
          y={wzToMap(bz - 6)}
          width={((RIVER_HALF_W * 2 + 8) / WORLD_SPAN) * VIEW_SIZE}
          height={(12 / WORLD_SPAN) * VIEW_SIZE}
          fill="#d9d0c1"
          stroke={bz === 0 ? '#9c2f2f' : '#857d72'}
          strokeWidth="0.9"
          rx="1"
        />
      ))}

      {/* Live Vehicle Dots */}
      {vehicleDots.map((v, idx) => (
        <circle
          key={idx}
          cx={wxToMap(v.x)}
          cy={wzToMap(v.z)}
          r={showLabels ? 2.1 : 1.7}
          fill={roadColor(v.kind)}
          opacity={0.9}
        />
      ))}

      {/* Landmarks */}
      {LANDMARKS.map((lm) => {
        const lx = wxToMap(lm.x);
        const lz = wzToMap(lm.z);
        const found = discovered.has(lm.id);
        return (
          <g
            key={lm.id}
            onClick={onSelectLandmark ? () => onSelectLandmark(lm.x, lm.z) : undefined}
            style={{ cursor: onSelectLandmark ? 'pointer' : 'default' }}
          >
            <circle
              cx={lx}
              cy={lz}
              r={showLabels ? 4.4 : 2.8}
              fill={found ? '#0ea5e9' : '#0f172a'}
              stroke="#e0f2fe"
              strokeWidth={showLabels ? 1.4 : 1.1}
            />
            {showLabels && (
              <text
                x={lx}
                y={lz - 6.5}
                textAnchor="middle"
                fill="#f1f5f9"
                stroke="#020617"
                strokeWidth="2.5"
                paintOrder="stroke fill"
                style={{ fontSize: '7.5px', fontWeight: 700 }}
              >
                {lm.nameBn}
              </text>
            )}
          </g>
        );
      })}

      {/* Player Live Heading Marker */}
      <g transform={`translate(${px}, ${pz}) rotate(${headingDeg})`}>
        {showLabels && (
          <path d="M 0 -2 L -7 -16 L 7 -16 Z" fill="rgba(56, 189, 248, 0.28)" />
        )}
        <path
          d="M 0 -6.5 L 4.6 5.2 L 0 2.6 L -4.6 5.2 Z"
          fill="#fbbf24"
          stroke="#0f172a"
          strokeWidth="1.2"
        />
      </g>
    </>
  );
}

export function MiniMap({
  playerX,
  playerZ,
  playerYaw,
  discoveredIds,
  vehicleDots,
  onOpenFullMap,
}: MiniMapProps) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onOpenFullMap();
      }}
      aria-label="বড় ম্যাপ খুলুন"
      className="pointer-events-auto relative h-[82px] w-[82px] sm:h-[96px] sm:w-[96px] [@media(max-height:500px)]:h-[74px] [@media(max-height:500px)]:w-[74px] overflow-hidden rounded-2xl border-2 border-[#38bdf8]/65 bg-[#0d131d]/92 shadow-[0_6px_18px_rgba(2,6,23,0.55)] active:scale-95 transition-transform"
    >
      <svg viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`} className="h-full w-full block">
        <MapSvgContent
          playerX={playerX}
          playerZ={playerZ}
          playerYaw={playerYaw}
          discoveredIds={discoveredIds}
          vehicleDots={vehicleDots}
          showLabels={false}
        />
      </svg>
      <span className="pointer-events-none absolute bottom-1 right-1 rounded-md bg-[#0284c7] px-1.5 py-0.5 text-[9px] font-bold leading-none text-white">
        ম্যাপ
      </span>
    </button>
  );
}

interface WorldMapModalProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  discoveredIds: string[];
  vehicleDots: MinimapVehicleDot[];
  onFastTravel: (x: number, z: number) => void;
  onClose: () => void;
}

export function WorldMapModal({
  playerX,
  playerZ,
  playerYaw,
  discoveredIds,
  vehicleDots,
  onFastTravel,
  onClose,
}: WorldMapModalProps) {
  const discovered = new Set(discoveredIds);

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-[#060a12]/82 p-3"
      onClick={onClose}
    >
      <div
        className="animate-modal-enter flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#38bdf8]/40 bg-[#0d131d] p-3.5 sm:p-5 shadow-[0_20px_50px_rgba(2,6,23,0.72)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-700/70 pb-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <Navigation className="h-5 w-5 text-[#38bdf8]" />
            <div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold leading-tight text-[#e0f2fe]">
                সাতমাথা ও করতোয়া ম্যাপ
              </h2>
              <p className="text-[11px] text-slate-400">
                যেকোনো স্থানে ট্যাপ করে দ্রুত যান (৫৭০×৫৭০ মিটার শহর)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ম্যাপ বন্ধ করুন"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-600/80 bg-[#1e293b] text-[#f1f5f9] active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Responsive: Stacked on Portrait, Side-by-Side on Landscape! */}
        <div className="mt-3 flex min-h-0 flex-1 flex-col gap-3 overflow-hidden [@media(min-width:600px)]:flex-row">
          <div className="flex aspect-square max-h-[48dvh] [@media(min-width:600px)]:max-h-full [@media(min-width:600px)]:flex-1 items-center justify-center self-center overflow-hidden rounded-xl border border-[#38bdf8]/30 bg-[#090f1a]">
            <svg viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`} className="h-full w-full block">
              <MapSvgContent
                playerX={playerX}
                playerZ={playerZ}
                playerYaw={playerYaw}
                discoveredIds={discoveredIds}
                vehicleDots={vehicleDots}
                showLabels={true}
                onSelectLandmark={(x, z) => {
                  onFastTravel(x, z);
                  onClose();
                }}
              />
            </svg>
          </div>

          {/* Legend + Scrollable Fast-Travel Landmark List */}
          <div className="flex min-h-0 flex-1 flex-col gap-2 [@media(min-width:600px)]:w-64 [@media(min-width:600px)]:flex-none">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-semibold text-slate-300 shrink-0">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#fbbf24] border border-slate-900" /> আপনি
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#38bdf8]" /> বাইক
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#10b981]" /> সিএনজি
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#f43f5e]" /> রিকশা
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#94a3b8]" /> বাস
              </span>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto pr-1 space-y-1.5">
              {LANDMARKS.map((lm) => {
                const found = discovered.has(lm.id);
                return (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => {
                      onFastTravel(lm.x, lm.z);
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left active:scale-[0.98] transition-transform ${
                      found
                        ? 'border-[#38bdf8]/45 bg-[#12263a]'
                        : 'border-slate-700/70 bg-[#151e2e]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className={`truncate text-xs font-bold ${found ? 'text-[#7dd3fc]' : 'text-slate-100'}`}>
                        {lm.nameBn}
                      </div>
                      <div className="truncate text-[10px] text-slate-400">{lm.hintBn}</div>
                    </div>
                    {found ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#38bdf8]" />
                    ) : (
                      <MapPin className="h-4 w-4 shrink-0 text-slate-500" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
