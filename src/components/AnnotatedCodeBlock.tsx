import React from 'react';
import { AnnotatedCodeLine, AnnotatedCodeToken } from '../types';

interface AnnotatedCodeBlockProps {
  lines: AnnotatedCodeLine[];
  compact?: boolean;
}

const getToneClasses = (tone: AnnotatedCodeToken['tone']) => {
  switch (tone) {
    case 'keyword':
      return {
        label: 'bg-[#DFF4F5] border-[#8DD0D5] text-[#015B5F]',
        stem: 'bg-[#7AC4CA]',
        code: 'bg-[#F0FAFB] border-[#B2E1E5] text-[#025A5E]',
      };
    case 'operator':
      return {
        label: 'bg-[#FEF5D3] border-[#E7C65E] text-[#664A00]',
        stem: 'bg-[#DFBC52]',
        code: 'bg-[#FFFDF3] border-[#F0D889] text-[#7A5600]',
      };
    case 'object':
      return {
        label: 'bg-[#EAF3FC] border-[#A9CBEB] text-[#174873]',
        stem: 'bg-[#94BCE3]',
        code: 'bg-[#F5FAFF] border-[#C5DDF4] text-[#15426B]',
      };
    case 'punctuation':
      return {
        label: 'bg-[#F1F5F8] border-[#CBD8E2] text-[#415666]',
        stem: 'bg-[#B9C9D6]',
        code: 'bg-[#F8FAFC] border-[#D5E0E8] text-[#2B3B48]',
      };
    case 'value':
    default:
      return {
        label: 'bg-[#E5F6EE] border-[#9CD9BA] text-[#12593E]',
        stem: 'bg-[#86CEA9]',
        code: 'bg-[#F3FBF7] border-[#BDE8D2] text-[#10573C]',
      };
  }
};

export const AnnotatedCodeBlock: React.FC<AnnotatedCodeBlockProps> = ({
  lines,
  compact = false,
}) => {
  return (
    <div
      className={`rounded-2xl bg-white border border-[#BFE6E8] ${
        compact ? 'p-3.5 space-y-3.5' : 'p-4 md:p-5 space-y-4'
      } overflow-x-auto`}
    >
      {lines.map((line, lineIdx) => {
        const hasIndent = Boolean(line.indent && line.indent > 0);
        return (
          <div
            key={lineIdx}
            className={`flex flex-wrap items-end ${
              compact ? 'gap-x-1.5 gap-y-2.5' : 'gap-x-2 gap-y-3'
            } ${
              hasIndent
                ? line.indent && line.indent >= 8
                  ? 'pl-8 md:pl-12 border-l-2 border-dashed border-[#8DD0D5]'
                  : 'pl-4 md:pl-7 border-l-2 border-dashed border-[#8DD0D5]'
                : ''
            }`}
          >
            {hasIndent && (
              <span
                title="Сдвиг строки вправо"
                className="self-center mr-0.5 px-1.5 py-0.5 rounded bg-[#EEF6F9] border border-[#CBE0E8] text-[11px] font-semibold text-[#3C6875] whitespace-nowrap"
              >
                {line.indent} проб. →
              </span>
            )}

            {line.tokens.map((tok, tokIdx) => {
              const classes = getToneClasses(tok.tone);
              return (
                <div
                  key={`${tok.code}-${tokIdx}`}
                  className="inline-flex flex-col items-center shrink-0"
                >
                  <span
                    className={`rounded-md border font-sans font-bold leading-tight text-center ${
                      compact
                        ? 'px-1.5 py-0.5 text-[11px] max-w-[140px]'
                        : 'px-2 py-0.5 text-[12px] md:text-[12.5px] max-w-[175px]'
                    } ${classes.label}`}
                  >
                    ({tok.label})
                  </span>
                  <span
                    aria-hidden="true"
                    className={`w-[1.5px] ${compact ? 'h-1.5' : 'h-2'} ${classes.stem}`}
                  />
                  <code
                    className={`font-mono font-bold rounded-lg border leading-snug whitespace-pre ${
                      compact
                        ? 'px-2 py-0.5 text-[13.5px]'
                        : 'px-2.5 py-1 text-[16px] md:text-[18px]'
                    } ${classes.code}`}
                  >
                    {tok.code}
                  </code>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};
