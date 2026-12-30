import { useCallback, useRef, useState } from 'react';

interface VirtualJoystickProps {
  onMove: (x: number, y: number) => void;
}

const MAX_RADIUS = 38;

export function VirtualJoystick({ onMove }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const centerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const updateFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const dx = clientX - centerRef.current.x;
      const dy = clientY - centerRef.current.y;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, MAX_RADIUS);
      const angle = Math.atan2(dy, dx);
      const kx = dist > 0 ? Math.cos(angle) * clamped : 0;
      const ky = dist > 0 ? Math.sin(angle) * clamped : 0;
      setKnob({ x: kx, y: ky, active: true });
      onMove(kx / MAX_RADIUS, ky / MAX_RADIUS);
    },
    [onMove]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (pointerIdRef.current !== null) return;
      e.stopPropagation();
      const el = baseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      centerRef.current = {
        x: rect.left + rect.width * 0.5,
        y: rect.top + rect.height * 0.5,
      };
      pointerIdRef.current = e.pointerId;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
      updateFromClient(e.clientX, e.clientY);
    },
    [updateFromClient]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerId !== pointerIdRef.current) return;
      e.stopPropagation();
      updateFromClient(e.clientX, e.clientY);
    },
    [updateFromClient]
  );

  const release = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerId !== pointerIdRef.current) return;
      e.stopPropagation();
      pointerIdRef.current = null;
      setKnob({ x: 0, y: 0, active: false });
      onMove(0, 0);
    },
    [onMove]
  );

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="হাঁটার জয়স্টিক"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      className="relative w-28 h-28 [@media(max-height:500px)]:w-24 [@media(max-height:500px)]:h-24 rounded-full border-2 border-[#38bdf8]/45 bg-[#0d131d]/70 flex items-center justify-center touch-none pointer-events-auto cursor-pointer shadow-[0_6px_18px_rgba(2,6,23,0.5)]"
    >
      {/* Subtle 4-way directional ticks */}
      <span className="absolute top-2.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#38bdf8]/75" />
      <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#38bdf8]/75" />
      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#38bdf8]/75" />
      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#38bdf8]/75" />

      {/* Movable thumb knob */}
      <div
        className={`w-12 h-12 [@media(max-height:500px)]:w-10 [@media(max-height:500px)]:h-10 rounded-full border-2 transition-colors ${
          knob.active
            ? 'bg-[#0ea5e9] border-[#e0f2fe]'
            : 'bg-[#1e293b]/95 border-[#38bdf8]/85'
        }`}
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          boxShadow: knob.active
            ? '0 4px 16px rgba(14,165,233,0.55)'
            : '0 3px 12px rgba(2,6,23,0.5)',
        }}
      />
    </div>
  );
}
