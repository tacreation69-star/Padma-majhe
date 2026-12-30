export function SatmathaTitle() {
  return (
    <div className="flex flex-col items-center select-none pointer-events-none">
      <svg
        viewBox="0 0 420 128"
        className="w-[290px] sm:w-[390px] [@media(max-height:500px)]:w-[240px] h-auto drop-shadow-[0_6px_18px_rgba(12,8,10,0.68)]"
        role="img"
        aria-label="সাতমাথা ৩ডি"
      >
        <defs>
          <linearGradient id="satmathaCyan" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f0f9ff" />
            <stop offset="48%" stopColor="#7dd3fc" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
          <linearGradient id="satmathaAccent" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(56,189,248,0)" />
            <stop offset="50%" stopColor="rgba(56,189,248,0.95)" />
            <stop offset="100%" stopColor="rgba(56,189,248,0)" />
          </linearGradient>
        </defs>

        {/* Subtle iconic arch monument silhouette */}
        <path
          d="M174 28 Q210 2 246 28"
          fill="none"
          stroke="url(#satmathaCyan)"
          strokeWidth="2.8"
          strokeLinecap="round"
          opacity="0.95"
        />
        <path
          d="M188 28 Q210 11 232 28"
          fill="none"
          stroke="#10b981"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.85"
        />
        <circle cx="210" cy="14" r="3.4" fill="#f43f5e" stroke="#f0f9ff" strokeWidth="1" />

        {/* Seven subtle radiating spokes representing সাত মাথা */}
        <g stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" opacity="0.65">
          <line x1="150" y1="28" x2="165" y2="28" />
          <line x1="255" y1="28" x2="270" y2="28" />
        </g>

        {/* Main Bengali Wordmark */}
        <text
          x="210"
          y="88"
          textAnchor="middle"
          fill="url(#satmathaCyan)"
          stroke="#0a101a"
          strokeWidth="6.5"
          paintOrder="stroke fill"
          style={{
            fontFamily: '"Baloo Da 2", system-ui, sans-serif',
            fontWeight: 800,
            fontSize: '58px',
            letterSpacing: '0.01em',
          }}
        >
          সাতমাথা ৩ডি
        </text>

        {/* Horizon divider & river line */}
        <rect x="78" y="102" width="264" height="2.4" rx="1.2" fill="url(#satmathaAccent)" />
        <text
          x="210"
          y="122"
          textAnchor="middle"
          fill="#e2e8f0"
          stroke="#0a101a"
          strokeWidth="3"
          paintOrder="stroke fill"
          style={{
            fontFamily: '"Hind Siliguri", system-ui, sans-serif',
            fontWeight: 600,
            fontSize: '15px',
            letterSpacing: '0.08em',
          }}
        >
          বাংলাদেশের ওপেন ওয়ার্ল্ড শহর
        </text>
      </svg>
    </div>
  );
}
