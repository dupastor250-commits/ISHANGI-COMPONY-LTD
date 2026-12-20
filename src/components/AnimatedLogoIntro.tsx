import { useEffect, useState } from 'react';

interface AnimatedLogoIntroProps {
  src?: string;
  alt: string;
  onError?: () => void;
}

type LogoStage = 1 | 2 | 3 | 4 | 5 | 'finale';

const DEFAULT_TRANSPARENT_LOGO = '/assets/aistudio/ishangi-logo-transparent.png';

const STAGE_DURATIONS_MS: Record<LogoStage, number> = {
  1: 950,
  2: 850,
  3: 850,
  4: 850,
  5: 850,
  finale: 2600,
};

const STAGE_SEQUENCE: ReadonlyArray<LogoStage> = [1, 2, 3, 4, 5, 'finale'];

const PARTICLES = [
  { left: '14%', bottom: '12%', size: 5, delay: '0s', duration: '4.4s', color: 'rgba(252,211,77,0.85)' },
  { left: '26%', bottom: '8%', size: 4, delay: '0.9s', duration: '4.8s', color: 'rgba(255,255,255,0.8)' },
  { left: '38%', bottom: '18%', size: 6, delay: '1.6s', duration: '4.6s', color: 'rgba(187,247,208,0.85)' },
  { left: '54%', bottom: '10%', size: 4, delay: '0.4s', duration: '5.1s', color: 'rgba(252,211,77,0.8)' },
  { left: '68%', bottom: '14%', size: 5, delay: '1.2s', duration: '4.2s', color: 'rgba(255,255,255,0.75)' },
  { left: '80%', bottom: '9%', size: 6, delay: '0.7s', duration: '4.9s', color: 'rgba(252,211,77,0.75)' },
  { left: '88%', bottom: '22%', size: 4, delay: '1.9s', duration: '4.3s', color: 'rgba(220,252,231,0.85)' },
  { left: '20%', bottom: '28%', size: 3.5, delay: '2.2s', duration: '5.2s', color: 'rgba(252,211,77,0.7)' },
  { left: '74%', bottom: '28%', size: 4, delay: '2.5s', duration: '5.0s', color: 'rgba(187,247,208,0.75)' },
] as const;

const FLOATING_LEAVES = [
  { top: '12%', left: '8%', size: 22, rotate: -28, duration: '5.6s', delay: '0s' },
  { top: '18%', right: '9%', size: 20, rotate: 34, duration: '6.4s', delay: '0.7s' },
  { bottom: '14%', left: '11%', size: 18, rotate: 18, duration: '6.0s', delay: '1.2s' },
  { bottom: '16%', right: '10%', size: 24, rotate: -40, duration: '6.8s', delay: '0.4s' },
  { top: '48%', left: '4%', size: 15, rotate: 12, duration: '7.2s', delay: '1.6s' },
  { top: '46%', right: '5%', size: 16, rotate: -18, duration: '6.6s', delay: '1.0s' },
] as const;

