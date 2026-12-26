import React, { useMemo } from 'react';

interface SnowBackgroundProps {
  subtle?: boolean;
  hero?: boolean;
  reducedMotion?: boolean;
}

export const SnowBackground: React.FC<SnowBackgroundProps> = ({
  subtle = false,
  hero = false,
  reducedMotion = false,
}) => {
  const flakes = useMemo(() => {
    const count = hero ? 52 : subtle ? 18 : 34;
    return Array.from({ length: count }, (_, i) => {
      const tier = i % 5 === 0 ? 2 : i % 2 === 0 ? 1 : 0;
      const isStar = !subtle && i % 4 === 0;
      const size = hero
        ? tier === 0 ? 4 : tier === 1 ? 8 : 13
        : isStar
        ? 14 + (i % 3) * 4
        : tier === 0 ? 4 : tier === 1 ? 6 : 10;
      const left = ((i * 29.7 + 3.5) % 97) + 1.5;
      const duration = tier === 0 ? 12 + (i % 5) * 1.8 : tier === 1 ? 18 + (i % 4) * 2.5 : 26 + (i % 4) * 3;
      const delay = -(i * 2.1);
      const baseOpacity = hero
        ? tier === 0 ? 0.88 : tier === 1 ? 0.72 : 0.44
        : subtle
        ? tier === 0 ? 0.36 : tier === 1 ? 0.24 : 0.16
        : isStar
        ? 0.56
        : tier === 0 ? 0.78 : tier === 1 ? 0.6 : 0.36;
      return {
        id: i,
        isStar,
        size,
        left,
        duration,
        delay,
        opacity: baseOpacity,
        blur: hero && tier === 2 ? '1.5px' : '0px',
        animName: i % 2 === 0 ? 'snowfall-slow' : 'snowfall-sway',
        topOffset: ((i * 17.3) % 92) + 2,
      };
    });
  }, [subtle, hero]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-[2]"
    >
      {flakes.map((f) =>
        f.isStar ? (
          <svg
            key={f.id}
            width={f.size}
            height={f.size}
            viewBox="0 0 24 24"
            className="snowflake"
            style={{
              left: `${f.left}%`,
              opacity: f.opacity,
              top: reducedMotion ? `${f.topOffset}%` : 0,
              background: 'transparent',
              color: hero ? '#FFFFFF' : '#7CB9D4',
              filter: hero ? 'drop-shadow(0 0 4px rgba(255,255,255,0.8))' : 'drop-shadow(0 0 3px rgba(255,255,255,0.9))',
              animation: reducedMotion
                ? 'none'
                : `${f.animName} ${f.duration}s linear ${f.delay}s infinite`,
            }}
          >
            <path
              d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07M12 5l-2-2M12 5l2-2M12 19l-2 2M12 19l2 2M5 12l-2-2M5 12l-2 2M19 12l2-2M19 12l2 2"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        ) : (
          <span
            key={f.id}
            className="snowflake"
            style={{
              left: `${f.left}%`,
              width: `${f.size}px`,
              height: `${f.size}px`,
              background: hero
                ? '#FFFFFF'
                : 'rgba(255, 255, 255, 0.92)',
              boxShadow: hero
                ? f.size >= 7
                  ? '0 0 10px rgba(255,255,255,0.85)'
                  : '0 0 4px rgba(255,255,255,0.75)'
                : '0 0 6px rgba(124, 185, 212, 0.55)',
              filter: f.blur !== '0px' ? `blur(${f.blur})` : undefined,
              opacity: f.opacity,
              top: reducedMotion ? `${f.topOffset}%` : 0,
              animation: reducedMotion
                ? 'none'
                : `${f.animName} ${f.duration}s linear ${f.delay}s infinite`,
            }}
          />
        )
      )}
    </div>
  );
};
