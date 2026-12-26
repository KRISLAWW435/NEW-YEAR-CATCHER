import React from 'react';
import { Check, Lightbulb, Sparkles, Star } from 'lucide-react';

interface AnimatedGreenCheckProps {
  size?: number;
  className?: string;
}

export const AnimatedGreenCheck: React.FC<AnimatedGreenCheckProps> = ({
  size = 24,
  className = '',
}) => {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full bg-[#25A177] text-white shadow-[0_3px_10px_rgba(37,161,119,0.32)] animate-check-badge shrink-0 ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        width={Math.round(size * 0.62)}
        height={Math.round(size * 0.62)}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4.5 12.5 L9.5 17.5 L19.5 7.5" className="animate-check-stroke" />
      </svg>
    </span>
  );
};

interface SuccessCheckBurstProps {
  triggerKey: string | number;
  variant?: 'checks' | 'celebration';
}

const BURST_ITEMS = [
  { left: '8%', delay: '0ms', size: 22, kind: 'check' as const },
  { left: '26%', delay: '110ms', size: 26, kind: 'star' as const },
  { left: '52%', delay: '40ms', size: 28, kind: 'bulb' as const },
  { left: '72%', delay: '90ms', size: 24, kind: 'sparkle' as const },
  { left: '90%', delay: '160ms', size: 22, kind: 'star' as const },
];

export const SuccessCheckBurst: React.FC<SuccessCheckBurstProps> = ({
  triggerKey,
  variant = 'checks',
}) => {
  const items = variant === 'celebration' ? BURST_ITEMS : BURST_ITEMS.slice(0, 4);

  return (
    <div
      key={triggerKey}
      className="pointer-events-none absolute inset-x-0 -top-2 h-0 overflow-visible z-20"
      aria-hidden="true"
    >
      {items.map((item, idx) => {
        const isCelebration = variant === 'celebration';
        const colorClass =
          isCelebration && item.kind === 'bulb'
            ? 'bg-[#FDE047] text-[#92400E] shadow-[0_4px_14px_rgba(244,201,20,0.45)]'
            : isCelebration && item.kind === 'star'
            ? 'bg-[#F4C914] text-[#5C4400] shadow-[0_4px_12px_rgba(244,201,20,0.38)]'
            : isCelebration && item.kind === 'sparkle'
            ? 'bg-[#04898E] text-white shadow-[0_4px_12px_rgba(4,137,142,0.35)]'
            : 'bg-[#25A177] text-white shadow-[0_4px_12px_rgba(37,161,119,0.34)]';

        const iconSize = Math.round(item.size * 0.6);

        return (
          <span
            key={idx}
            style={{
              left: item.left,
              width: item.size,
              height: item.size,
              animationDelay: item.delay,
            }}
            className={`absolute inline-flex items-center justify-center rounded-full animate-check-float ${colorClass}`}
          >
            {isCelebration && item.kind === 'bulb' ? (
              <Lightbulb size={iconSize} strokeWidth={2.5} />
            ) : isCelebration && item.kind === 'star' ? (
              <Star size={iconSize} className="fill-current" />
            ) : isCelebration && item.kind === 'sparkle' ? (
              <Sparkles size={iconSize} strokeWidth={2.4} />
            ) : (
              <Check size={iconSize} strokeWidth={3.2} />
            )}
          </span>
        );
      })}
    </div>
  );
};