function BotanicalLeaf({ size, gradId, className = '' }: { size: number; gradId: string; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M20.5 3.5C12.5 3.5 5.5 7.2 4 17.5C3.8 18.8 4.8 19.8 6.1 19.6C16.4 18.1 20.5 11.1 20.5 3.5Z"
        fill={`url(#${gradId})`}
      />
      <path
        d="M5.5 18.5C9.8 14.2 13.8 10.5 18.5 5.8"
        stroke="rgba(255,255,255,0.55)"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <defs>
        <linearGradient id={gradId} x1="4" y1="20" x2="21" y2="3" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#16a34a" />
          <stop offset="55%" stopColor="#4ade80" />
          <stop offset="100%" stopColor="#d9f99d" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function AnimatedLogoIntro({
  src = DEFAULT_TRANSPARENT_LOGO,
  alt,
  onError,
}: AnimatedLogoIntroProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [cycle, setCycle] = useState(0);

  const stage = STAGE_SEQUENCE[stepIdx];

  useEffect(() => {
    const duration = STAGE_DURATIONS_MS[stage];
    const timer = window.setTimeout(() => {
      if (stepIdx + 1 >= STAGE_SEQUENCE.length) {
        setStepIdx(0);
        setCycle((c) => c + 1);
      } else {
        setStepIdx(stepIdx + 1);
      }
    }, duration);

    return () => window.clearTimeout(timer);
  }, [stepIdx, stage, cycle]);

  const stageClass =
    stage === 1
      ? 'logo-anim-stage-1'
      : stage === 2
        ? 'logo-anim-stage-2'
        : stage === 3
          ? 'logo-anim-stage-3'
          : stage === 4
            ? 'logo-anim-stage-4'
            : stage === 5
              ? 'logo-anim-stage-5'
              : 'logo-anim-finale';

  const isFinale = stage === 'finale';

  return (
    <div
      className="relative w-full aspect-[4/3] rounded-xl overflow-hidden flex items-center justify-center select-none"
      style={{
        background:
          'radial-gradient(circle at 50% 48%, rgba(255,255,255,0.34) 0%, rgba(74,222,128,0.48) 28%, rgba(22,163,74,0.88) 58%, rgba(6,78,43,1) 100%)',
      }}
    >
      {/* Subtle natural sunlit & golden ambient beams */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-12 w-56 h-56 rounded-full blur-2xl"
        style={{ background: 'radial-gradient(circle, rgba(252,211,77,0.45) 0%, rgba(237,161,0,0) 70%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-14 -left-14 w-60 h-60 rounded-full blur-2xl"
        style={{ background: 'radial-gradient(circle, rgba(134,239,172,0.45) 0%, rgba(21,128,61,0) 72%)' }}
      />

      {/* Soft glowing rising particles */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {PARTICLES.map((p, i) => (
          <span
            key={i}
            className="logo-particle absolute rounded-full blur-[0.5px]"
            style={{
              left: p.left,
              bottom: p.bottom,
              width: p.size,
              height: p.size,
              backgroundColor: p.color,
              boxShadow: `0 0 10px ${p.color}`,
              animationDelay: p.delay,
              animationDuration: p.duration,
            }}
          />
        ))}
      </div>

      {/* Subtle floating green leaves around the edges */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {FLOATING_LEAVES.map((leaf, i) => (
          <div
            key={i}
            className={`absolute transition-opacity duration-500 ${isFinale ? 'opacity-100' : 'opacity-90'}`}
            style={{
              top: 'top' in leaf ? leaf.top : undefined,
              bottom: 'bottom' in leaf ? leaf.bottom : undefined,
              left: 'left' in leaf ? leaf.left : undefined,
              right: 'right' in leaf ? leaf.right : undefined,
              transform: `rotate(${leaf.rotate}deg)`,
            }}
          >
            <div
              className="logo-leaf-drift"
              style={{
                animationDuration: leaf.duration,
                animationDelay: leaf.delay,
              }}
            >
              <BotanicalLeaf size={leaf.size} gradId={`ishangi-leaf-${i}`} className="drop-shadow-sm" />
            </div>
          </div>
        ))}
      </div>

      {/* Subtle motion trails during Right & Left entrances */}
      {stage === 2 && (
        <div
          key={`trail-r-${cycle}`}
          aria-hidden="true"
          className="logo-trail-right pointer-events-none absolute top-1/2 right-[8%] h-28 sm:h-32 w-2/3 rounded-full blur-xl"
          style={{
            background:
              'linear-gradient(90deg, rgba(252,211,77,0) 0%, rgba(252,211,77,0.5) 45%, rgba(255,255,255,0.65) 100%)',
          }}
        />
      )}
      {stage === 3 && (
        <div
          key={`trail-l-${cycle}`}
          aria-hidden="true"
          className="logo-trail-left pointer-events-none absolute top-1/2 left-[8%] h-28 sm:h-32 w-2/3 rounded-full blur-xl"
          style={{
            background:
              'linear-gradient(270deg, rgba(252,211,77,0) 0%, rgba(252,211,77,0.5) 45%, rgba(255,255,255,0.65) 100%)',
          }}
        />
      )}

      {/* Center halo & golden/green circular light rings */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute w-[68%] max-w-[270px] aspect-square rounded-full transition-opacity duration-500 ${
          isFinale ? 'opacity-100' : 'opacity-90'
        }`}
      >
        <div
          className="logo-halo-pulse absolute -inset-4 rounded-full blur-2xl"
          style={{
            background:
              'radial-gradient(circle, rgba(252,211,77,0.48) 0%, rgba(74,222,128,0.34) 48%, rgba(22,163,74,0) 76%)',
          }}
        />
        {isFinale && (
          <>
            <div
              className="logo-ring-cw absolute -inset-2 sm:-inset-3 rounded-full p-[2px]"
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(252,211,77,0.95), rgba(74,222,128,0.2), rgba(255,255,255,0.85), rgba(237,161,0,0.85), rgba(22,163,74,0.15), rgba(252,211,77,0.95))',
                WebkitMask:
                  'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                WebkitMaskComposite: 'xor',
                maskComposite: 'exclude',
              }}
            />
            <div className="logo-ring-ccw absolute -inset-5 sm:-inset-6 rounded-full border border-dashed border-[#fcd34d]/65" />
          </>
        )}
      </div>

      {/* Exact original ISHANGI COMPANY LTD logo with FULL transparent background (no white box or backing) */}
      <div
        key={`stage-${cycle}-${stage}`}
        className={`${stageClass} relative z-10 w-[58%] max-w-[240px] aspect-square flex items-center justify-center`}
      >
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={onError}
          draggable={false}
          className="w-full h-full object-contain"
          style={{
            filter: isFinale
              ? 'drop-shadow(0 0 22px rgba(252,211,77,0.68)) drop-shadow(0 16px 28px rgba(6,78,43,0.52))'
              : 'drop-shadow(0 0 16px rgba(252,211,77,0.48)) drop-shadow(0 12px 24px rgba(6,78,43,0.44))',
          }}
        />
      </div>
    </div>
  );
}
