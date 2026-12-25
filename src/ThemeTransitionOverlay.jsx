import React from 'react';
import { createPortal } from 'react-dom';

export const THEME_MODE_STORAGE_KEY = 'krittaya_theme_mode_v1';

// Pure-JS astronomical NOAA solar calculation for Bangkok, Thailand (UTC+7)
export function getThailandSunTimes(now = new Date()) {
  const lat = 13.7563;
  const lng = 100.5018;
  const tzOffsetHours = 7;

  // Compute day of year in Thailand timezone (UTC+7)
  const thTime = new Date(now.getTime() + tzOffsetHours * 3600 * 1000);
  const year = thTime.getUTCFullYear();
  const month = thTime.getUTCMonth();
  const day = thTime.getUTCDate();
  const startOfYear = Date.UTC(year, 0, 0);
  const todayUtc = Date.UTC(year, month, day);
  const dayOfYear = Math.floor((todayUtc - startOfYear) / 86400000);

  const calcSunMinutes = (isSunrise) => {
    const rad = Math.PI / 180;
    const deg = 180 / Math.PI;
    const gamma =
      ((2 * Math.PI) / 365) *
      (dayOfYear - 1 + ((isSunrise ? 6 : 18) - 12) / 24);
    const eqTime =
      229.18 *
      (0.000075 +
        0.001868 * Math.cos(gamma) -
        0.032077 * Math.sin(gamma) -
        0.014615 * Math.cos(2 * gamma) -
        0.040849 * Math.sin(2 * gamma));
    const decl =
      0.006918 -
      0.399912 * Math.cos(gamma) +
      0.070257 * Math.sin(gamma) -
      0.006758 * Math.cos(2 * gamma) +
      0.000907 * Math.sin(2 * gamma) -
      0.002697 * Math.cos(3 * gamma) +
      0.00148 * Math.sin(3 * gamma);

    const zenith = 90.833 * rad;
    const cosHa =
      Math.cos(zenith) / (Math.cos(lat * rad) * Math.cos(decl)) -
      Math.tan(lat * rad) * Math.tan(decl);
    const clamped = Math.max(-1, Math.min(1, cosHa));
    const haDeg = Math.acos(clamped) * deg;
    const signedHa = isSunrise ? haDeg : -haDeg;
    const utcMinutes = 720 - 4 * (lng + signedHa) - eqTime;
    return Math.round(utcMinutes + tzOffsetHours * 60);
  };

  const sunriseMins = calcSunMinutes(true);
  const sunsetMins = calcSunMinutes(false);

  const formatMins = (m) => {
    const normalized = ((m % 1440) + 1440) % 1440;
    const hh = String(Math.floor(normalized / 60)).padStart(2, '0');
    const mm = String(normalized % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  };

  const curMins = thTime.getUTCHours() * 60 + thTime.getUTCMinutes();
  const isNight = curMins < sunriseMins || curMins >= sunsetMins;

  const sunriseDate = new Date(Date.UTC(year, month, day, 0, sunriseMins) - tzOffsetHours * 3600000);
  const sunsetDate = new Date(Date.UTC(year, month, day, 0, sunsetMins) - tzOffsetHours * 3600000);

  return {
    sunriseDate,
    sunsetDate,
    sunriseMins,
    sunsetMins,
    sunriseText: formatMins(sunriseMins),
    sunsetText: formatMins(sunsetMins),
    isNight,
  };
}

// Accurate synodic lunar cycle calculation from reference New Moon (2000-01-06 18:14 UTC)
export function getLunarPhaseInfo(date = new Date()) {
  const SYNODIC_MONTH = 29.53058867;
  const REF_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);
  const diffDays = (date.getTime() - REF_NEW_MOON_MS) / 86400000;
  let phase = (diffDays / SYNODIC_MONTH) % 1;
  if (phase < 0) phase += 1;

  const ageDays = phase * SYNODIC_MONTH;
  const illumination = Math.round(((1 - Math.cos(phase * 2 * Math.PI)) / 2) * 100);
  const isFullMoon = illumination >= 97 || (phase >= 0.465 && phase <= 0.535);
  const isNewMoon = illumination <= 3 || phase < 0.03 || phase > 0.97;

  let nameTh = 'ข้างขึ้น';
  let nameEn = 'Waxing Moon';
  if (isNewMoon) {
    nameTh = 'เดือนดับ';
    nameEn = 'New Moon';
  } else if (isFullMoon) {
    nameTh = 'พระจันทร์เต็มดวง';
    nameEn = 'Full Moon';
  } else if (phase < 0.22) {
    nameTh = 'ข้างขึ้น · เสี้ยวแรก';
    nameEn = 'Waxing Crescent';
  } else if (phase < 0.28) {
    nameTh = 'ข้างขึ้น · ครึ่งดวง';
    nameEn = 'First Quarter';
  } else if (phase < 0.465) {
    nameTh = 'ข้างขึ้น · ค่อนดวง';
    nameEn = 'Waxing Gibbous';
  } else if (phase < 0.72) {
    nameTh = 'ข้างแรม · ค่อนดวง';
    nameEn = 'Waning Gibbous';
  } else if (phase < 0.78) {
    nameTh = 'ข้างแรม · ครึ่งดวง';
    nameEn = 'Last Quarter';
  } else {
    nameTh = 'ข้างแรม · เสี้ยวสุดท้าย';
    nameEn = 'Waning Crescent';
  }

  return {
    phase,
    ageDays,
    illumination,
    isFullMoon,
    isNewMoon,
    nameTh,
    nameEn,
  };
}

