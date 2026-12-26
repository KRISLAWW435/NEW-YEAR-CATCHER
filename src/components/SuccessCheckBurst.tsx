import React from 'react';
import { Check } from 'lucide-react';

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
}

const BURST_ITEMS = [
  { left: '8%', delay: '0ms', size: 22 },
  { left: '26%', delay: '110ms', size: 26 },
  { left: '68%', delay: '70ms', size: 24 },
  { left: '88%', delay: '160ms', size: 20 },
];

export const SuccessCheckBurst: React.FC<SuccessCheckBurstProps> = ({ triggerKey }) => {
  return (
    <div
      key={triggerKey}
      className="pointer-events-none absolute inset-x-0 -top-2 h-0 overflow-visible z-20"
      aria-hidden="true"
    >
      {BURST_ITEMS.map((item, idx) => (
        <span
          key={idx}
          style={{
            left: item.left,
            width: item.size,
            height: item.size,
            animationDelay: item.delay,
          }}
          className="absolute inline-flex items-center justify-center rounded-full bg-[#25A177] text-white shadow-[0_4px_12px_rgba(37,161,119,0.34)] animate-check-float"
        >
          <Check size={Math.round(item.size * 0.6)} strokeWidth={3.2} />
        </span>
      ))}
    </div>
  );
};
