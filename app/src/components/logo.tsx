/**
 * Connect mark: an open "C" with a node reaching out through the gap — two
 * points being connected. Transparent by default so it sits on any surface;
 * `tile` draws the filled app-icon version. Static copies live in /public/brand.
 */
export function LogoMark({ size = 28, className = "", tile = false }: { size?: number; className?: string; tile?: boolean }) {
  if (tile) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden>
        <rect width="48" height="48" rx="13" fill="#52D483" />
        <g transform="translate(4.8 4.8) scale(0.8)">
          <path d="M34.6 13.4A15 15 0 1 0 34.6 34.6" stroke="#07130C" strokeWidth="5.2" strokeLinecap="round" />
          <path d="M24 24H39" stroke="#07130C" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="0.1 4.6" />
          <circle cx="24" cy="24" r="4" fill="#07130C" />
          <circle cx="40.5" cy="24" r="3.4" fill="#07130C" />
        </g>
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden>
      <defs>
        <linearGradient id="connect-mark-g" x1="8" y1="6" x2="40" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#C4EDD4" />
          <stop offset=".45" stopColor="#52D483" />
          <stop offset="1" stopColor="#2A9F5E" />
        </linearGradient>
      </defs>
      <path d="M34.6 13.4A15 15 0 1 0 34.6 34.6" stroke="url(#connect-mark-g)" strokeWidth="5.2" strokeLinecap="round" />
      <path d="M24 24H39" stroke="#52D483" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="0.1 4.6" />
      <circle cx="24" cy="24" r="4" fill="#52D483" />
      <circle cx="40.5" cy="24" r="3.4" fill="#C4EDD4" />
    </svg>
  );
}

export function Wordmark({ className = "", size = 30 }: { className?: string; size?: number }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark size={size} />
      <span className="text-lg font-extrabold tracking-tight">
        connect<span className="text-leaf">.</span>
      </span>
    </span>
  );
}