/**
 * Geometric SVG moon disc rendering the exact astronomical lunar phase.
 */
export function MoonPhaseSvg({ phase = 0.5, size = 84 }) {
  const r = 42;
  const cx = 50;
  const cy = 50;
  const illumination = ((1 - Math.cos(phase * 2 * Math.PI)) / 2) * 100;
  const isFull = illumination >= 97;
  const isNew = illumination <= 3;

  // Determine left/right lit side & terminator ellipse x-radius
  // phase 0..0.5 -> waxing (right limb lit)
  // phase 0.5..1 -> waning (left limb lit)
  const cosP = Math.cos(phase * 2 * Math.PI);
  const rx = Math.max(0.1, Math.abs(cosP) * r);
  const topY = cy - r;
  const botY = cy + r;

  let litPath = '';
  if (isFull) {
    litPath = `M ${cx} ${topY} A ${r} ${r} 0 1 1 ${cx} ${botY} A ${r} ${r} 0 1 1 ${cx} ${topY} Z`;
  } else if (!isNew) {
    const waxing = phase <= 0.5;
    if (waxing) {
      // Right outer semicircle: top -> bottom clockwise (sweep=1)
      // Terminator from bottom -> top: if phase < 0.25 (crescent), bulges right (sweep=0); if > 0.25 (gibbous), bulges left (sweep=1)
      const termSweep = phase < 0.25 ? 0 : 1;
      litPath = `M ${cx} ${topY} A ${r} ${r} 0 0 1 ${cx} ${botY} A ${rx} ${r} 0 0 ${termSweep} ${cx} ${topY} Z`;
    } else {
      // Waning: Left outer semicircle: bottom -> top clockwise (sweep=1)
      // Terminator from top -> bottom: if phase < 0.75 (gibbous), bulges right (sweep=1); if > 0.75 (crescent), bulges left (sweep=0)
      const termSweep = phase < 0.75 ? 1 : 0;
      litPath = `M ${cx} ${botY} A ${r} ${r} 0 0 1 ${cx} ${topY} A ${rx} ${r} 0 0 ${termSweep} ${cx} ${botY} Z`;
    }
  }

  const gradId = `moonGlow-${Math.round(phase * 1000)}`;
  const clipId = `moonLitClip-${Math.round(phase * 1000)}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label="Lunar Phase"
      style={{
        filter: isFull
          ? 'drop-shadow(0 0 24px rgba(254, 240, 138, 0.9))'
          : 'drop-shadow(0 0 16px rgba(253, 224, 71, 0.55))',
      }}
    >
      <defs>
        <radialGradient id={gradId} cx="45%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="70%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </radialGradient>
        <clipPath id={clipId}>
          {litPath ? <path d={litPath} /> : <circle cx={cx} cy={cy} r={0} />}
        </clipPath>
      </defs>

      {/* Dark side of the moon */}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="#0F172A"
        stroke="rgba(148, 163, 184, 0.45)"
        strokeWidth="1.5"
      />

      {/* Full moon atmospheric corona rings */}
      {isFull && (
        <>
          <circle cx={cx} cy={cy} r={47} fill="none" stroke="rgba(254, 240, 138, 0.35)" strokeWidth="2" />
          <circle cx={cx} cy={cy} r={49} fill="none" stroke="rgba(254, 249, 195, 0.2)" strokeWidth="1" />
        </>
      )}

      {/* Illuminated portion */}
      {litPath && <path d={litPath} fill={`url(#${gradId})`} />}

      {/* Subtle lunar craters clipped strictly to sunlit surface */}
      {litPath && (
        <g clipPath={`url(#${clipId})`} opacity="0.22" fill="#92400E">
          <circle cx="38" cy="34" r="6" />
          <circle cx="63" cy="30" r="4.2" />
          <circle cx="58" cy="57" r="7.5" />
          <circle cx="35" cy="64" r="4.8" />
          <circle cx="71" cy="45" r="3" />
        </g>
      )}
    </svg>
  );
}

