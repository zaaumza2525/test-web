import React from 'react';

// Cute custom kawaii SVG mascots & GPU-only ambient particles for every Thai festival
const PARTICLE_PRESETS = {
  new_year: { items: ['✨', '🎊', '⭐', '🎆', '✨', '💛'], mode: 'fall' },
  chinese_new_year: { items: ['🏮', '🪙', '🧧', '✨', '🏮', '💛'], mode: 'fall' },
  valentine: { items: ['💗', '💕', '💖', '✨', '🌸', '💝'], mode: 'float' },
  makha_bucha: { items: ['🕯️', '✨', '🪷', '🌟', '✨', '💛'], mode: 'float' },
  songkran: { items: ['💦', '💧', '🌼', '🫧', '💦', '✨'], mode: 'fall' },
  visakha_bucha: { items: ['🪷', '✨', '🌼', '🌟', '🪷', '💛'], mode: 'float' },
  asarnha_khao_phansa: { items: ['🕯️', '✨', '🪷', '💛', '✨', '🌼'], mode: 'float' },
  mothers_day: { items: ['🌼', '🩵', '✨', '🤍', '🌼', '💙'], mode: 'fall' },
  halloween: { items: ['👻', '🎃', '🦇', '✨', '🍬', '🕷️'], mode: 'float' },
  loy_krathong: { items: ['🏮', '✨', '🌕', '🪷', '⭐', '💛'], mode: 'float' },
  fathers_day: { items: ['🌼', '💛', '✨', '🌻', '💛', '⭐'], mode: 'fall' },
  christmas: { items: ['❄️', '❄️', '✨', '🎄', '❄️', '⭐'], mode: 'fall' },
};

// Deterministic pseudo-random layout so particles never jump on re-render
const PARTICLE_SLOTS = [
  { left: '5%', delay: '0s', duration: '11s', size: 15, opacity: 0.55 },
  { left: '14%', delay: '2.4s', duration: '14s', size: 13, opacity: 0.45 },
  { left: '24%', delay: '5.1s', duration: '12.5s', size: 17, opacity: 0.5 },
  { left: '35%', delay: '1.2s', duration: '15s', size: 14, opacity: 0.4 },
  { left: '46%', delay: '3.8s', duration: '13s', size: 16, opacity: 0.45 },
  { left: '57%', delay: '6.2s', duration: '11.5s', size: 13, opacity: 0.5 },
  { left: '68%', delay: '0.7s', duration: '14.5s', size: 18, opacity: 0.48 },
  { left: '78%', delay: '4.3s', duration: '12s', size: 14, opacity: 0.52 },
  { left: '87%', delay: '2.1s', duration: '13.5s', size: 16, opacity: 0.46 },
  { left: '94%', delay: '5.6s', duration: '11.8s', size: 14, opacity: 0.5 },
  { left: '20%', delay: '7.4s', duration: '15.5s', size: 12, opacity: 0.38 },
  { left: '72%', delay: '8.1s', duration: '14.2s', size: 15, opacity: 0.42 },
];

export const FESTIVAL_DECOR_STYLES = `
  @keyframes festParticleFall {
    0% { transform: translate3d(0, -10vh, 0) rotate(0deg); opacity: 0; }
    10% { opacity: var(--p-opacity, 0.5); }
    50% { transform: translate3d(16px, 50vh, 0) rotate(140deg); }
    90% { opacity: var(--p-opacity, 0.5); }
    100% { transform: translate3d(-12px, 108vh, 0) rotate(280deg); opacity: 0; }
  }
  @keyframes festParticleFloat {
    0% { transform: translate3d(0, 108vh, 0) scale(0.9); opacity: 0; }
    12% { opacity: var(--p-opacity, 0.5); }
    50% { transform: translate3d(-14px, 52vh, 0) scale(1.06); }
    88% { opacity: var(--p-opacity, 0.5); }
    100% { transform: translate3d(14px, -10vh, 0) scale(0.95); opacity: 0; }
  }
  @keyframes festMascotBob {
    0%, 100% { transform: translateY(0px) rotate(-1.5deg); }
    50% { transform: translateY(-5px) rotate(1.5deg); }
  }
  .fest-particle-fall {
    animation: festParticleFall var(--p-dur, 13s) linear var(--p-delay, 0s) infinite;
    will-change: transform, opacity;
  }
  .fest-particle-float {
    animation: festParticleFloat var(--p-dur, 13s) linear var(--p-delay, 0s) infinite;
    will-change: transform, opacity;
  }
  .fest-mascot-bob {
    animation: festMascotBob 3.2s ease-in-out infinite;
    will-change: transform;
  }
  @media (prefers-reduced-motion: reduce) {
    .fest-particle-fall,
    .fest-particle-float,
    .fest-mascot-bob {
      animation: none !important;
    }
  }
`;

