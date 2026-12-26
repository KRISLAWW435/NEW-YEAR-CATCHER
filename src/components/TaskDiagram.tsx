import React from 'react';
import { LabTaskDef } from '../types';

export const TaskDiagram: React.FC<{ kind: LabTaskDef['visualDiagram'] }> = ({ kind }) => {
  return (
    <div className="rounded-xl bg-[#F4F8FB] border border-[#E5EDF2] p-3 mb-4">
      <svg viewBox="0 0 260 112" className="w-full h-auto block" aria-hidden="true">
        {/* Scene frame */}
        <rect x="6" y="6" width="248" height="100" rx="10" fill="#FFFFFF" stroke="#D5E0E8" strokeWidth="1.5" />
        {/* Axes */}
        <line x1="18" y1="22" x2="236" y2="22" stroke="#E5EDF2" strokeWidth="1" strokeDasharray="3 3" />
        <text x="16" y="18" fill="#7A8C98" fontSize="8" fontFamily="JetBrains Mono, monospace">0,0</text>
        <text x="208" y="18" fill="#7A8C98" fontSize="8" fontFamily="JetBrains Mono, monospace">x: 700</text>

        {kind === 'player' && (
          <>
            <rect x="108" y="64" width="44" height="34" rx="8" fill="#06B8BE" />
            <text x="130" y="84" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="700">player</text>
            <text x="130" y="56" textAnchor="middle" fill="#566875" fontSize="9" fontFamily="JetBrains Mono, monospace">x=310, y=410</text>
          </>
        )}

        {kind === 'move' && (
          <>
            <path d="M84 78 L46 78 M52 72 L45 78 L52 84" stroke="#04898E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <path d="M176 78 L214 78 M208 72 L215 78 L208 84" stroke="#04898E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <rect x="106" y="62" width="48" height="32" rx="8" fill="#06B8BE" />
            <text x="130" y="81" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="700">player</text>
            <text x="58" y="64" textAnchor="middle" fill="#04898E" fontSize="8" fontFamily="JetBrains Mono, monospace">-speed*dt</text>
            <text x="200" y="64" textAnchor="middle" fill="#04898E" fontSize="8" fontFamily="JetBrains Mono, monospace">+speed*dt</text>
          </>
        )}

        {(kind === 'gift' || kind === 'fall') && (
          <>
            <rect x="112" y="20" width="36" height="32" rx="6" fill="#F4C914" />
            <rect x="127" y="20" width="6" height="32" fill="#04898E" />
            <rect x="112" y="33" width="36" height="6" fill="#04898E" />
            {kind === 'fall' && (
              <>
                <path d="M130 57 L130 88 M124 82 L130 89 L136 82" stroke="#04898E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                <text x="172" y="75" fill="#04898E" fontSize="9" fontFamily="JetBrains Mono, monospace">y += 180*dt</text>
              </>
            )}
          </>
        )}

        {kind === 'respawn' && (
          <>
            <path d="M90 88 C62 88 58 26 98 26" stroke="#04898E" strokeWidth="2" strokeDasharray="4 3" fill="none" />
            <path d="M92 21 L100 26 L92 31" stroke="#04898E" strokeWidth="2" fill="none" />
            <rect x="108" y="18" width="28" height="24" rx="5" fill="#F4C914" />
            <rect x="166" y="18" width="28" height="24" rx="5" fill="#E0F5F6" stroke="#06B8BE" strokeDasharray="3 2" />
            <text x="150" y="64" textAnchor="middle" fill="#566875" fontSize="8.5" fontFamily="JetBrains Mono, monospace">random.randint(20, 640)</text>
            <text x="130" y="96" textAnchor="middle" fill="#566875" fontSize="8">ушёл ниже → наверх</text>
          </>
        )}

        {kind === 'overlap' && (
          <>
            <rect x="106" y="42" width="44" height="36" rx="6" fill="#F4C914" opacity="0.92" />
            <rect x="116" y="60" width="52" height="34" rx="8" fill="#06B8BE" opacity="0.88" />
            <rect x="116" y="60" width="34" height="18" rx="3" fill="#2DAD83" stroke="#FFFFFF" strokeWidth="1.5" />
            <text x="206" y="68" textAnchor="middle" fill="#1E8261" fontSize="9" fontWeight="700">overlaps =</text>
            <text x="206" y="80" textAnchor="middle" fill="#1E8261" fontSize="9" fontWeight="700">True!</text>
          </>
        )}

        {(kind === 'hud' || kind === 'lives' || kind === 'end') && (
          <>
            <rect x="20" y="18" width="66" height="28" rx="7" fill="#E0F5F6" stroke="#06B8BE" />
            <text x="53" y="36" textAnchor="middle" fill="#03767A" fontSize="9.5" fontWeight="700">Очки: 5</text>
            <rect x="174" y="18" width="66" height="28" rx="7" fill="#FCEAEA" stroke="#E66C6C" />
            <text x="207" y="36" textAnchor="middle" fill="#B83A3A" fontSize="9.5" fontWeight="700">
              {kind === 'end' ? 'Жизни: 0' : 'Жизни: 3'}
            </text>
            <text x="130" y="76" textAnchor="middle" fill="#26313B" fontSize="11" fontWeight="700">
              {kind === 'end' ? 'game.end("Игра окончена!")' : 'game.set_hud(score, lives)'}
            </text>
          </>
        )}

        {(kind === 'multi' || kind === 'bonus' || kind === 'hazard' || kind === 'speed') && (
          <>
            <rect x="44" y="24" width="26" height="22" rx="5" fill="#06B8BE" />
            <rect x="116" y="38" width="28" height="24" rx="5" fill="#F4C914" />
            <circle cx="198" cy="36" r="13" fill="#E66C6C" />
            <text x="57" y="64" textAnchor="middle" fill="#03767A" fontSize="8">gift +1</text>
            <text x="130" y="78" textAnchor="middle" fill="#9E7B00" fontSize="8">bonus +3</text>
            <text x="198" y="64" textAnchor="middle" fill="#B83A3A" fontSize="8">hazard -1</text>
            <text x="130" y="96" textAnchor="middle" fill="#566875" fontSize="8.5" fontFamily="JetBrains Mono, monospace">for item in items:</text>
          </>
        )}
      </svg>
    </div>
  );
};