const CELESTIAL_STYLES = `
  @keyframes bgSunRise {
    0% { opacity: 0; transform: translate3d(-18px, 160px, 0) scale(0.64); }
    100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
  }
  @keyframes bgMoonRise {
    0% { opacity: 0; transform: translate3d(-18px, 160px, 0) scale(0.64); }
    100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
  }
  @keyframes sunRaysSpin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  @keyframes twinkleStar {
    0%, 100% { opacity: 0.25; transform: scale(0.85); }
    50% { opacity: 0.95; transform: scale(1.2); }
  }
  @keyframes cloudDriftSlow {
    0%, 100% { transform: translate3d(0, 0, 0); }
    50% { transform: translate3d(18px, 0, 0); }
  }
  @media (prefers-reduced-motion: reduce) {
    .celestial-no-motion {
      animation: none !important;
      transition: none !important;
    }
  }
`;

const NIGHT_STARS = [
  { top: '7%', left: '10%', size: 2.5, delay: '0s', dur: '2.6s' },
  { top: '12%', left: '22%', size: 3.5, delay: '0.4s', dur: '3.1s' },
  { top: '6%', left: '34%', size: 2, delay: '1.1s', dur: '2.4s' },
  { top: '15%', left: '46%', size: 3, delay: '0.7s', dur: '2.9s' },
  { top: '9%', left: '58%', size: 2.5, delay: '1.6s', dur: '3.3s' },
  { top: '18%', left: '68%', size: 3.5, delay: '0.2s', dur: '2.5s' },
  { top: '8%', left: '76%', size: 2, delay: '0.9s', dur: '3.0s' },
  { top: '24%', left: '14%', size: 3, delay: '1.4s', dur: '2.8s' },
  { top: '29%', left: '30%', size: 2, delay: '0.5s', dur: '3.4s' },
  { top: '26%', left: '52%', size: 2.5, delay: '1.8s', dur: '2.7s' },
  { top: '33%', left: '84%', size: 3, delay: '0.3s', dur: '2.6s' },
  { top: '39%', left: '8%', size: 2.5, delay: '1.2s', dur: '3.2s' },
  { top: '42%', left: '74%', size: 2, delay: '0.8s', dur: '2.9s' },
  { top: '48%', left: '92%', size: 3, delay: '1.5s', dur: '2.5s' },
  { top: '54%', left: '19%', size: 2, delay: '0.6s', dur: '3.1s' },
  { top: '60%', left: '88%', size: 2.5, delay: '1.0s', dur: '2.8s' },
];

