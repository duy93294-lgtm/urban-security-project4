// Lightweight SVG-only Tết decorations (Hoa Mai / Hoa Đào petals + Swaying Lanterns)
// Pure CSS keyframes, pointer-events: none, aria-hidden="true", prefers-reduced-motion safe.

const PETAL_PRESETS = [
  { left: '4%', size: 16, duration: 11, delay: -2, drift: '36px', kind: 'mai' },
  { left: '13%', size: 14, duration: 13.5, delay: -6, drift: '-28px', kind: 'dao' },
  { left: '24%', size: 18, duration: 10.5, delay: -4, drift: '44px', kind: 'mai' },
  { left: '36%', size: 13, duration: 14.5, delay: -9, drift: '-34px', kind: 'dao' },
  { left: '49%', size: 15, duration: 12, delay: -1, drift: '32px', kind: 'mai' },
  { left: '61%', size: 17, duration: 11.5, delay: -7, drift: '-40px', kind: 'dao' },
  { left: '72%', size: 14, duration: 13, delay: -3, drift: '38px', kind: 'mai' },
  { left: '83%', size: 16, duration: 10.8, delay: -8, drift: '-30px', kind: 'dao' },
  { left: '92%', size: 15, duration: 12.6, delay: -5, drift: '-24px', kind: 'mai' },
  { left: '19%', size: 12, duration: 15, delay: -11, drift: '28px', kind: 'dao' },
  { left: '55%', size: 13, duration: 13.8, delay: -10, drift: '-26px', kind: 'mai' },
  { left: '88%', size: 13, duration: 14.2, delay: -12, drift: '-36px', kind: 'dao' },
];

function BlossomSvg({ kind, size }) {
  const fill = kind === 'mai' ? '#FBBF24' : '#FB7185';
  const center = kind === 'mai' ? '#D97706' : '#E11D48';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="5.5" r="4" fill={fill} />
      <circle cx="18.2" cy="10" r="4" fill={fill} />
      <circle cx="15.8" cy="17.2" r="4" fill={fill} />
      <circle cx="8.2" cy="17.2" r="4" fill={fill} />
      <circle cx="5.8" cy="10" r="4" fill={fill} />
      <circle cx="12" cy="12" r="2.4" fill={center} />
    </svg>
  );
}

export function TetLanternSvg({ className = '' }) {
  return (
    <svg
      width="56"
      height="108"
      viewBox="0 0 56 108"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Hanging gold cord */}
      <line x1="28" y1="0" x2="28" y2="20" stroke="#D97706" strokeWidth="2" />
      {/* Top gold cap */}
      <rect x="20" y="18" width="16" height="5" rx="2.5" fill="#F59E0B" />
      {/* Lantern crimson body */}
      <ellipse cx="28" cy="46" rx="22" ry="24" fill="url(#lanternGrad)" />
      {/* Ribs */}
      <ellipse cx="28" cy="46" rx="13" ry="24" stroke="#FCD34D" strokeOpacity="0.5" strokeWidth="1.2" />
      <line x1="28" y1="22" x2="28" y2="70" stroke="#FCD34D" strokeOpacity="0.55" strokeWidth="1.2" />
      {/* Center diamond emblem */}
      <rect
        x="21.5"
        y="39.5"
        width="13"
        height="13"
        rx="2"
        transform="rotate(45 28 46)"
        fill="#FEF3C7"
        stroke="#F59E0B"
        strokeWidth="1.2"
      />
      <circle cx="28" cy="46" r="2.5" fill="#B91C1C" />
      {/* Bottom gold cap */}
      <rect x="20" y="69" width="16" height="5" rx="2.5" fill="#F59E0B" />
      {/* Silk tassel */}
      <line x1="28" y1="74" x2="28" y2="96" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="24" y1="76" x2="22" y2="92" stroke="#F59E0B" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="32" y1="76" x2="34" y2="92" stroke="#F59E0B" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="28" cy="77" r="2.6" fill="#FBBF24" />
      <defs>
        <radialGradient id="lanternGrad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(22 38) rotate(55) scale(36 30)">
          <stop stopColor="#FB7185" />
          <stop offset="0.48" stopColor="#DC2626" />
          <stop offset="1" stopColor="#991B1B" />
        </radialGradient>
      </defs>
    </svg>
  );
}

export default function TetDecorations({ enabled = true, intensity = 'subtle', showLanterns = false }) {
  if (!enabled) return null;

  const petals = intensity === 'rich' ? PETAL_PRESETS : PETAL_PRESETS.slice(0, 6);
  const opacity = intensity === 'rich' ? 0.72 : 0.34;

  return (
    <div className="pointer-events-none fixed inset-0 z-[5] overflow-hidden" aria-hidden="true">
      {showLanterns && (
        <>
          <div className="tet-lantern absolute top-0 left-5 hidden opacity-90 drop-shadow-md sm:block">
            <TetLanternSvg />
          </div>
          <div className="tet-lantern-delayed absolute top-0 right-5 hidden opacity-90 drop-shadow-md sm:block">
            <TetLanternSvg />
          </div>
        </>
      )}

      {petals.map((p, idx) => (
        <span
          key={idx}
          className="tet-petal"
          style={{
            left: p.left,
            '--petal-duration': `${p.duration}s`,
            '--petal-delay': `${p.delay}s`,
            '--petal-drift': p.drift,
            '--petal-opacity': opacity,
          }}
        >
          <BlossomSvg kind={p.kind} size={p.size} />
        </span>
      ))}
    </div>
  );
}
