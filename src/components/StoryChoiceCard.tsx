import React, { useState } from 'react';
import { Lightbulb, Check } from 'lucide-react';
import { ImplicitCheckDef, ImplicitCheckOption } from '../types';

interface StoryChoiceCardProps {
  check: ImplicitCheckDef;
  initialChoiceId?: string | null;
  onSelect: (check: ImplicitCheckDef, option: ImplicitCheckOption) => void;
  compact?: boolean;
}

/**
 * Playful, natural in-story micro-choice card.
 * Never uses "test", "quiz", "correct/incorrect", or grading cues.
 */
export const StoryChoiceCard: React.FC<StoryChoiceCardProps> = ({
  check,
  initialChoiceId = null,
  onSelect,
  compact = false,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(initialChoiceId);
  const selectedOpt = check.options.find((o) => o.id === selectedId) ?? null;

  const handlePick = (opt: ImplicitCheckOption) => {
    setSelectedId(opt.id);
    onSelect(check, opt);
  };

  return (
    <div
      className={`rounded-2xl border border-[#DCE8EF] bg-[#F7FBFD] ${
        compact ? 'p-3.5' : 'p-4'
      }`}
    >
      <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#04898E] mb-1">
        <Lightbulb size={14} className="shrink-0" />
        <span>{check.kicker}</span>
      </div>
      <div className={`${compact ? 'text-[13.5px]' : 'text-[14.5px]'} font-semibold text-[#26313B] mb-2.5`}>
        {check.prompt}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {check.options.map((opt) => {
          const active = opt.id === selectedId;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handlePick(opt)}
              className={`text-left px-3 py-2.5 rounded-xl border text-[13px] font-medium transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                active
                  ? 'bg-[#E0F5F6] border-[#04898E] text-[#025A5E]'
                  : 'bg-white border-[#D5E0E8] text-[#354652] hover:bg-[#F0F7FA] hover:border-[#A8CDD3]'
              }`}
            >
              <span className="leading-snug">{opt.label}</span>
              {active && <Check size={15} className="shrink-0 mt-0.5 text-[#04898E]" />}
            </button>
          );
        })}
      </div>
      {selectedOpt && (
        <p className="mt-2.5 text-[12.5px] leading-relaxed text-[#465966]">
          {selectedOpt.reaction}
        </p>
      )}
    </div>
  );
};