export function FestivalParticles({ themeId, enabled = true }) {
  if (!enabled || !themeId || themeId === 'default') return null;
  const preset = PARTICLE_PRESETS[themeId];
  if (!preset) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 overflow-hidden select-none"
    >
      {PARTICLE_SLOTS.map((slot, idx) => {
        const symbol = preset.items[idx % preset.items.length];
        return (
          <span
            key={idx}
            className={`absolute top-0 ${
              preset.mode === 'float' ? 'fest-particle-float' : 'fest-particle-fall'
            }`}
            style={{
              left: slot.left,
              fontSize: `${slot.size}px`,
              '--p-delay': slot.delay,
              '--p-dur': slot.duration,
              '--p-opacity': slot.opacity,
            }}
          >
            {symbol}
          </span>
        );
      })}
    </div>
  );
}

export function FestivalMascot({ themeId, size = 62, className = '' }) {
  if (!themeId || themeId === 'default') return null;

  return (
    <div
      className={`fest-mascot-bob shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {themeId === 'songkran' && (
        /* Cute Baby Songkran Elephant spraying water */
        <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-md">
          <circle cx="40" cy="42" r="32" fill="#E0F2FE" fillOpacity="0.25" />
          {/* Ears */}
          <ellipse cx="18" cy="40" rx="12" ry="15" fill="#7DD3FC" />
          <ellipse cx="19" cy="41" rx="7" ry="10" fill="#FDA4AF" />
          <ellipse cx="62" cy="40" rx="12" ry="15" fill="#7DD3FC" />
          <ellipse cx="61" cy="41" rx="7" ry="10" fill="#FDA4AF" />
          {/* Head */}
          <circle cx="40" cy="42" r="22" fill="#BAE6FD" />
          {/* Cute Flower Lei / Crown */}
          <circle cx="31" cy="22" r="4" fill="#FDE047" />
          <circle cx="40" cy="20" r="4.5" fill="#FFFFFF" />
          <circle cx="49" cy="22" r="4" fill="#F472B6" />
          {/* Eyes & Blush */}
          <circle cx="32" cy="40" r="2.8" fill="#0F172A" />
          <circle cx="31.2" cy="39" r="1" fill="#FFFFFF" />
          <circle cx="48" cy="40" r="2.8" fill="#0F172A" />
          <circle cx="47.2" cy="39" r="1" fill="#FFFFFF" />
          <ellipse cx="27" cy="45" rx="3.5" ry="2" fill="#FB7185" opacity="0.65" />
          <ellipse cx="53" cy="45" rx="3.5" ry="2" fill="#FB7185" opacity="0.65" />
          {/* Trunk curving up with water splash */}
          <path d="M40 44 C40 54 48 56 54 50 C57 47 55 43 51 45" fill="none" stroke="#7DD3FC" strokeWidth="7" strokeLinecap="round" />
          <path d="M40 44 C40 54 48 56 54 50" fill="none" stroke="#BAE6FD" strokeWidth="4" strokeLinecap="round" />
          {/* Water droplets */}
          <circle cx="62" cy="34" r="3" fill="#38BDF8" />
          <circle cx="68" cy="28" r="2.2" fill="#E0F2FE" />
          <circle cx="65" cy="42" r="2" fill="#7DD3FC" />
        </svg>
      )}

      {themeId === 'christmas' && (
        /* Cute Kawaii Snowman with Santa Hat & Red Scarf */
        <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-md">
          <circle cx="40" cy="56" r="17" fill="#FFFFFF" />
          <circle cx="40" cy="36" r="14" fill="#FFFFFF" />
          {/* Santa Hat */}
          <path d="M26 30 Q40 8 56 26 L26 30 Z" fill="#DC2626" />
          <rect x="24" y="26" width="32" height="5" rx="2.5" fill="#F8FAFC" />
          <circle cx="57" cy="24" r="4" fill="#FFFFFF" />
          {/* Red Scarf */}
          <rect x="28" y="46" width="24" height="5.5" rx="2.7" fill="#EF4444" />
          <rect x="44" y="49" width="5.5" height="11" rx="2.5" fill="#DC2626" />
          {/* Face */}
          <circle cx="35" cy="35" r="2.3" fill="#0F172A" />
          <circle cx="45" cy="35" r="2.3" fill="#0F172A" />
          <polygon points="40,37 46,39.5 40,41" fill="#F97316" />
          <ellipse cx="31" cy="39" rx="2.8" ry="1.6" fill="#FDA4AF" />
          <ellipse cx="49" cy="39" rx="2.8" ry="1.6" fill="#FDA4AF" />
          {/* Buttons */}
          <circle cx="40" cy="56" r="2" fill="#0F172A" />
          <circle cx="40" cy="63" r="2" fill="#0F172A" />
        </svg>
      )}

      {themeId === 'chinese_new_year' && (
        /* Cute Lucky Red-Gold Cat / Lantern Buddy */
        <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-md">
          {/* Ears */}
          <polygon points="22,30 28,14 38,24" fill="#DC2626" />
          <polygon points="25,28 29,18 35,25" fill="#FDE047" />
          <polygon points="58,30 52,14 42,24" fill="#DC2626" />
          <polygon points="55,28 51,18 45,25" fill="#FDE047" />
          {/* Head */}
          <circle cx="40" cy="44" r="23" fill="#FEF2F2" stroke="#DC2626" strokeWidth="3" />
          {/* Gold Coin on Forehead */}
          <circle cx="40" cy="28" r="5" fill="#F59E0B" />
          <rect x="38.2" y="26.2" width="3.6" height="3.6" fill="#FEF3C7" />
          {/* Happy Eyes */}
          <path d="M29 43 Q32 39 35 43" fill="none" stroke="#0F172A" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M45 43 Q48 39 51 43" fill="none" stroke="#0F172A" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="27" cy="48" rx="3.5" ry="2" fill="#FCA5A5" />
          <ellipse cx="53" cy="48" rx="3.5" ry="2" fill="#FCA5A5" />
          <path d="M36 49 Q40 53 44 49" fill="none" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" />
          {/* Red Collar & Gold Bell */}
          <path d="M24 60 Q40 67 56 60" fill="none" stroke="#DC2626" strokeWidth="5" strokeLinecap="round" />
          <circle cx="40" cy="65" r="4.5" fill="#FBBF24" />
        </svg>
      )}

      {themeId === 'valentine' && (
        /* Cute Blushing Bear Holding a Heart */
        <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-md">
          <circle cx="24" cy="24" r="9" fill="#FBCFE8" />
          <circle cx="24" cy="24" r="5" fill="#F472B6" />
          <circle cx="56" cy="24" r="9" fill="#FBCFE8" />
          <circle cx="56" cy="24" r="5" fill="#F472B6" />
          <circle cx="40" cy="42" r="22" fill="#FCE7F3" />
          <circle cx="33" cy="39" r="2.6" fill="#0F172A" />
          <circle cx="47" cy="39" r="2.6" fill="#0F172A" />
          <ellipse cx="28" cy="44" rx="3.5" ry="2" fill="#FB7185" opacity="0.7" />
          <ellipse cx="52" cy="44" rx="3.5" ry="2" fill="#FB7185" opacity="0.7" />
          <path d="M37 45 Q40 48 43 45" fill="none" stroke="#9D174D" strokeWidth="2" strokeLinecap="round" />
          {/* Heart */}
          <path d="M40 70 C40 70 25 60 25 53 C25 49 29 47 33 49 C36 50.5 38.5 53 40 55 C41.5 53 44 50.5 47 49 C51 47 55 49 55 53 C55 60 40 70 40 70 Z" fill="#F43F5E" />
        </svg>
      )}

      {themeId === 'halloween' && (
        /* Cute Kawaii Ghost with Tiny Witch Hat */
        <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-md">
          {/* Ghost Body */}
          <path d="M20 44 C20 28 30 22 40 22 C50 22 60 28 60 44 L60 64 Q54 58 48 64 Q40 58 32 64 Q26 58 20 64 Z" fill="#FFFFFF" />
          {/* Tiny Witch Hat */}
          <ellipse cx="40" cy="23" rx="18" ry="4" fill="#581C87" />
          <polygon points="29,22 40,6 51,22" fill="#6B21A8" />
          <rect x="32" y="18" width="16" height="3" rx="1.5" fill="#F97316" />
          {/* Face */}
          <circle cx="33" cy="41" r="3" fill="#0F172A" />
          <circle cx="32" cy="40" r="1" fill="#FFFFFF" />
          <circle cx="47" cy="41" r="3" fill="#0F172A" />
          <circle cx="46" cy="40" r="1" fill="#FFFFFF" />
          <ellipse cx="28" cy="46" rx="3" ry="1.8" fill="#FDA4AF" />
          <ellipse cx="52" cy="46" rx="3" ry="1.8" fill="#FDA4AF" />
          <path d="M36 47 Q40 51 44 47" fill="none" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      )}

      {themeId === 'loy_krathong' && (
        /* Cute Glowing Krathong with Smiling Candle */
        <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-md">
          {/* Moon Glow */}
          <circle cx="60" cy="18" r="9" fill="#FDE047" />
          {/* Candle Flame */}
          <path d="M40 14 Q45 22 40 28 Q35 22 40 14 Z" fill="#FBBF24" />
          <path d="M40 18 Q42.5 22 40 26 Q37.5 22 40 18 Z" fill="#FEF9C3" />
          <rect x="37" y="28" width="6" height="14" rx="2" fill="#FDE68A" />
          {/* Lotus Petals */}
          <ellipse cx="24" cy="46" rx="10" ry="6" transform="rotate(-20 24 46)" fill="#F472B6" />
          <ellipse cx="56" cy="46" rx="10" ry="6" transform="rotate(20 56 46)" fill="#F472B6" />
          <ellipse cx="40" cy="44" rx="12" ry="7" fill="#FBCFE8" />
          {/* Banana Leaf Base with Cute Face */}
          <path d="M16 48 Q40 42 64 48 L58 64 Q40 70 22 64 Z" fill="#16A34A" />
          <circle cx="33" cy="55" r="2.2" fill="#0F172A" />
          <circle cx="47" cy="55" r="2.2" fill="#0F172A" />
          <path d="M37 58 Q40 61 43 58" fill="none" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
          {/* Water ripples */}
          <path d="M14 70 Q40 75 66 70" fill="none" stroke="#93C5FD" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
        </svg>
      )}

      {themeId === 'new_year' && (
        /* Cute Celebrating Golden Star Buddy with Party Hat */
        <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-md">
          {/* Party Hat */}
          <polygon points="30,24 40,6 50,24" fill="#6366F1" />
          <circle cx="40" cy="6" r="3.5" fill="#FDE047" />
          {/* Star Body */}
          <polygon
            points="40,18 47,33 64,35 51,46 55,63 40,54 25,63 29,46 16,35 33,33"
            fill="#FBBF24"
            stroke="#FEF08A"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="34" cy="41" r="2.5" fill="#0F172A" />
          <circle cx="46" cy="41" r="2.5" fill="#0F172A" />
          <ellipse cx="30" cy="45" rx="2.8" ry="1.6" fill="#FB7185" opacity="0.7" />
          <ellipse cx="50" cy="45" rx="2.8" ry="1.6" fill="#FB7185" opacity="0.7" />
          <path d="M36 46 Q40 50 44 46" fill="none" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}

      {(themeId === 'mothers_day' || themeId === 'fathers_day') && (
        /* Cute Smiling Flower Buddy (Jasmine for Mother's Day / Marigold for Father's Day) */
        <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-md">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <ellipse
              key={deg}
              cx="40"
              cy="20"
              rx="9"
              ry="13"
              transform={`rotate(${deg} 40 40)`}
              fill={themeId === 'mothers_day' ? '#FFFFFF' : '#FACC15'}
              stroke={themeId === 'mothers_day' ? '#BAE6FD' : '#F59E0B'}
              strokeWidth="1.5"
            />
          ))}
          <circle
            cx="40"
            cy="40"
            r="15"
            fill={themeId === 'mothers_day' ? '#E0F2FE' : '#FEF08A'}
          />
          <circle cx="35" cy="38" r="2.4" fill="#0F172A" />
          <circle cx="45" cy="38" r="2.4" fill="#0F172A" />
          <ellipse cx="31" cy="43" rx="2.6" ry="1.5" fill="#FB7185" opacity="0.65" />
          <ellipse cx="49" cy="43" rx="2.6" ry="1.5" fill="#FB7185" opacity="0.65" />
          <path d="M36 44 Q40 48 44 44" fill="none" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}

      {(themeId === 'makha_bucha' || themeId === 'visakha_bucha' || themeId === 'asarnha_khao_phansa') && (
        /* Cute Glowing Lotus & Candle Buddy */
        <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-md">
          <circle cx="40" cy="40" r="30" fill="#FEF3C7" fillOpacity="0.22" />
          <ellipse cx="22" cy="48" rx="12" ry="8" transform="rotate(-25 22 48)" fill="#FDBA74" />
          <ellipse cx="58" cy="48" rx="12" ry="8" transform="rotate(25 58 48)" fill="#FDBA74" />
          <ellipse cx="30" cy="42" rx="11" ry="14" transform="rotate(-15 30 42)" fill="#FDE68A" />
          <ellipse cx="50" cy="42" rx="11" ry="14" transform="rotate(15 50 42)" fill="#FDE68A" />
          <ellipse cx="40" cy="40" rx="13" ry="17" fill="#FEF9C3" />
          {/* Smiling Face */}
          <circle cx="35" cy="42" r="2.2" fill="#78350F" />
          <circle cx="45" cy="42" r="2.2" fill="#78350F" />
          <ellipse cx="31" cy="46" rx="2.5" ry="1.4" fill="#FB7185" opacity="0.6" />
          <ellipse cx="49" cy="46" rx="2.5" ry="1.4" fill="#FB7185" opacity="0.6" />
          <path d="M36 47 Q40 50 44 47" fill="none" stroke="#78350F" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}