export function ThemeTransitionOverlay({
  darkMode = false,
  date = null,
  animSeq = 0,
  transition = null,
}) {
  const [isAnimating, setIsAnimating] = React.useState(false);

  React.useEffect(() => {
    if (!animSeq) return;
    setIsAnimating(true);
    const timer = window.setTimeout(() => setIsAnimating(false), 1500);
    return () => window.clearTimeout(timer);
  }, [animSeq]);

  const isDark = transition ? Boolean(transition.toDark) : Boolean(darkMode);
  const effectiveDate = date
    ? new Date(date)
    : transition?.date
    ? new Date(transition.date)
    : new Date();
  const lunar = getLunarPhaseInfo(effectiveDate);

  if (!isAnimating) {
    return null;
  }

  return (
    <div
      data-celestial-bg="true"
      data-celestial-mode={isDark ? 'dark' : 'light'}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none transition-opacity duration-500"
    >
      <style>{CELESTIAL_STYLES}</style>

      {/* Daytime Sky Atmosphere */}
      <div
        className={`absolute inset-0 transition-opacity duration-700 ease-out celestial-no-motion ${
          isDark ? 'opacity-0' : 'opacity-100'
        }`}
        style={{
          background:
            'radial-gradient(circle at 90% 88%, rgba(253, 224, 71, 0.24) 0%, rgba(251, 191, 36, 0.10) 24%, rgba(186, 230, 253, 0.22) 52%, rgba(244, 247, 251, 0) 80%)',
        }}
      >
        <div
          className="hidden sm:block absolute bottom-[14%] right-[16%] w-36 h-10 rounded-full bg-white/45 blur-xl celestial-no-motion"
          style={{ animation: 'cloudDriftSlow 18s ease-in-out infinite' }}
        />
        <div
          className="hidden sm:block absolute top-[20%] left-[12%] w-52 h-12 rounded-full bg-sky-100/45 blur-xl celestial-no-motion"
          style={{ animation: 'cloudDriftSlow 24s ease-in-out 2s infinite reverse' }}
        />
      </div>

      {/* Nighttime Sky Atmosphere & Twinkling Stars */}
      <div
        className={`absolute inset-0 transition-opacity duration-700 ease-out celestial-no-motion ${
          isDark ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background: lunar.isFullMoon
            ? 'radial-gradient(circle at 90% 88%, rgba(254, 240, 138, 0.14) 0%, rgba(56, 78, 148, 0.22) 28%, rgba(15, 23, 42, 0) 74%)'
            : 'radial-gradient(circle at 90% 88%, rgba(79, 107, 196, 0.20) 0%, rgba(30, 41, 82, 0.18) 32%, rgba(11, 17, 32, 0) 74%)',
        }}
      >
        {NIGHT_STARS.map((s, i) => (
          <span
            key={i}
            className="absolute rounded-full bg-amber-100/70 celestial-no-motion"
            style={{
              top: s.top,
              left: s.left,
              width: `${s.size}px`,
              height: `${s.size}px`,
              boxShadow: '0 0 6px rgba(254, 249, 195, 0.65)',
              animation: `twinkleStar ${s.dur} ease-in-out ${s.delay} infinite`,
            }}
          />
        ))}
      </div>

      {/* Background Horizon Glow */}
      <div
        className="absolute -bottom-24 inset-x-0 h-56 transition-opacity duration-700 celestial-no-motion"
        style={{
          background: isDark
            ? 'radial-gradient(ellipse at 50% 100%, rgba(59, 130, 246, 0.08), transparent 72%)'
            : 'radial-gradient(ellipse at 50% 100%, rgba(251, 191, 36, 0.12), transparent 72%)',
        }}
      />

      {/* Celestial Anchor: Bottom-Right Ambient Horizon (Clear of Top Header Cards & Buttons) */}
      <div className="absolute bottom-5 right-5 sm:bottom-8 sm:right-8 w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center">
        {/* Sun (rises smoothly when Light mode activates) */}
        <div
          key={!isDark ? `sun-${animSeq}` : 'sun-idle'}
          className={`absolute inset-0 flex items-center justify-center transition-all duration-[950ms] ease-[cubic-bezier(0.22,1,0.36,1)] celestial-no-motion ${
            isDark ? 'opacity-0 translate-y-40 scale-50' : 'opacity-25 translate-y-0 scale-100'
          }`}
          style={{
            animation:
              !isDark && animSeq > 0
                ? 'bgSunRise 950ms cubic-bezier(0.22, 1, 0.36, 1) both'
                : undefined,
          }}
        >
          <div
            className="absolute inset-0 rounded-full blur-xl"
            style={{ background: 'radial-gradient(circle, rgba(253, 224, 71, 0.28), transparent 70%)' }}
          />
          <svg
            width="76"
            height="76"
            viewBox="0 0 100 100"
            className="relative"
            style={{
              filter: 'drop-shadow(0 0 14px rgba(245, 158, 11, 0.32))',
            }}
          >
            <g
              className="celestial-no-motion"
              style={{
                transformOrigin: '50px 50px',
                animation: 'sunRaysSpin 28s linear infinite',
              }}
            >
              {Array.from({ length: 12 }).map((_, idx) => {
                const angle = (idx * 360) / 12;
                return (
                  <line
                    key={idx}
                    x1="50"
                    y1="7"
                    x2="50"
                    y2="17"
                    stroke="#F59E0B"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    opacity="0.85"
                    transform={`rotate(${angle} 50 50)`}
                  />
                );
              })}
            </g>
            <circle cx="50" cy="50" r="25" fill="#FBBF24" />
            <circle cx="50" cy="50" r="20" fill="#FEF08A" opacity="0.7" />
          </svg>
        </div>

        {/* Moon matching today's astronomical phase (rises smoothly when Dark mode activates) */}
        <div
          key={isDark ? `moon-${animSeq}` : 'moon-idle'}
          className={`absolute inset-0 flex items-center justify-center transition-all duration-[1000ms] ease-[cubic-bezier(0.22,1,0.36,1)] celestial-no-motion ${
            isDark ? 'opacity-25 translate-y-0 scale-100' : 'opacity-0 translate-y-40 scale-50'
          }`}
          style={{
            animation:
              isDark && animSeq > 0
                ? 'bgMoonRise 1000ms cubic-bezier(0.22, 1, 0.36, 1) both'
                : undefined,
          }}
        >
          <div
            className="absolute inset-0 rounded-full blur-xl"
            style={{
              background: lunar.isFullMoon
                ? 'radial-gradient(circle, rgba(254, 240, 138, 0.24), transparent 72%)'
                : 'radial-gradient(circle, rgba(253, 224, 71, 0.15), transparent 72%)',
            }}
          />
          <MoonPhaseSvg phase={lunar.phase} size={72} />
        </div>
      </div>
    </div>
  );
}

export const CelestialBackground = ThemeTransitionOverlay;
export default ThemeTransitionOverlay;
