import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignLeft,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BookmarkCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Dices,
  HelpCircle,
  Info,
  Lock,
  Palette,
  Play,
  RotateCcw,
  RotateCw,
  Save,
  Sparkles,
  Terminal,
  Trees,
  TriangleAlert,
  Trophy,
  Wand2,
  Zap,
} from 'lucide-react';
import { CODING_IMPLICIT_CHECKS, LAB_TASKS } from '../data/curriculum';
import {
  AssetRecord,
  FriendlyPythonError,
  ImplicitCheckDef,
  ImplicitCheckOption,
  LearningEvent,
  ProgressRecord,
  ProjectRecord,
  SaveStatus,
} from '../types';
import { GameEngine, GameEngineSnapshot } from '../services/gameEngine';
import { sharedPythonRuntime } from '../services/pythonRuntime';
import { translatePythonError } from '../services/pythonErrors';
import {
  autoFixIndentation,
  fixEmptyBlockAfterColon,
  lintPythonBeforeRun,
} from '../services/pythonLint';
import { soundEffects } from '../services/soundEffects';
import { GameCanvas } from './GameCanvas';
import { LabStepInteractiveDemo } from './LabStepInteractiveDemo';
import { ScaffoldCodeStudio, splitCodeIntoZones } from './ScaffoldCodeStudio';
import { AnimatedGreenCheck, SuccessCheckBurst } from './SuccessCheckBurst';
import { StoryChoiceCard } from './StoryChoiceCard';

interface GameLabProps {
  project: ProjectRecord;
  progress: ProgressRecord;
  assets: AssetRecord[];
  events?: LearningEvent[];
  initialTaskId?: string;
  saveStatus: SaveStatus;
  onCodeChange: (taskId: string, code: string) => void;
  onCodeRun: (opts: {
    taskId: string;
    code: string;
    ok: boolean;
    passedTask: boolean;
    errorType?: string;
    errorMessage?: string;
    fixedAfterError: boolean;
    hintUsed: boolean;
    durationSec: number;
  }) => void;
  onHintOpened: (taskId: string, level: 1 | 2 | 3) => void;
  onLogEvent?: (
    type: LearningEvent['type'],
    taskId?: string,
    payload?: Record<string, string | number | boolean | null>
  ) => void;
  onGoAssets: () => void;
  onGoAssembly: () => void;
  onBackMap: () => void;
}

const stripPythonComments = (code: string): string =>
  code
    .split('\n')
    .map((line) => {
      let inSingle = false;
      let inDouble = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === "'" && !inDouble) inSingle = !inSingle;
        else if (ch === '"' && !inSingle) inDouble = !inDouble;
        else if (ch === '#' && !inSingle && !inDouble) {
          return line.slice(0, i).trimEnd();
        }
      }
      return line.trimEnd();
    })
    .filter((line) => line.trim().length > 0)
    .join('\n')
    .trim();

const CleanPythonBlock: React.FC<{ code: string; compact?: boolean }> = ({
  code,
  compact = false,
}) => {
  const lines = code.split('\n');
  return (
    <div
      className={`rounded-xl bg-[#FAFCFE] border border-[#C6E2E6] overflow-x-auto ${
        compact ? 'px-3 py-2.5' : 'px-4 py-3.5'
      }`}
    >
      <div className="font-mono space-y-1">
        {lines.map((line, idx) => (
          <div
            key={idx}
            className={`flex items-baseline gap-3 whitespace-pre leading-relaxed ${
              compact ? 'text-[13.5px]' : 'text-[16px] md:text-[17px]'
            }`}
          >
            <span
              aria-hidden="true"
              className="select-none text-[#8BA1B0] text-[12px] w-4 text-right shrink-0 tabular-nums"
            >
              {idx + 1}
            </span>
            <code className="font-semibold text-[#16363A]">{line}</code>
          </div>
        ))}
      </div>
    </div>
  );
};

const Magic620Hint: React.FC = () => {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const visible = hovered || pinned;

  const updatePosition = () => {
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const tooltipWidth = 256;
    const margin = 12;
    const centerX = rect.left + rect.width / 2;
    const clampedLeft = Math.max(
      margin + tooltipWidth / 2,
      Math.min(window.innerWidth - margin - tooltipWidth / 2, centerX)
    );
    setCoords({ top: rect.top - 8, left: clampedLeft });
  };

  useEffect(() => {
    if (!visible) return;
    updatePosition();
    const onScrollOrResize = () => updatePosition();
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [visible]);

  useEffect(() => {
    if (!pinned) return;
    const onDocPointer = (e: PointerEvent) => {
      if (btnRef.current && !btnRef.current.contains(e.target as Node)) {
        setPinned(false);
      }
    };
    document.addEventListener('pointerdown', onDocPointer);
    return () => document.removeEventListener('pointerdown', onDocPointer);
  }, [pinned]);

  return (
    <span className="inline-flex items-center">
      <button
        ref={btnRef}
        type="button"
        onMouseEnter={() => {
          setHovered(true);
          updatePosition();
        }}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => {
          setHovered(true);
          updatePosition();
        }}
        onBlur={() => setHovered(false)}
        onClick={() => {
          setPinned((v) => !v);
          updatePosition();
        }}
        aria-label="Почему справа число 620?"
        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-white border border-[#D5E0E8] hover:border-[#04898E] font-mono text-[11.5px] sm:text-[12px] font-bold text-[#3D4E5B] cursor-help whitespace-nowrap shrink-0 tabular-nums"
      >
        <span>620</span>
        <Info size={11} className="text-[#04898E] shrink-0" />
      </button>

      {visible &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="tooltip"
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              transform: 'translate(-50%, -100%)',
            }}
            className="pointer-events-none z-[9999] w-64 px-3 py-2 rounded-xl bg-[#1D2A35] text-white font-sans text-[12.5px] font-medium leading-snug whitespace-normal shadow-[0_12px_30px_rgba(15,23,42,0.28)]"
          >
            <strong>620</strong> = ширина поля (700) минус ширина героя (80), чтобы не уехал за правый край.
          </div>,
          document.body
        )}
    </span>
  );
};

const TASK2_DROP_XS = [115, 495, 275];

const Task2CyclePreviewCard: React.FC<{ includeRandomInLoop?: boolean }> = ({
  includeRandomInLoop = false,
}) => {
  const [playing, setPlaying] = useState(false);
  const [activePhase, setActivePhase] = useState<-1 | 0 | 1 | 2 | 3>(-1);
  const [dropIndex, setDropIndex] = useState(0);
  const [giftYPercent, setGiftYPercent] = useState(14);
  const [currentXLabel, setCurrentXLabel] = useState<number>(300);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => clearTimers, []);

  const schedule = (ms: number, fn: () => void) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  };

  const startDemo = () => {
    clearTimers();
    setPlaying(true);

    TASK2_DROP_XS.forEach((nextX, idx) => {
      const base = idx * 1050;
      const startX = includeRandomInLoop ? (idx === 0 ? 300 : TASK2_DROP_XS[idx - 1]) : 300;
      schedule(base, () => {
        setDropIndex(idx);
        setCurrentXLabel(startX);
        setGiftYPercent(10);
        setActivePhase(0);
      });
      schedule(base + 120, () => {
        setGiftYPercent(84);
      });
      schedule(base + 560, () => {
        setActivePhase(1);
      });
      schedule(base + 730, () => {
        setActivePhase(2);
        setGiftYPercent(4);
      });
      if (includeRandomInLoop) {
        schedule(base + 880, () => {
          setActivePhase(3);
          setCurrentXLabel(nextX);
        });
      }
    });

    schedule(TASK2_DROP_XS.length * 1050 + 350, () => {
      setPlaying(false);
      setActivePhase(-1);
      setGiftYPercent(14);
      setCurrentXLabel(300);
    });
  };

  const leftPercent = !includeRandomInLoop
    ? 46
    : currentXLabel === 115
    ? 16
    : currentXLabel === 495
    ? 74
    : currentXLabel === 275
    ? 42
    : 46;

  const steps = includeRandomInLoop
    ? [
        { id: 0, label: '1. Падает (y +=)' },
        { id: 1, label: '2. Низ (y > 520)' },
        { id: 2, label: '3. Верх (y = -40)' },
        { id: 3, label: '4. Новый 🎲 x' },
      ]
    : [
        { id: 0, label: '1. Падает (y +=)' },
        { id: 1, label: '2. Низ (y > 520)' },
        { id: 2, label: '3. Верх (y = -40)' },
      ];

  return (
    <div className="rounded-xl bg-[#F4F8FB] border border-[#DCE6EE] px-3.5 py-2.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11.5px] font-bold uppercase tracking-wide text-[#566875]">
          {includeRandomInLoop ? 'Цикл падения и новый 🎲 x' : 'Цикл падения подарка'}
        </div>
        <button
          type="button"
          onClick={startDemo}
          className="h-7 px-2.5 rounded-lg bg-white hover:bg-[#E9F6F7] border border-[#B9DCE0] text-[#026468] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Play size={12} className="fill-current" />
          <span>{playing ? `Падение ${dropIndex + 1} из 3…` : 'Вот так должно получиться'}</span>
        </button>
      </div>

      {/* Cycle stages with return arrow */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-1">
          {steps.map((st, idx) => {
            const lit = activePhase === st.id;
            return (
              <React.Fragment key={st.id}>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md border font-mono text-[11.5px] font-bold leading-snug transition-all ${
                    lit
                      ? 'bg-[#04898E] border-[#04898E] text-white shadow-sm scale-[1.03]'
                      : idx === 3
                      ? 'bg-[#DDF4ED] border-[#9EDBC7] text-[#134734]'
                      : idx === 0
                      ? 'bg-[#E0F5F6] border-[#9CDCDF] text-[#026468]'
                      : 'bg-white border-[#D5E0E8] text-[#3D4E5B]'
                  }`}
                >
                  {st.label}
                </span>
                {idx < steps.length - 1 && (
                  <span className="text-[#8CA0AE] font-bold text-[12px]" aria-hidden="true">
                    →
                  </span>
                )}
              </React.Fragment>
            );
          })}
        </div>
        <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#026468] pl-1">
          <RotateCw size={12} className={playing ? 'animate-spin' : ''} />
          <span>
            {includeRandomInLoop
              ? 'И снова к шагу 1 — каждый раз с новым x по ширине'
              : 'И снова к шагу 1 — подарок падает по одной дорожке x'}
          </span>
        </div>
      </div>

      {/* Mini animated drop preview */}
      <div className="relative h-16 rounded-lg bg-gradient-to-b from-[#0E2433] to-[#1A394D] border border-[#2C5168] overflow-hidden select-none">
        <div className="absolute top-1 left-2 text-[10px] font-mono font-bold text-[#9ED8DD]">
          y = 0 (верх)
        </div>
        <div className="absolute bottom-1 left-2 text-[10px] font-mono font-bold text-[#9ED8DD]">
          y = 520 (низ)
        </div>
        <div className="absolute top-1 right-2 px-1.5 py-0.5 rounded bg-[#0A1A26]/75 border border-[#3E6A85] font-mono text-[10.5px] font-bold text-[#A5F0D8] tabular-nums">
          gift.x = {currentXLabel}
        </div>
        <div
          style={{
            left: `${leftPercent}%`,
            top: `${giftYPercent}%`,
            transition: activePhase === 2 ? 'none' : 'top 420ms linear, left 180ms ease-out',
          }}
          className="absolute -translate-x-1/2 text-[18px] leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
        >
          🎁
        </div>
      </div>
    </div>
  );
};

const Task3CatchPreviewCard: React.FC = () => {
  const [phase, setPhase] = useState<'idle' | 'drop' | 'score' | 'popup' | 'sound'>('idle');
  const [scoreNum, setScoreNum] = useState(0);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => clearTimers, []);

  const schedule = (ms: number, fn: () => void) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  };

  const playDemo = () => {
    clearTimers();
    setScoreNum(0);
    setPhase('drop');

    schedule(650, () => {
      setPhase('score');
      setScoreNum(1);
    });
    schedule(1200, () => {
      setPhase('popup');
    });
    schedule(1750, () => {
      setPhase('sound');
      soundEffects.play('catch');
    });
    schedule(2950, () => {
      setPhase('idle');
      setScoreNum(0);
    });
  };

  const playing = phase !== 'idle';
  const chips = [
    { id: 'overlap', label: '🎁 + 🧍', active: phase === 'drop', tone: 'teal' },
    { id: 'score', label: '+1 очко', active: phase === 'score', tone: 'mint' },
    { id: 'sound', label: '🔔 звук', active: phase === 'sound', tone: 'teal' },
    { id: 'popup', label: '✨ "+1" (движок)', active: phase === 'popup', tone: 'amber' },
  ] as const;

  return (
    <div className="rounded-xl bg-[#F4F8FB] border border-[#DCE6EE] px-3.5 py-2.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11.5px] font-bold uppercase tracking-wide text-[#566875]">
          Отклик на поимку
        </div>
        <button
          type="button"
          onClick={playDemo}
          className="h-7 px-2.5 rounded-lg bg-white hover:bg-[#E9F6F7] border border-[#B9DCE0] text-[#026468] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Play size={12} className="fill-current" />
          <span>{playing ? 'Идёт пример…' : 'Посмотреть пример поимки'}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {chips.map((ch, idx) => {
          const baseCls =
            ch.tone === 'mint'
              ? 'bg-[#DDF4ED] border-[#9EDBC7] text-[#134734]'
              : ch.tone === 'amber'
              ? 'bg-[#FEF6D4] border-[#E8C55A] text-[#5C4400]'
              : 'bg-[#E0F5F6] border-[#9CDCDF] text-[#026468]';
          return (
            <React.Fragment key={ch.id}>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-md border font-mono text-[12px] font-bold leading-snug transition-all ${baseCls} ${
                  ch.active ? 'ring-2 ring-[#04898E] scale-[1.06] shadow-sm' : ''
                }`}
              >
                {ch.label}
              </span>
              {idx === 0 && (
                <span className="text-[#8CA0AE] font-bold text-[12px]" aria-hidden="true">
                  →
                </span>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Mini live stage */}
      <div className="relative h-16 rounded-lg bg-gradient-to-b from-[#0E2433] to-[#1A394D] border border-[#2C5168] overflow-hidden select-none">
        <div
          className={`absolute top-1.5 left-2.5 px-2 py-0.5 rounded bg-[#0A1A26]/80 border font-mono text-[11px] font-bold tabular-nums transition-all ${
            phase === 'score'
              ? 'border-[#3BE8B0] text-[#7BF4CB] scale-105'
              : 'border-[#3E6A85] text-[#DCEEF5]'
          }`}
        >
          Очки: {scoreNum}
        </div>

        <div
          style={{
            top: phase === 'idle' ? '10%' : phase === 'drop' ? '44%' : '-30%',
            opacity: phase === 'score' || phase === 'popup' || phase === 'sound' ? 0 : 1,
            transition: 'top 520ms ease-in, opacity 180ms ease-out',
          }}
          className="absolute left-1/2 -translate-x-1/2 text-[17px] leading-none"
        >
          🎁
        </div>

        <div className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[22px] leading-none">
          ⛄
        </div>

        {(phase === 'popup' || phase === 'sound') && (
          <div
            className="absolute left-1/2 -translate-x-1/2 font-mono text-[13px] font-extrabold text-[#FFE57A] drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)] transition-all"
            style={{ top: phase === 'sound' ? '10%' : '26%' }}
          >
            +1
          </div>
        )}

        {phase === 'sound' && (
          <div className="absolute bottom-1.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#04898E]/90 text-white font-mono text-[11px] font-bold">
            <span>🔔 catch</span>
          </div>
        )}
      </div>
    </div>
  );
};

const Task2CodeTranslationMini: React.FC<{
  giftX: number;
  understood: boolean;
  onUnderstand: () => void;
  onOpenBreakdown: () => void;
  onOpenPlay: () => void;
}> = ({ giftX, understood, onUnderstand, onOpenBreakdown, onOpenPlay }) => (
  <div className="rounded-xl bg-[#F4F8FB] border border-[#CFE0E8] px-4 py-3 space-y-2.5 animate-pop-subtle">
    <div className="space-y-1 text-[14px] leading-snug text-[#1D2A35]">
      <div className="flex items-baseline gap-2">
        <span className="font-mono text-[12px] font-bold text-[#04898E] shrink-0">1</span>
        <span>
          Подарок появился наверху, в точке <strong className="font-mono text-[#026468]">x = {giftX}</strong>.
        </span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="font-mono text-[12px] font-bold text-[#04898E] shrink-0">2</span>
        <span>Каждый кадр он падает вниз на скорость × время.</span>
      </div>
    </div>

    <div className="pt-1 flex flex-wrap items-center justify-between gap-2.5">
      <button
        type="button"
        onClick={onOpenBreakdown}
        className="text-[13px] font-semibold text-[#026468] hover:text-[#04898E] underline underline-offset-2 cursor-pointer whitespace-nowrap"
      >
        Подробный разбор →
      </button>

      {!understood ? (
        <button
          type="button"
          onClick={onUnderstand}
          className="frost-btn frost-btn-accent h-9 px-4 rounded-lg text-white font-bold text-[13.5px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <CheckCircle2 size={15} className="relative z-10" />
          <span className="relative z-10">Понятно, дальше</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onOpenPlay}
          className="h-9 px-3.5 rounded-lg bg-[#DDF4ED] hover:bg-[#CBECE2] border border-[#25A177]/45 text-[#134734] font-bold text-[13px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Play size={13} className="fill-current" />
          <span>Поиграть и попробовать 3 позиции</span>
        </button>
      )}
    </div>
  </div>
);

const Task2CodeTranslationFull: React.FC<{
  giftX: number;
  giftSpeed: number;
  understood: boolean;
  positionsCount: number;
  onUnderstand: () => void;
  onOpenPlay: () => void;
}> = ({ giftX, giftSpeed, understood, positionsCount, onUnderstand, onOpenPlay }) => (
  <div className="rounded-2xl bg-[#FFFDF4] border-2 border-[#E8C55A]/80 p-4 md:p-5 space-y-4 animate-pop-subtle">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <span className="text-[20px] leading-none" aria-hidden="true">
          🧠
        </span>
        <div>
          <h3 className="text-[16.5px] font-bold text-[#3D2E00] leading-snug">
            Подробный разбор строк
          </h3>
          <p className="text-[13px] text-[#6B5300]">
            Перевод каждой части кода на простой язык
          </p>
        </div>
      </div>
      {understood && (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#DDF4ED] border border-[#25A177]/45 text-[#134734] text-[12.5px] font-bold whitespace-nowrap">
          <CheckCircle2 size={14} className="text-[#1E8261]" />
          <span>Перевод разобран</span>
        </span>
      )}
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {/* Slot 1 translation */}
      <div className="rounded-xl bg-white border border-[#EED98F] p-3.5 space-y-2.5">
        <div className="flex items-center gap-2 text-[13px] font-bold text-[#026468]">
          <span className="w-5 h-5 rounded-full bg-[#04898E] text-white text-[11.5px] font-bold flex items-center justify-center shrink-0">
            1
          </span>
          <span>Создание подарка</span>
        </div>
        <div className="px-2.5 py-1.5 rounded-lg bg-[#F4F8FB] border border-[#DCE6EE] font-mono text-[12.5px] font-bold text-[#1D2A35] overflow-x-auto whitespace-nowrap">
          gift = game.create_sprite(&quot;gift&quot;, x={giftX}, y=0)
        </div>
        <ul className="space-y-1.5 text-[13px] text-[#2B3945] leading-snug">
          <li>
            <span aria-hidden="true">📦</span>{' '}
            <code className="font-mono font-bold text-[#026468]">gift</code> — имя коробочки, где хранится подарок
          </li>
          <li>
            <code className="font-mono font-bold text-[#026468]">=</code> — «положить в коробку»
          </li>
          <li>
            <span aria-hidden="true">🎨</span>{' '}
            <code className="font-mono font-bold text-[#026468]">
              game.create_sprite(&quot;gift&quot;, x={giftX}, y=0)
            </code>{' '}
            — команда движка: «нарисуй картинку с именем gift в позиции x={giftX}, y=0»
          </li>
          <li>
            <span aria-hidden="true">📍</span>{' '}
            <code className="font-mono font-bold text-[#026468]">x={giftX}</code> — {giftX} пикселей от левого края (горизонталь)
          </li>
          <li>
            <span aria-hidden="true">📍</span>{' '}
            <code className="font-mono font-bold text-[#026468]">y=0</code> — самый верх экрана (вертикаль)
          </li>
        </ul>
        <div className="pt-2 border-t border-[#F0E3B4] text-[12.5px] font-semibold text-[#134734]">
          Итог: мы создали подарок и поставили его наверху в позиции x={giftX}.
        </div>
      </div>

      {/* Slot 2 translation */}
      <div className="rounded-xl bg-white border border-[#EED98F] p-3.5 space-y-2.5">
        <div className="flex items-center gap-2 text-[13px] font-bold text-[#026468]">
          <span className="w-5 h-5 rounded-full bg-[#04898E] text-white text-[11.5px] font-bold flex items-center justify-center shrink-0">
            2
          </span>
          <span>Падение</span>
        </div>
        <div className="px-2.5 py-1.5 rounded-lg bg-[#F4F8FB] border border-[#DCE6EE] font-mono text-[12.5px] font-bold text-[#1D2A35] overflow-x-auto whitespace-nowrap">
          gift.y += gift_speed * dt
        </div>
        <ul className="space-y-1.5 text-[13px] text-[#2B3945] leading-snug">
          <li>
            <span aria-hidden="true">📍</span>{' '}
            <code className="font-mono font-bold text-[#026468]">gift.y</code> — вертикальная позиция подарка (где он сейчас по высоте)
          </li>
          <li>
            <span aria-hidden="true">➕</span>{' '}
            <code className="font-mono font-bold text-[#026468]">+=</code> — «прибавить к тому, что уже есть»
          </li>
          <li>
            <span aria-hidden="true">⚡</span>{' '}
            <code className="font-mono font-bold text-[#026468]">gift_speed</code> — скорость падения (число из настроек: {giftSpeed})
          </li>
          <li>
            <span aria-hidden="true">⏱️</span>{' '}
            <code className="font-mono font-bold text-[#026468]">dt</code> — крошечный кусочек секунды (для плавности)
          </li>
        </ul>
        <div className="pt-2 border-t border-[#F0E3B4] text-[12.5px] font-semibold text-[#134734]">
          Итог: каждый кадр прибавляем к y подарка скорость × время → он движется вниз.
        </div>
      </div>
    </div>

    <div className="rounded-xl bg-[#EEF8F8] border border-[#BDE4E7] px-3.5 py-2.5 space-y-1 text-[13.5px] text-[#153E42]">
      <div className="font-bold">
        <span aria-hidden="true">🎯</span> Мы создали объект (подарок) и сказали движку: двигай его вниз каждый кадр.
      </div>
      <div>
        <span aria-hidden="true">🔗</span> <strong>Код = инструкция для движка, что делать с картинкой.</strong>
      </div>
    </div>

    <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
      {!understood ? (
        <button
          type="button"
          onClick={onUnderstand}
          className="frost-btn frost-btn-accent h-11 px-6 rounded-xl text-white font-bold text-[15px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ml-auto"
        >
          <CheckCircle2 size={17} className="relative z-10" />
          <span className="relative z-10">Понятно, дальше</span>
        </button>
      ) : (
        <>
          <span className="text-[13px] font-semibold text-[#134734]">
            {positionsCount >= 3
              ? 'Отлично! Все 3 позиции проверены.'
              : `Проверено позиций: ${Math.min(3, positionsCount)} из 3`}
          </span>
          <button
            type="button"
            onClick={onOpenPlay}
            className="frost-btn frost-btn-accent h-11 px-5 rounded-xl text-white font-bold text-[14.5px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Play size={16} className="relative z-10 fill-current" />
            <span className="relative z-10">Поиграть и попробовать 3 позиции</span>
          </button>
        </>
      )}
    </div>
  </div>
);

function isSoftChoiceFeedback(text: string): boolean {
  return (
    text.includes('точно ли вниз') ||
    text.includes('Выбери "RIGHT"') ||
    text.includes('Поменяй -= на +=') ||
    text.includes('Поменяй += на -=') ||
    text.includes('знаком >=') ||
    text.includes('выбери "catch"') ||
    text.includes('выбери "hit"') ||
    text.includes('выбери "bonus"') ||
    text.includes('выбери праздничный "bonus"') ||
    text.includes('выбери score += 3') ||
    text.includes('прилипать или вылезать') ||
    text.includes('перепутаны переменные')
  );
}

export const GameLab: React.FC<GameLabProps> = ({
  project,
  progress,
  assets,
  events = [],
  initialTaskId,
  saveStatus,
  onCodeChange,
  onCodeRun,
  onHintOpened,
  onLogEvent,
  onGoAssets,
  onGoAssembly,
  onBackMap,
}) => {
  const initialId = initialTaskId || progress.currentTaskId || LAB_TASKS[0].id;
  const [taskId, setTaskId] = useState(initialId);
  const [labPhase, setLabPhase] = useState<'explain' | 'code'>(() =>
    progress.completedTasks.includes(initialId) || progress.diagnosticCompleted
      ? 'code'
      : 'explain'
  );
  const [refresherOpen, setRefresherOpen] = useState<boolean>(() => !progress.diagnosticCompleted);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2 | 3>(0);
  const [exampleInserted, setExampleInserted] = useState(false);
  const [stdout, setStdout] = useState<string[]>([]);
  const [error, setError] = useState<FriendlyPythonError | null>(null);
  const [hadErrorBefore, setHadErrorBefore] = useState(false);
  const [taskFeedback, setTaskFeedback] = useState<{ passed: boolean; text: string } | null>(null);
  const [verifiedForTest, setVerifiedForTest] = useState<boolean>(() =>
    progress.completedTasks.includes(initialId)
  );
  const [rightView, setRightView] = useState<'code' | 'game' | 'breakdown'>('code');
  const [running, setRunning] = useState(false);
  const [snapshot, setSnapshot] = useState<GameEngineSnapshot | null>(null);
  const [triedDemoMap, setTriedDemoMap] = useState<Record<string, boolean>>({});
  const [indentFeedback, setIndentFeedback] = useState(false);
  const [isScratchMode, setIsScratchMode] = useState<boolean>(() => {
    const t = LAB_TASKS.find((item) => item.id === initialId) ?? LAB_TASKS[0];
    return (t.defaultMode ?? 'scaffold') === 'scratch';
  });
  const [justPassedCelebration, setJustPassedCelebration] = useState(false);
  const [unlockPulseKey, setUnlockPulseKey] = useState(0);
  const [autoLaunchingGame, setAutoLaunchingGame] = useState(false);
  const [missionLeftReached, setMissionLeftReached] = useState(false);
  const [missionRightReached, setMissionRightReached] = useState(false);
  const [missionAwarded, setMissionAwarded] = useState(false);
  const [giftPositionsSeen, setGiftPositionsSeen] = useState<number[]>([]);
  const [translationRead, setTranslationRead] = useState(false);
  const [finaleTested, setFinaleTested] = useState(false);
  const [winTested, setWinTested] = useState(false);
  const [mirrorPlayWarning, setMirrorPlayWarning] = useState<string | null>(null);
  const [speedNote, setSpeedNote] = useState<string | null>(null);
  const taskStartedAtRef = useRef<number>(Date.now());
  const rewardTimerRef = useRef<number | null>(null);
  const rightPressStartRef = useRef<{ at: number; startX: number } | null>(null);

  const engine = useMemo(() => new GameEngine(assets), []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const taskIndex = Math.max(0, LAB_TASKS.findIndex((t) => t.id === taskId));
  const task = LAB_TASKS[taskIndex];
  const savedTaskCode = project.taskCode[task.id];
  const isUneditedLegacyStarter = Boolean(
    savedTaskCode &&
      savedTaskCode !== task.starterCode &&
      stripPythonComments(savedTaskCode) === stripPythonComments(task.starterCode)
  );
  const isLegacyOldCoreStarter = Boolean(
    savedTaskCode &&
      ((!savedTaskCode.includes('# СЛОТ 1:') &&
        savedTaskCode.includes('import random') &&
        ((task.id === 'task-2' &&
          savedTaskCode.includes('# ТВОЙ ШАГ: вместо 300 задай случайный x') &&
          savedTaskCode.includes('gift.x = 300')) ||
          (task.id === 'task-3' &&
            savedTaskCode.includes('# Образец: лёд')) ||
          (task.id === 'task-4' &&
            savedTaskCode.includes('# ТВОЙ ШАГ:') &&
            !savedTaskCode.includes('target =')) ||
          (task.id === 'task-pro-bonus' &&
            savedTaskCode.includes('popup("+3", bonus.x + 24, bonus.y)') &&
            !savedTaskCode.includes('# Эффект движка и возврат звезды наверх:') &&
            !savedTaskCode.includes('score += 3')) ||
          (task.id === 'task-pro-combo' &&
            savedTaskCode.includes('# Передай combo=combo третьим аргументом') &&
            savedTaskCode.includes('gift_speed = 200')))) ||
        (task.id === 'task-3' &&
          (savedTaskCode.includes('# Образец: лёд') ||
            savedTaskCode.includes('# ТВОЙ ШАГ (2 строки): 1) +1 очко') ||
            (savedTaskCode.includes('# ТВОЙ ШАГ: слоты 1–4') &&
              !savedTaskCode.includes('elif game.overlaps')))) ||
        (task.id === 'task-4' &&
          !savedTaskCode.includes('target =') &&
          savedTaskCode.includes('hazard')) ||
        (task.id === 'task-pro-bonus' &&
          savedTaskCode.includes('popup("+3", bonus.x + 24, bonus.y)') &&
          !savedTaskCode.includes('# Эффект движка и возврат звезды наверх:') &&
          !savedTaskCode.includes('score += 3')) ||
        (task.id === 'task-pro-combo' &&
          savedTaskCode.includes('# Передай combo=combo третьим аргументом') &&
          savedTaskCode.includes('gift_speed = 200')))
  );
  const currentCode =
    !savedTaskCode || isUneditedLegacyStarter || isLegacyOldCoreStarter
      ? task.starterCode
      : savedTaskCode;
  const isCompleted = progress.completedTasks.includes(task.id);
  const canTestGame = verifiedForTest;

  const currentSpeedValue = useMemo(() => {
    const match = currentCode.match(/^\s*speed\s*=\s*(\d+)/m);
    return match ? Number(match[1]) : null;
  }, [currentCode]);

  const currentGiftXValue = useMemo(() => {
    const match = currentCode.match(/gift\s*=\s*game\.create_sprite\([^)]*?\bx\s*=\s*(-?\d+)/);
    return match ? Number(match[1]) : null;
  }, [currentCode]);

  const coreTasks = useMemo(() => LAB_TASKS.filter((t) => !t.isOptional), []);
  const proTasks = useMemo(() => LAB_TASKS.filter((t) => t.isOptional), []);

  const zones = useMemo(() => splitCodeIntoZones(currentCode, task.id), [currentCode, task.id]);

  // Quiet live pre-run warning check
  const preWarnings = useMemo(() => lintPythonBeforeRun(currentCode), [currentCode]);

  // Remap any runtime IndentationError pointing into locked engine lines back to student's ':' block
  const effectiveError = useMemo<FriendlyPythonError | null>(() => {
    if (!error) return null;
    const inBottom = Boolean(
      error.line && zones.bottomLines.length > 0 && error.line >= zones.bottomStartLine
    );
    if (error.type === 'IndentationError' && (inBottom || error.isEmptyBlock)) {
      let headerLine = error.headerLine;
      if (
        (!headerLine || headerLine < zones.focusStartLine || headerLine >= zones.bottomStartLine) &&
        zones.focusLines.length > 0
      ) {
        for (let i = zones.focusLines.length - 1; i >= 0; i--) {
          const stripped = zones.focusLines[i].split('#')[0].trim();
          if (stripped.endsWith(':')) {
            headerLine = zones.focusStartLine + i;
            break;
          }
        }
      }
      if (headerLine && headerLine >= zones.focusStartLine && headerLine < zones.bottomStartLine) {
        const targetLine = Math.min(zones.bottomStartLine - 1, headerLine + 1);
        return {
          ...error,
          line: targetLine,
          headerLine,
          isEmptyBlock: true,
          title: 'Нужен отступ после «:»',
          friendlyMessage: `После твоей строки ${headerLine} с «:» Python ждёт команду с отступом. Добавь строку ${targetLine} с отступом в 4 пробела (вспомни тему «Отступ» из разминки).`,
        };
      }
    }
    return error;
  }, [error, zones]);

  const quickFixAction = useMemo<{
    kind: 'empty_block' | 'indent';
    headerLine?: number;
    label: string;
  } | null>(() => {
    if (effectiveError?.type === 'IndentationError') {
      if (effectiveError.isEmptyBlock && effectiveError.headerLine) {
        const targetLine = Math.min(
          Math.max(1, zones.bottomStartLine - 1),
          effectiveError.headerLine + 1
        );
        return {
          kind: 'empty_block',
          headerLine: effectiveError.headerLine,
          label: `Вставить строку ${targetLine}`,
        };
      }
      return { kind: 'indent', label: 'Починить отступ' };
    }
    if (!effectiveError && preWarnings.length > 0) {
      const w = preWarnings[0];
      if (w.fixKind === 'empty_block' && w.headerLine) {
        const targetLine = Math.min(Math.max(1, zones.bottomStartLine - 1), w.headerLine + 1);
        return {
          kind: 'empty_block',
          headerLine: w.headerLine,
          label: `Вставить строку ${targetLine}`,
        };
      }
      if (w.fixKind === 'indent') {
        return { kind: 'indent', label: 'Починить отступ' };
      }
    }
    return null;
  }, [effectiveError, preWarnings, zones.bottomStartLine]);

  // Upgrade unedited legacy starter code in IndexedDB once so inline comments persist cleanly
  useEffect(() => {
    if (isUneditedLegacyStarter) {
      onCodeChange(task.id, task.starterCode);
    }
  }, [isUneditedLegacyStarter, task.id, task.starterCode, onCodeChange]);

  useEffect(() => {
    sharedPythonRuntime.ensurePyodideLoaded();
  }, []);

  useEffect(() => {
    engine.syncAssets(assets);
    engine.onStateChange(setSnapshot);
    engine.onRuntimeError((err) => {
      const translated = translatePythonError(err);
      setError(translated);
      setHadErrorBefore(true);
    });
    engine.attachCanvas(canvasRef.current);
    return () => {
      engine.stopLoop();
      engine.attachCanvas(null);
    };
  }, [engine]);

  useEffect(() => {
    engine.syncAssets(assets);
    engine.render();
  }, [assets, engine]);

  useEffect(() => {
    if (rightView === 'game' && canvasRef.current) {
      engine.attachCanvas(canvasRef.current);
      engine.render();
    }
  }, [rightView, engine]);

  // Track edge-to-edge mission & live RIGHT-key behavioral check
  useEffect(() => {
    if (rightView !== 'game' || !snapshot) {
      rightPressStartRef.current = null;
      return;
    }
    const playerSprite = snapshot.sprites.find((s) => s.role === 'player');
    if (playerSprite) {
      if (playerSprite.x <= 24 && !missionLeftReached) {
        setMissionLeftReached(true);
      }
      if (playerSprite.x + playerSprite.width >= 676 && !missionRightReached) {
        setMissionRightReached(true);
      }

      if (task.id === 'task-1') {
        if (snapshot.rightInputActive) {
          if (!rightPressStartRef.current) {
            rightPressStartRef.current = { at: Date.now(), startX: playerSprite.x };
          } else {
            const elapsed = Date.now() - rightPressStartRef.current.at;
            if (elapsed >= 150) {
              const delta = playerSprite.x - rightPressStartRef.current.startX;
              if (delta < -1) {
                setMirrorPlayWarning(
                  'Нажата кнопка вправо (→), но герой поехал влево! Проверь в коде, не остался ли знак -= вместо +=.'
                );
              } else if (delta <= 1 && playerSprite.x < 605) {
                setMirrorPlayWarning(
                  'Нажата кнопка вправо (→), но герой стоит на месте! Проверь условие "RIGHT" и += в коде.'
                );
              } else if (delta > 1) {
                setMirrorPlayWarning(null);
              }
            }
          }
        } else {
          rightPressStartRef.current = null;
        }
      }
    }
  }, [rightView, snapshot, missionLeftReached, missionRightReached, task.id]);

  const giftRespawns = snapshot?.giftRespawns ?? [];
  const giftBoundaryIssue =
    task.testMission?.checkKind === 'gift_fall' &&
    giftRespawns.some((x) => x < 15 || x > 650);

  const isMissionDone = useMemo(() => {
    const kind = task.testMission?.checkKind;
    if (!kind) return false;
    if (kind === 'gift_positions') {
      return giftPositionsSeen.length >= 3;
    }
    if (!snapshot) return false;
    switch (kind) {
      case 'edge_to_edge':
        return missionLeftReached && missionRightReached;
      case 'gift_fall': {
        const respawns = snapshot.giftRespawns ?? [];
        const unique = new Set(respawns);
        const allSafe = respawns.every((x) => x >= 15 && x <= 650);
        return respawns.length >= 3 && unique.size >= 2 && allSafe;
      }
      case 'score_gain':
        return snapshot.score >= 1;
      case 'collision_both':
        return snapshot.score >= 3 && (snapshot.livesChanged || snapshot.lives < 3 || snapshot.hazardHits >= 1);
      case 'effects_both':
        return snapshot.popupCalls >= 1 && (snapshot.score >= 1 || snapshot.hazardHits >= 1 || snapshot.livesChanged);
      case 'hazard_or_play':
        return snapshot.hazardHits >= 1 || snapshot.playerMoved;
      case 'hud_alive':
        return (
          (snapshot.hudCalls > 0 && winTested && finaleTested) ||
          (snapshot.hudCalls > 0 && snapshot.score >= 2) ||
          (snapshot.hudCalls > 0 && (finaleTested || winTested) && snapshot.ended)
        );
      case 'bonus_score':
        return snapshot.score >= 3;
      case 'combo_play':
        return snapshot.maxCombo >= 2;
      case 'multi_gift':
        return snapshot.sprites.filter((s) => s.role === 'gift').length >= 3 && snapshot.giftMoved;
      default:
        return false;
    }
  }, [
    task.testMission?.checkKind,
    snapshot,
    missionLeftReached,
    missionRightReached,
    giftPositionsSeen,
    finaleTested,
    winTested,
  ]);

  useEffect(() => {
    if (rightView === 'game' && isMissionDone && !missionAwarded) {
      setMissionAwarded(true);
      soundEffects.playFeedback('success');
    }
  }, [rightView, isMissionDone, missionAwarded]);

  const clearRewardTimer = () => {
    if (rewardTimerRef.current) {
      window.clearTimeout(rewardTimerRef.current);
      rewardTimerRef.current = null;
    }
    setAutoLaunchingGame(false);
  };

  useEffect(() => {
    return () => {
      if (rewardTimerRef.current) {
        window.clearTimeout(rewardTimerRef.current);
      }
    };
  }, []);

  const prevInitialTaskRef = useRef(initialTaskId);
  useEffect(() => {
    if (
      initialTaskId &&
      initialTaskId !== prevInitialTaskRef.current &&
      LAB_TASKS.some((t) => t.id === initialTaskId)
    ) {
      prevInitialTaskRef.current = initialTaskId;
      clearRewardTimer();
      const nextTask = LAB_TASKS.find((t) => t.id === initialTaskId) ?? LAB_TASKS[0];
      setTaskId(initialTaskId);
      setLabPhase(
        progress.completedTasks.includes(initialTaskId) || progress.diagnosticCompleted
          ? 'code'
          : 'explain'
      );
      setRefresherOpen(!progress.diagnosticCompleted);
      setHintLevel(0);
      setIsScratchMode((nextTask.defaultMode ?? 'scaffold') === 'scratch');
      setExampleInserted(false);
      setError(null);
      setTaskFeedback(null);
      setJustPassedCelebration(false);
      setHadErrorBefore(false);
      setStdout([]);
      setRightView('code');
      setVerifiedForTest(progress.completedTasks.includes(initialTaskId));
      setMissionLeftReached(false);
      setMissionRightReached(false);
      setMissionAwarded(false);
      setGiftPositionsSeen([]);
      setTranslationRead(false);
      setFinaleTested(false);
      setWinTested(false);
      setMirrorPlayWarning(null);
      setSpeedNote(null);
      taskStartedAtRef.current = Date.now();
      engine.stopLoop();
      engine.resetWorld();
    }
  }, [initialTaskId, progress.completedTasks, progress.diagnosticCompleted, engine]);

  const switchTask = (nextId: string) => {
    soundEffects.stopFeedback();
    clearRewardTimer();
    const nextTask = LAB_TASKS.find((t) => t.id === nextId) ?? LAB_TASKS[0];
    setTaskId(nextId);
    setLabPhase(
      progress.completedTasks.includes(nextId) || progress.diagnosticCompleted
        ? 'code'
        : 'explain'
    );
    setRefresherOpen(!progress.diagnosticCompleted);
    setHintLevel(0);
    setIsScratchMode((nextTask.defaultMode ?? 'scaffold') === 'scratch');
    setExampleInserted(false);
    setError(null);
    setTaskFeedback(null);
    setJustPassedCelebration(false);
    setHadErrorBefore(false);
    setStdout([]);
    setRightView('code');
    setVerifiedForTest(progress.completedTasks.includes(nextId));
    setMissionLeftReached(false);
    setMissionRightReached(false);
    setMissionAwarded(false);
    setGiftPositionsSeen([]);
    setTranslationRead(false);
    setFinaleTested(false);
    setWinTested(false);
    setMirrorPlayWarning(null);
    setSpeedNote(null);
    taskStartedAtRef.current = Date.now();
    engine.stopLoop();
    engine.resetWorld();
  };

  const handleOpenHint = (level: 1 | 2 | 3) => {
    setHintLevel(level);
    onHintOpened(task.id, level);
  };

  const handleImplicitCodingChoice = (check: ImplicitCheckDef, option: ImplicitCheckOption) => {
    onLogEvent?.('implicit_check', check.stepId, {
      checkId: check.id,
      domain: check.domain,
      skill: check.skill,
      choiceId: option.id,
      choiceLabel: option.label,
      optimal: option.optimal,
      promptShort: check.prompt,
      mentorNote: check.mentorLabel,
    });
  };

  const handleInsertExample = () => {
    onHintOpened(task.id, 3);
    onCodeChange(task.id, task.solutionCode);
    setExampleInserted(true);
    setError(null);
    setVerifiedForTest(false);
    setJustPassedCelebration(false);
    clearRewardTimer();
    setTaskFeedback({
      passed: false,
      text: 'Пример кода подставлен. Прочитай новые строки, чтобы запомнить их, и нажми «Проверить код».',
    });
  };

  const handleAutoIndent = () => {
    const fixed = autoFixIndentation(currentCode);
    onCodeChange(task.id, fixed);
    setIndentFeedback(true);
    window.setTimeout(() => setIndentFeedback(false), 2200);
  };

  const handleCodeEdit = (val: string) => {
    clearRewardTimer();
    onCodeChange(task.id, val);
    setVerifiedForTest(false);
    setJustPassedCelebration(false);
    setTaskFeedback(null);
    setError(null);
    setMirrorPlayWarning(null);
  };

  const launchGameTest = (codeToRun: string) => {
    clearRewardTimer();
    setMissionLeftReached(false);
    setMissionRightReached(false);
    setMissionAwarded(false);
    setFinaleTested(false);
    setMirrorPlayWarning(null);
    rightPressStartRef.current = null;
    setRightView('game');
    setTimeout(() => {
      if (canvasRef.current) {
        engine.attachCanvas(canvasRef.current);
      }
      sharedPythonRuntime.runGameCode(codeToRun, engine);
    }, 30);
  };

  const runCodeString = async (codeToRun: string) => {
    clearRewardTimer();
    setRunning(true);
    setError(null);
    setTaskFeedback(null);
    setJustPassedCelebration(false);
    const durationSec = Math.max(1, Math.round((Date.now() - taskStartedAtRef.current) / 1000));

    try {
      const res = await sharedPythonRuntime.runGameCode(codeToRun, engine);
      setStdout(res.stdout);

      if (!res.ok && res.error) {
        soundEffects.playFeedback('error');
        setError(res.error);
        setHadErrorBefore(true);
        setVerifiedForTest(false);
        setTaskFeedback({ passed: false, text: res.error.friendlyMessage });
        onCodeRun({
          taskId: task.id,
          code: codeToRun,
          ok: false,
          passedTask: false,
          errorType: res.error.type,
          errorMessage: res.error.rawMessage,
          fixedAfterError: false,
          hintUsed: hintLevel > 0,
          durationSec,
        });
        return;
      }

      const snap = engine.getSnapshot();
      const giftProbe =
        task.id === 'task-pro-random'
          ? sharedPythonRuntime.probeGiftRespawns(codeToRun, 16)
          : null;
      const giftOverlapProbe =
        task.id === 'task-3' ? sharedPythonRuntime.probeGiftOverlapEffects(codeToRun) : null;
      const validation = task.validate(codeToRun, {
        stdout: res.stdout,
        sprites: snap.sprites,
        hasUpdate: res.hasUpdate,
        hudCalls: snap.hudCalls,
        overlapsChecked: snap.overlapsChecked,
        endCalled: snap.ended,
        keysChecked: snap.keysChecked,
        randomUsed: res.randomUsed,
        giftRespawnXs: giftProbe?.sampled ? giftProbe.respawnXs : undefined,
        giftDidReset: giftProbe?.sampled ? giftProbe.didReset : undefined,
        giftOverlapEffects: giftOverlapProbe ?? undefined,
        errorCount: 0,
      });

      const isSoftDirectionHint =
        !validation.passed && isSoftChoiceFeedback(validation.feedback);

      setTaskFeedback({ passed: validation.passed, text: validation.feedback });
      if (validation.passed) {
        if (task.id === 'task-2') {
          const xMatch = codeToRun.match(
            /gift\s*=\s*game\.create_sprite\([^)]*?\bx\s*=\s*(-?\d+)/
          );
          const xVal = xMatch ? Number(xMatch[1]) : 300;
          setGiftPositionsSeen((prev) => (prev.includes(xVal) ? prev : [...prev, xVal]));
        }
        soundEffects.playFeedback('success');
        setVerifiedForTest(true);
        setUnlockPulseKey((k) => k + 1);
        setHadErrorBefore(false);
        setJustPassedCelebration(true);
        if (task.id === 'task-2') {
          // On Step 2 let the student read the code-translation card before launching Play
          setAutoLaunchingGame(false);
        } else {
          setAutoLaunchingGame(true);
          const codeSnapshot = codeToRun;
          rewardTimerRef.current = window.setTimeout(() => {
            launchGameTest(codeSnapshot);
          }, 1250);
        }
      } else {
        if (!isSoftDirectionHint) {
          soundEffects.playFeedback('error');
        }
        setVerifiedForTest(false);
      }

      onCodeRun({
        taskId: task.id,
        code: codeToRun,
        ok: true,
        passedTask: validation.passed,
        fixedAfterError: hadErrorBefore && validation.passed,
        hintUsed: hintLevel > 0,
        durationSec,
      });
    } finally {
      setRunning(false);
    }
  };

  const handleRun = () => {
    void runCodeString(currentCode);
  };

  const handleQuickFix = () => {
    if (!quickFixAction || running) return;
    const nextCode =
      quickFixAction.kind === 'empty_block' && quickFixAction.headerLine
        ? fixEmptyBlockAfterColon(currentCode, quickFixAction.headerLine)
        : autoFixIndentation(currentCode);
    onCodeChange(task.id, nextCode);
    setIndentFeedback(true);
    window.setTimeout(() => setIndentFeedback(false), 2200);
    void runCodeString(nextCode);
  };

  const handleOpenGameTest = async () => {
    if (!canTestGame) return;
    launchGameTest(currentCode);
  };

  const handleSpeedExperiment = (nextSpeed: number) => {
    if (currentSpeedValue === null) return;
    const updated = currentCode.replace(
      /^(\s*speed\s*=\s*)\d+(.*)$/m,
      `$1${nextSpeed}$2`
    );
    onCodeChange(task.id, updated);
    setMissionLeftReached(false);
    setMissionRightReached(false);
    setMissionAwarded(false);
    setSpeedNote(`В коде изменилось: speed = ${nextSpeed} — попробуй проехать!`);
    setTimeout(() => {
      if (canvasRef.current) {
        engine.attachCanvas(canvasRef.current);
      }
      sharedPythonRuntime.runGameCode(updated, engine);
    }, 25);
  };

  const handleGiftPositionExperiment = (nextX: number) => {
    const updated = currentCode.replace(
      /(gift\s*=\s*game\.create_sprite\([^)]*?\bx\s*=\s*)(-?\d+)/,
      `$1${nextX}`
    );
    if (updated === currentCode) return;
    onCodeChange(task.id, updated);
    setGiftPositionsSeen((prev) => (prev.includes(nextX) ? prev : [...prev, nextX]));
    setSpeedNote(`В коде изменилось: x = ${nextX} — подарок стартует в новом месте!`);
    setTimeout(() => {
      if (canvasRef.current) {
        engine.attachCanvas(canvasRef.current);
      }
      sharedPythonRuntime.runGameCode(updated, engine);
    }, 25);
  };

  const handleReset = () => {
    clearRewardTimer();
    onCodeChange(task.id, task.starterCode);
    setError(null);
    setTaskFeedback(null);
    setJustPassedCelebration(false);
    setHintLevel(0);
    setExampleInserted(false);
    setVerifiedForTest(false);
    setRightView('code');
    setMissionLeftReached(false);
    setMissionRightReached(false);
    setMissionAwarded(false);
    setSpeedNote(null);
    setStdout([]);
  };

  const handleNext = () => {
    if (taskIndex < LAB_TASKS.length - 1) {
      switchTask(LAB_TASKS[taskIndex + 1].id);
    } else {
      onGoAssembly();
    }
  };

  return (
    <div className="relative z-10 max-w-[1360px] mx-auto px-4 md:px-6 py-4 md:py-5 animate-card-enter">
      {/* Clean Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={onBackMap}
            className="h-10 px-3.5 rounded-xl bg-white border border-[#D5E0E8] hover:bg-[#E5EDF2] text-[#26313B] font-semibold text-[14.5px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft size={16} />
            <span>Карта</span>
          </button>
          <span className="text-[16px] font-bold text-[#26313B]">Редактор разработчика</span>
          <span className="inline-flex items-center gap-1.5 text-[13.5px] text-[#566875] whitespace-nowrap">
            <Save size={14} className={saveStatus === 'error' ? 'text-[#B83A3A]' : 'text-[#1E8261]'} />
            {saveStatus === 'saving'
              ? 'Сохраняем…'
              : saveStatus === 'error'
              ? 'Ошибка сохранения'
              : 'Сохранено'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={onGoAssets}
            className="h-10 px-4 rounded-xl bg-white border border-[#D5E0E8] hover:bg-[#E5EDF2] text-[#26313B] font-semibold text-[14px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Palette size={15} className="text-[#04898E]" />
            <span>К дизайну игры →</span>
          </button>
          <button
            onClick={onGoAssembly}
            className="h-10 px-4 rounded-xl bg-[#FEF6D4] hover:bg-[#F7E9A6] text-[#5C4800] font-semibold text-[14px] cursor-pointer whitespace-nowrap"
          >
            Финал и сборка
          </button>
        </div>
      </div>

      {/* Horizontal Step Stepper */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-4">
        <span className="text-[13px] font-semibold text-[#566875] pr-1.5 whitespace-nowrap">
          Шаги:
        </span>
        {coreTasks.map((t) => {
          const done = progress.completedTasks.includes(t.id);
          const active = t.id === task.id;
          return (
            <button
              key={t.id}
              onClick={() => switchTask(t.id)}
              className={`h-9 px-3.5 rounded-xl text-[14px] font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#04898E] border-[#04898E] text-white'
                  : done
                  ? 'bg-[#DDF4ED] border-[#2DAD83]/40 text-[#164A37]'
                  : 'bg-white border-[#D5E0E8] text-[#3D4E5B] hover:border-[#04898E]'
              }`}
            >
              {done && !active && <CheckCircle2 size={14} />}
              <span className="tabular-nums">{t.index}.</span>
              <span>{t.shortTitle}</span>
            </button>
          );
        })}

        <span className="text-[12.5px] font-bold text-[#9E7B00] pl-3 pr-1 whitespace-nowrap">
          PRO:
        </span>
        {proTasks.map((t) => {
          const done = progress.completedTasks.includes(t.id);
          const active = t.id === task.id;
          return (
            <button
              key={t.id}
              onClick={() => switchTask(t.id)}
              className={`h-9 px-3 rounded-xl text-[13.5px] font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#26313B] border-[#26313B] text-white'
                  : done
                  ? 'bg-[#FEF6D4] border-[#F4C914]/60 text-[#5C4800]'
                  : 'bg-white/80 border-[#D5E0E8] text-[#566875] hover:border-[#04898E]'
              }`}
            >
              {done && !active && <CheckCircle2 size={13} />}
              <span>{t.shortTitle}</span>
            </button>
          );
        })}
      </div>

      {/* 2-Phase Sub-Stepper: 1. Сначала разберёмся -> 2. Пишем код */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-white/85 border border-[#D5E0E8]">
          <button
            type="button"
            onClick={() => setLabPhase('explain')}
            className={`h-9 px-4 rounded-lg text-[14px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              labPhase === 'explain'
                ? 'bg-[#04898E] text-white shadow-sm'
                : 'text-[#3F5361] hover:text-[#1D2A35]'
            }`}
          >
            <BookOpen size={15} />
            <span>
              {task.isNewConcept
                ? progress.diagnosticCompleted
                  ? task.newConceptTabLabel || 'Новое: random'
                  : `1. ${task.newConceptTabLabel || 'Новое: random'}`
                : progress.diagnosticCompleted
                ? 'Вспомнить и попробовать'
                : '1. Сначала разберёмся'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setLabPhase('code')}
            className={`h-9 px-4 rounded-lg text-[14px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              labPhase === 'code'
                ? 'bg-[#04898E] text-white shadow-sm'
                : 'text-[#3F5361] hover:text-[#1D2A35]'
            }`}
          >
            <Code2 size={15} />
            <span>{progress.diagnosticCompleted ? 'Пишем код' : '2. Пишем код'}</span>
          </button>
        </div>

        <span className="text-[13.5px] text-[#566875]">
          {labPhase === 'explain'
            ? 'Посмотри правило и попробуй на примере'
            : task.isNewConcept
            ? task.newConceptSubHint || 'В этом шаге новая команда — загляни в разбор слева'
            : progress.diagnosticCompleted
            ? 'Правила уже были на разминке — пиши код сразу или открой напоминалку'
            : 'Подсказки после # внутри кода объясняют строчки'}
        </span>
      </div>

      {labPhase === 'explain' ? (
        /* PHASE 1: Interactive Diagnostic-style explanation BEFORE coding */
        <section
          key={`explain-${task.id}`}
          className="max-w-[920px] mx-auto bg-white/95 backdrop-blur-xl rounded-[26px] border border-white p-6 md:p-9 shadow-[0_16px_44px_rgba(32,62,84,0.10)] space-y-6 animate-card-enter"
        >
          <div>
            <div className="text-[15px] font-semibold text-[#027377] mb-1.5 flex flex-wrap items-center gap-2">
              <span>
                {task.isOptional
                  ? '1. Сначала разберёмся · PRO-шаг'
                  : task.isNewConcept
                  ? `Новое в шаге ${task.index} из ${coreTasks.length}`
                  : `1. Сначала разберёмся · Шаг ${task.index} из ${coreTasks.length}`}
              </span>
              {task.newConceptBadge && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E0F5F6] border border-[#9CDCDF] text-[#026468] text-[12.5px] font-bold">
                  <Dices size={13} />
                  <span>{task.newConceptBadge}</span>
                </span>
              )}
            </div>
            <h1 className="text-[30px] md:text-[38px] font-bold text-[#1D2A35] leading-tight">
              {task.title}
            </h1>
          </div>

          <p className="text-[18.5px] md:text-[19.5px] leading-[1.6] text-[#1D2A35] font-medium">
            {task.explainIntro || task.goal}
          </p>

          {task.id === 'task-1' && (
            <div className="rounded-2xl bg-[#F4F8FB] border border-[#DCE6EE] px-5 py-4 space-y-2.5">
              <div className="text-[14px] font-bold text-[#1D2A35]">
                Мостик к игре: не пугайся слов <code className="font-mono text-[#026468]">update</code> и <code className="font-mono text-[#026468]">dt</code>
              </div>
              <div className="space-y-1.5 text-[14.5px] leading-relaxed text-[#334654]">
                <div>
                  <code className="font-mono font-semibold text-[#026468]">def update(dt):</code>{' '}
                  — движок сам запускает этот блок примерно 60 раз в секунду, как кадры в мультике.
                </div>
                <div>
                  <code className="font-mono font-semibold text-[#026468]">dt</code>{' '}
                  — маленький кусочек секунды, чтобы герой ехал одинаково плавно на быстром и медленном компьютере.
                </div>
              </div>
              <div className="pt-1 text-[13px] font-mono font-semibold text-[#455A69] tabular-nums">
                60 кадров/с · dt ≈ 0.016 с · 300 × 0.016 ≈ 5 px за кадр
              </div>
            </div>
          )}

          {/* Clean study block: first the exact code lines, then concise breakdown with examples */}
          {(task.rememberRule || task.rememberCode) && (
            <div className="rounded-2xl bg-[#E8F6F7] border border-[#A5DBDE] p-5 md:p-6 space-y-4">
              <div className="flex items-center gap-2 text-[14.5px] font-bold text-[#026468]">
                <BookmarkCheck size={19} />
                <span>{task.rememberRule || 'Изучаем эти строки:'}</span>
              </div>

              {task.rememberCode && <CleanPythonBlock code={task.rememberCode} />}

              {task.rememberDetails && task.rememberDetails.length > 0 && (
                <div className="rounded-xl bg-white border border-[#C7E5E8] overflow-hidden divide-y divide-[#E4F1F3]">
                  <div className="px-4 py-2.5 bg-[#F6FBFC] text-[13.5px] font-bold text-[#026468]">
                    Разбор по сути
                  </div>
                  {task.rememberDetails.map((item) => (
                    <div key={item.token} className="px-4 py-3 space-y-1.5">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                        <code className="font-mono text-[14.5px] md:text-[15px] font-bold text-[#026468]">
                          {item.token}
                        </code>
                        <span className="text-[15px] leading-snug text-[#1D2A35]">
                          — {item.text}
                        </span>
                      </div>
                      {item.example && (
                        <div className="font-mono text-[13px] md:text-[13.5px] font-medium text-[#11593F] bg-[#EDF9F4] rounded-lg px-3 py-1.5 inline-block tabular-nums">
                          Пример: {item.example}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {task.newConceptRuleNote && (
                <div className="rounded-xl bg-[#FEF9E3] border border-[#E8C55A] px-4 py-2.5 text-[14.5px] font-semibold text-[#4C3800] flex items-start gap-2">
                  <Dices size={17} className="text-[#9E7B00] shrink-0 mt-0.5" />
                  <span>{task.newConceptRuleNote}</span>
                </div>
              )}

              {task.rememberTranslation && (
                <div className="pt-2 border-t border-[#BEE4E7] text-[16px] md:text-[17px] font-bold text-[#123336] leading-snug">
                  {task.rememberTranslation}
                </div>
              )}
            </div>
          )}

          {/* Crisp bullet list: "Вот что для этого нужно:" */}
          {task.needSteps && task.needSteps.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-[16.5px] font-bold text-[#1D2A35]">
                Вот что для этого нужно:
              </div>
              <ol className="space-y-2">
                {task.needSteps.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F4F8FB] border border-[#DCE6EE] text-[16px] leading-snug text-[#1D2A35] font-medium"
                  >
                    <span className="shrink-0 w-6 h-6 rounded-full bg-[#04898E] text-white text-[13px] font-bold flex items-center justify-center tabular-nums">
                      {idx + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Interactive sandbox right on the explanation page */}
          {(() => {
            const hasTriedDemo = Boolean(triedDemoMap[task.id]);
            return (
              <div
                onPointerDown={() =>
                  setTriedDemoMap((prev) => (prev[task.id] ? prev : { ...prev, [task.id]: true }))
                }
                className={`rounded-2xl border p-5 transition-all duration-200 ${
                  hasTriedDemo
                    ? 'bg-[#F8FBFD] border-[#CFE0E8]'
                    : 'bg-[#EEF9F9] border-[#78C7CB] shadow-[0_0_0_4px_rgba(6,184,190,0.09)]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                  <div className="text-[15.5px] font-bold text-[#14373A]">
                    {hasTriedDemo
                      ? 'Интерактивный пример'
                      : 'Попробуй пример, чтобы лучше запомнить'}
                  </div>
                  {hasTriedDemo && (
                    <span className="inline-flex items-center gap-1.5 text-[14.5px] font-semibold text-[#167353]">
                      <CheckCircle2 size={16} />
                      <span>Отлично, ты попробовал!</span>
                    </span>
                  )}
                </div>
                <LabStepInteractiveDemo key={task.id} taskId={task.id} />
              </div>
            );
          })()}

          <div className="pt-4 border-t border-[#E5EDF2] flex flex-wrap items-center justify-between gap-4">
            <span className="text-[14.5px] text-[#566875]">
              Когда разберёшься — нажми кнопку справа
            </span>
            <button
              type="button"
              onClick={() => setLabPhase('code')}
              className="frost-btn frost-btn-accent h-13 px-7 rounded-2xl text-white font-semibold text-[17px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <span className="relative z-10 inline-flex items-center gap-2">
                <span>Всё понятно, к коду</span>
                <ArrowRight size={19} />
              </span>
            </button>
          </div>
        </section>
      ) : (
        /* PHASE 2: Spacious 2-Column Guided Workspace */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT (5 cols): Large, Clear Step Guide ("Что написать и для чего") */}
          <section className="lg:col-span-5 bg-white/95 backdrop-blur-xl rounded-[24px] border border-white p-6 md:p-7 shadow-[0_14px_40px_rgba(32,62,84,0.08)] flex flex-col gap-5">
            {/* Step badge & clear title */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-[14px] font-semibold text-[#027377]">
                  {task.isOptional
                    ? `PRO-шаг · ${task.durationLabel}`
                    : `Шаг ${task.index} из ${coreTasks.length} · ${task.durationLabel}`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLabPhase('explain')}
                    className="h-7 px-2.5 rounded-lg bg-[#F4F8FB] hover:bg-[#E5EDF2] border border-[#DCE6EE] text-[#3F5361] text-[12.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <BookOpen size={13} />
                    <span>Разбор</span>
                  </button>
                  {(isCompleted || verifiedForTest) && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#DDF4ED] text-[#146548] text-[13px] font-bold">
                      <CheckCircle2 size={14} />
                      <span>Выполнено</span>
                    </span>
                  )}
                </div>
              </div>

              <h1 className="text-[24px] md:text-[27px] font-bold text-[#1D2A35] leading-snug">
                {task.title}
              </h1>
            </div>

          {/* 1. Large plain-Russian Goal & Visual Mini-Sticker */}
          <div className="space-y-3">
            <div className="text-[13.5px] font-bold uppercase tracking-wide text-[#566875]">
              Задача
            </div>
            <p className="text-[17px] leading-[1.55] font-medium text-[#1D2A35]">{task.goal}</p>

            {task.id === 'task-1' ? (
              <div className="rounded-xl bg-[#F4F8FB] border border-[#DCE6EE] px-3 py-2.5 space-y-2">
                <div className="text-[11.5px] font-bold uppercase tracking-wide text-[#566875]">
                  {task.whySticker?.title || 'Куда едет герой по оси x'}
                </div>
                <div className="flex items-center justify-between gap-1 sm:gap-1.5 flex-nowrap overflow-x-auto">
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-white border border-[#D5E0E8] font-mono text-[11.5px] sm:text-[12px] font-bold text-[#3D4E5B] whitespace-nowrap shrink-0 tabular-nums">
                    0
                  </span>
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#FCEAEA] border border-[#F0BABA] font-mono text-[11.5px] sm:text-[12px] font-bold text-[#8A2626] whitespace-nowrap shrink-0">
                    ← −=
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#E0F5F6] border border-[#9CDCDF] text-[11.5px] sm:text-[12.5px] font-bold text-[#026468] whitespace-nowrap shrink-0">
                    🧍 Герой
                  </span>
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#DDF4ED] border border-[#9EDBC7] font-mono text-[11.5px] sm:text-[12px] font-bold text-[#134734] whitespace-nowrap shrink-0">
                    += →
                  </span>
                  <Magic620Hint />
                </div>
              </div>
            ) : task.id === 'task-2' ? (
              <Task2CyclePreviewCard />
            ) : task.id === 'task-pro-random' ? (
              <Task2CyclePreviewCard includeRandomInLoop />
            ) : task.id === 'task-pro-effects' ? (
              <Task3CatchPreviewCard />
            ) : task.whySticker ? (
              <div className="rounded-xl bg-[#F4F8FB] border border-[#DCE6EE] px-3.5 py-2.5 space-y-1.5">
                <div className="text-[11.5px] font-bold uppercase tracking-wide text-[#566875]">
                  {task.whySticker.title}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {task.whySticker.items.map((item, idx) => {
                    const toneCls =
                      item.tone === 'teal'
                        ? 'bg-[#E0F5F6] border-[#9CDCDF] text-[#026468]'
                        : item.tone === 'mint'
                        ? 'bg-[#DDF4ED] border-[#9EDBC7] text-[#134734]'
                        : item.tone === 'coral'
                        ? 'bg-[#FCEAEA] border-[#F0BABA] text-[#8A2626]'
                        : item.tone === 'amber'
                        ? 'bg-[#FEF6D4] border-[#E8C55A] text-[#5C4400]'
                        : 'bg-white border-[#D5E0E8] text-[#3D4E5B]';
                    return (
                      <span
                        key={idx}
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border font-mono text-[12.5px] font-bold leading-snug ${toneCls}`}
                      >
                        {item.label}
                      </span>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="text-[14.5px] leading-relaxed text-[#455A69]">{task.why}</p>
            )}
          </div>

          {/* 2. Mode-aware step-by-step numbered checklist on what & where to write */}
          {task.writeSteps && task.writeSteps.length > 0 ? (() => {
            const resolveStepDone = (st: (typeof task.writeSteps)[number]) => {
              if (task.id === 'task-2') {
                if (st.id === 't2-s3') return translationRead;
                if (st.id === 't2-s4') return giftPositionsSeen.length >= 3;
              }
              return st.check(currentCode, canTestGame);
            };
            const doneCount = task.writeSteps.filter(resolveStepDone).length;
            const totalCount = task.writeSteps.length;
            const guideNote =
              isScratchMode && task.whereToWriteScratch ? task.whereToWriteScratch : task.whereToWrite;
            return (
              <div className="p-4 rounded-2xl bg-[#E9F6F7] border border-[#A5DBDE] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[15px] font-bold text-[#026468] flex items-center gap-2">
                    <BookOpen size={16} />
                    <span>Что именно и куда написать:</span>
                  </div>
                  <span className="text-[13px] font-bold text-[#026468] tabular-nums">
                    {doneCount} из {totalCount}
                  </span>
                </div>

                {guideNote && (
                  <div className="text-[14px] leading-snug text-[#153E42] bg-white/75 border border-[#BDE4E7] rounded-xl px-3 py-2">
                    {guideNote}
                  </div>
                )}

                <ol className="space-y-2">
                  {task.writeSteps.map((step, idx) => {
                    const stepDone = resolveStepDone(step);
                    const baseLabel = isScratchMode
                      ? step.scratchText || step.text
                      : step.scaffoldText || step.text;
                    const stepLabel =
                      task.id === 'task-2' && step.id === 't2-s4' && giftPositionsSeen.length > 0
                        ? `${baseLabel} (${Math.min(3, giftPositionsSeen.length)}/3)`
                        : baseLabel;
                    const showEngineBadge =
                      !isScratchMode && Boolean(step.precompletedInScaffold) && stepDone;
                    return (
                      <li
                        key={step.id}
                        className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                          stepDone
                            ? 'bg-[#DDF4ED] border-[#25A177]/45 text-[#134734]'
                            : 'bg-white border-[#CDE6EA] text-[#1D2A35]'
                        }`}
                      >
                        {stepDone ? (
                          <AnimatedGreenCheck size={28} className="mt-0.5" />
                        ) : (
                          <span
                            aria-label={`Шаг ${idx + 1}`}
                            className="shrink-0 mt-0.5 w-7 h-7 rounded-full bg-[#E9F6F7] border border-[#9ED8DD] text-[#026468] flex items-center justify-center font-bold text-[14px] tabular-nums"
                          >
                            {idx + 1}
                          </span>
                        )}

                        <div className="flex-1 min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-[14.5px] font-medium leading-snug">
                            {stepLabel}
                          </span>
                          {showEngineBadge && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white/80 border border-[#25A177]/30 text-[11.5px] font-bold text-[#146548] whitespace-nowrap">
                              сделано движком
                            </span>
                          )}
                          {step.codeSnippet && !isScratchMode && (
                            <code
                              className={`inline-block font-mono text-[13.5px] font-bold px-2 py-0.5 rounded-md break-all ${
                                stepDone
                                  ? 'bg-white/75 text-[#146548]'
                                  : 'bg-[#F4F8FB] text-[#026468] border border-[#DCE6EE]'
                              }`}
                            >
                              {step.codeSnippet}
                            </code>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>

                {CODING_IMPLICIT_CHECKS[task.id] && (() => {
                  const chk = CODING_IMPLICIT_CHECKS[task.id];
                  const lastEvt = [...events]
                    .reverse()
                    .find((e) => e.type === 'implicit_check' && e.payload?.checkId === chk.id);
                  const initialChoiceId = lastEvt ? String(lastEvt.payload?.choiceId ?? '') : null;
                  return (
                    <div className="pt-1">
                      <StoryChoiceCard
                        key={chk.id}
                        check={chk}
                        initialChoiceId={initialChoiceId}
                        onSelect={handleImplicitCodingChoice}
                        compact
                      />
                    </div>
                  );
                })()}
              </div>
            );
          })() : task.letWriteCodeIntro ? (
            <div className="p-4 rounded-2xl bg-[#E9F6F7] border border-[#A5DBDE] space-y-1.5">
              <div className="text-[14.5px] font-bold text-[#026468] flex items-center gap-2">
                <BookOpen size={16} />
                <span>Что именно и куда написать:</span>
              </div>
              <p className="text-[15.5px] leading-[1.55] text-[#153E42]">
                {task.letWriteCodeIntro}
              </p>
            </div>
          ) : null}

          {/* 3. Collapsible refresher / New concept guide */}
          <div className="rounded-2xl bg-[#F4F8FB] border border-[#DCE6EE] overflow-hidden">
            <button
              type="button"
              onClick={() => setRefresherOpen((v) => !v)}
              className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[#EAF1F6] transition-colors cursor-pointer"
            >
              <span className="text-[14.5px] font-bold text-[#1D2A35] inline-flex items-center gap-2">
                {task.isNewConcept ? (
                  <Dices size={16} className="text-[#026468]" />
                ) : (
                  <BookmarkCheck size={16} className="text-[#026468]" />
                )}
                <span>
                  {task.isNewConcept
                    ? task.newConceptAccordionTitle || 'Новое правило'
                    : 'Вспомнить правило'}
                </span>
                {task.isNewConcept && (
                  <span className="px-1.5 py-0.5 rounded bg-[#E0F5F6] text-[#026468] text-[11px] font-bold">
                    новое
                  </span>
                )}
              </span>
              <span className="text-[13px] font-semibold text-[#566875] inline-flex items-center gap-1">
                <span>{refresherOpen ? 'Свернуть' : 'Открыть'}</span>
                {refresherOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </span>
            </button>

            {refresherOpen && (
              <div className="px-4 pb-4 pt-1 space-y-3 border-t border-[#E3ECF2]">
                {task.newConceptRuleNote && (
                  <div className="rounded-xl bg-[#FEF9E3] border border-[#E8C55A] px-3 py-2 text-[13px] font-semibold text-[#4C3800]">
                    {task.newConceptRuleNote}
                  </div>
                )}
                {task.rememberCode && <CleanPythonBlock code={task.rememberCode} compact />}
                <div className="rounded-xl bg-white border border-[#DCE6EE] divide-y divide-[#E9EFF4]">
                  {task.commandBreakdown.map((part) => (
                    <div key={part.token} className="px-3.5 py-2.5 space-y-1">
                      <div className="font-mono text-[13.5px] font-bold text-[#026468] break-all">
                        {part.token}
                      </div>
                      <div className="text-[13.5px] text-[#3D4E5B] leading-snug">{part.meaning}</div>
                      {part.example && (
                        <div className="font-mono text-[12.5px] text-[#11593F] bg-[#EDF9F4] rounded-md px-2.5 py-1 inline-block tabular-nums">
                          Пример: {part.example}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 4. 3-Level Progressive Hint Ladder */}
          <div className="space-y-3">
            {hintLevel === 0 ? (
              <button
                type="button"
                onClick={() => handleOpenHint(1)}
                className="w-full h-11 px-4 rounded-xl bg-[#FEF6D4] hover:bg-[#F8EAA9] border border-[#E8C55A] text-[#5C4400] font-semibold text-[15px] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <HelpCircle size={17} />
                <span>Подсказка (шаг 1 из 3 · без кода)</span>
              </button>
            ) : (
              <div className="p-4 rounded-2xl bg-[#FEF9E3] border border-[#E8C55A] text-[#4C3800] space-y-3 animate-pop-subtle">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-bold uppercase tracking-wide text-[#7A5B00] tabular-nums">
                    Подсказка · уровень {hintLevel} из 3
                  </span>
                  <button
                    type="button"
                    onClick={() => setHintLevel(0)}
                    className="text-[13px] font-semibold text-[#6B5300] hover:text-[#3D2E00] cursor-pointer"
                  >
                    Скрыть
                  </button>
                </div>

                {/* Level 1: Verbal Idea */}
                <div className="rounded-xl bg-white/85 border border-[#EED98F] px-3.5 py-2.5 space-y-1">
                  <div className="text-[12px] font-bold text-[#7A5B00]">1. Идея (словами)</div>
                  <p className="text-[14.5px] leading-relaxed text-[#26313B]">{task.hintIdea}</p>
                </div>

                {/* Level 2: First Line Only */}
                {hintLevel >= 2 && (
                  <div className="rounded-xl bg-white border border-[#E8D284] px-3.5 py-2.5 space-y-1.5 animate-pop-subtle">
                    <div className="text-[12px] font-bold text-[#7A5B00]">2. Первая строка</div>
                    <pre className="whitespace-pre-wrap font-mono text-[14px] leading-relaxed text-[#1D2A35]">
                      {task.hintFirstLine || task.hint.split('\n')[0]}
                    </pre>
                  </div>
                )}

                {/* Level 3: Full Solution */}
                {hintLevel >= 3 && (
                  <div className="rounded-xl bg-white border border-[#E8D284] px-3.5 py-3 space-y-2 animate-pop-subtle">
                    <div className="text-[12px] font-bold text-[#7A5B00]">3. Полное решение</div>
                    <pre className="whitespace-pre-wrap font-mono text-[14px] leading-relaxed text-[#1D2A35]">
                      {task.hint}
                    </pre>
                    <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[13px] text-[#6B5300]">
                        Лучше напечатать руками — так быстрее запомнишь.
                      </span>
                      {!exampleInserted && (
                        <button
                          type="button"
                          onClick={handleInsertExample}
                          className="h-9 px-3.5 rounded-lg bg-[#FEF6D4] hover:bg-[#F8EAA9] border border-[#D8B85B] text-[#5C4400] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Wand2 size={14} />
                          <span>Подставить в редактор</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Progressive Reveal Controls */}
                {hintLevel < 3 && (
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleOpenHint(hintLevel === 1 ? 2 : 3)}
                      className="h-9 px-3.5 rounded-lg bg-white hover:bg-[#FFFDF5] border border-[#D8B85B] text-[#5C4400] text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>
                        {hintLevel === 1
                          ? 'Показать 1-ю строку (шаг 2)'
                          : 'Показать полное решение (шаг 3)'}
                      </span>
                      <ChevronRight size={15} />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {task.id === 'task-2' && (
            <div className="rounded-xl bg-[#F4F8FB] border border-dashed border-[#C7D7E2] px-3.5 py-2.5 flex items-start gap-2.5 text-[13px] text-[#4C5F6E]">
              <Dices size={15} className="text-[#04898E] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[#26313B]">Бонус позже (шаг 6):</strong> случайный{' '}
                <code className="font-mono font-semibold text-[#026468]">x</code> по всей ширине поля — в этом шаге он не нужен.
              </span>
            </div>
          )}

          {/* 5. Bottom next-step button */}
          <div className="pt-3 border-t border-[#E5EDF2] flex items-center justify-between gap-3">
            <span className="text-[13.5px] text-[#566875]">
              {task.id === 'task-2' && verifiedForTest && !translationRead
                ? 'Сначала прочитай перевод кода и нажми «Понятно, дальше»'
                : task.id === 'task-2' && translationRead && giftPositionsSeen.length < 3
                ? 'Попробуй 3 разных x в игре'
                : canTestGame
                ? 'Можно проверить игру и идти дальше'
                : 'Сначала напиши и проверь код справа'}
            </span>
            {taskIndex === coreTasks.length - 1 ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleNext}
                  className="h-11 px-4 rounded-xl bg-[#FEF6D4] hover:bg-[#F7E9A6] border border-[#E8C55A] text-[#5C4400] font-semibold text-[14.5px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Sparkles size={15} />
                  <span>PRO-бонусы</span>
                </button>
                <button
                  type="button"
                  onClick={onGoAssets}
                  className={`h-11 px-4 rounded-xl font-semibold text-[14.5px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    isCompleted || verifiedForTest
                      ? 'bg-[#04898E] hover:bg-[#03767A] text-white'
                      : 'bg-[#E5EDF2] hover:bg-[#D7E3EB] text-[#26313B]'
                  }`}
                >
                  <Palette size={15} />
                  <span>Далее к дизайну</span>
                  <ChevronRight size={16} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleNext}
                disabled={task.id === 'task-2' && verifiedForTest && !translationRead}
                className={`h-11 px-5 rounded-xl font-semibold text-[15px] inline-flex items-center gap-1.5 whitespace-nowrap ${
                  task.id === 'task-2' && verifiedForTest && !translationRead
                    ? 'bg-[#E9EFF4] text-[#8B9BA8] cursor-not-allowed'
                    : isCompleted || (verifiedForTest && (task.id !== 'task-2' || translationRead))
                    ? 'bg-[#04898E] hover:bg-[#03767A] text-white cursor-pointer'
                    : 'bg-[#E5EDF2] hover:bg-[#D7E3EB] text-[#26313B] cursor-pointer'
                }`}
              >
                <span>
                  {taskIndex < LAB_TASKS.length - 1 ? 'Следующий шаг' : 'К финалу игры'}
                </span>
                <ChevronRight size={17} />
              </button>
            )}
          </div>
        </section>

        {/* RIGHT (7 cols): Step 1 (Code Editor) -> Step 2 (Test in Game after code succeeds) */}
        <section className="lg:col-span-7 bg-white/95 backdrop-blur-xl rounded-[24px] border border-white p-5 md:p-6 shadow-[0_14px_40px_rgba(32,62,84,0.08)] flex flex-col gap-4">
          {/* Clear 2-step workspace switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#E5EDF2]">
            <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-[#F4F8FB] border border-[#DCE6EE]">
              <button
                type="button"
                onClick={() => setRightView('code')}
                className={`h-10 px-4 rounded-lg text-[14.5px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  rightView === 'code'
                    ? 'bg-white text-[#1D2A35] shadow-sm'
                    : 'text-[#566875] hover:text-[#1D2A35]'
                }`}
              >
                <Code2 size={16} className="text-[#04898E]" />
                <span>1. Код Python</span>
              </button>

              <button
                key={`play-tab-${unlockPulseKey}`}
                type="button"
                onClick={handleOpenGameTest}
                disabled={!canTestGame}
                title={
                  canTestGame
                    ? 'Запустить игру и пройти микро-миссию'
                    : 'Кнопка откроется после успешной проверки кода'
                }
                className={`h-10 px-4 rounded-lg text-[14.5px] font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                  !canTestGame
                    ? 'text-[#8B9BA8] cursor-not-allowed'
                    : rightView === 'game'
                    ? 'bg-[#04898E] text-white shadow-sm cursor-pointer'
                    : 'bg-[#DDF4ED] text-[#134734] hover:bg-[#CBECE2] cursor-pointer'
                } ${canTestGame && unlockPulseKey > 0 ? 'animate-unlock-pulse' : ''}`}
              >
                {canTestGame ? <Play size={15} className="fill-current" /> : <Lock size={15} />}
                <span>{canTestGame ? '2. Поиграть!' : '2. Поиграть'}</span>
              </button>

              {task.id === 'task-2' && (
                <button
                  type="button"
                  onClick={() => setRightView('breakdown')}
                  className={`h-10 px-4 rounded-lg text-[14.5px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    rightView === 'breakdown'
                      ? 'bg-white text-[#1D2A35] shadow-sm'
                      : 'text-[#566875] hover:text-[#1D2A35]'
                  }`}
                >
                  <BookOpen size={15} className="text-[#04898E]" />
                  <span>Разбор</span>
                </button>
              )}
            </div>

            {rightView === 'code' ? (
              <div className="flex flex-wrap items-center gap-2">
                {isScratchMode && (
                  <button
                    type="button"
                    onClick={handleAutoIndent}
                    title="Выровнять отступы в 4 пробела одной кнопкой"
                    className="h-10 px-3.5 rounded-xl bg-[#F4F8FB] hover:bg-[#E5EDF2] text-[#26313B] font-semibold text-[13.5px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <AlignLeft size={15} />
                    <span>Отступы</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleReset}
                  title="Вернуть начальный код шага"
                  className="h-10 px-3.5 rounded-xl bg-[#F4F8FB] hover:bg-[#E5EDF2] text-[#26313B] font-semibold text-[13.5px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw size={15} />
                  <span>Сбросить</span>
                </button>
                <button
                  type="button"
                  onClick={handleRun}
                  disabled={running}
                  className="frost-btn frost-btn-accent h-10 px-5 rounded-xl disabled:opacity-60 text-white font-semibold text-[15px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Play size={16} className="relative z-10" />
                  <span className="relative z-10">
                    {running ? 'Проверяем…' : 'Проверить код'}
                  </span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setRightView('code')}
                className="h-10 px-4 rounded-xl bg-[#F4F8FB] hover:bg-[#E5EDF2] text-[#26313B] font-semibold text-[14px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft size={15} />
                <span>Вернуться к коду</span>
              </button>
            )}
          </div>

          {rightView === 'code' ? (
            <>
              {/* Focused Scaffold + Collapsible Engine Studio */}
              <ScaffoldCodeStudio
                key={task.id}
                task={task}
                code={currentCode}
                onChange={handleCodeEdit}
                onScratchModeChange={(nextScratch) => {
                  setIsScratchMode(nextScratch);
                  onLogEvent?.('code_mode_switched', task.id, {
                    mode: nextScratch ? 'scratch' : 'scaffold',
                  });
                }}
                verifiedForTest={verifiedForTest}
                error={effectiveError}
                preWarnings={preWarnings}
                giftPositionsSeen={task.id === 'task-2' ? giftPositionsSeen : undefined}
              />

              {indentFeedback && (
                <div className="text-[13.5px] font-semibold text-[#167353] flex items-center gap-1.5">
                  <CheckCircle2 size={15} />
                  <span>Отступы выровнены (4 пробела).</span>
                </div>
              )}

              {/* Live pre-run warning guard */}
              {preWarnings.length > 0 && !effectiveError && !taskFeedback && (
                <div className="rounded-2xl bg-[#FEF6D4] border border-[#E8C55A] px-4 py-3 text-[14.5px] text-[#5C4400] space-y-2">
                  <div className="font-bold flex items-center gap-2">
                    <TriangleAlert size={16} />
                    <span>{preWarnings[0].title}</span>
                  </div>
                  <div className="leading-snug">{preWarnings[0].tip}</div>
                  {quickFixAction && (
                    <div className="pt-0.5">
                      <button
                        type="button"
                        onClick={handleQuickFix}
                        disabled={running}
                        className="h-9 px-3.5 rounded-lg bg-white hover:bg-[#FFFDF5] border border-[#D8B85B] text-[#5C4400] text-[13.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Wand2 size={14} />
                        <span>{quickFixAction.label}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Validation / Error / Joyful Play-Reward Banner */}
              {taskFeedback && (() => {
                const isSoftHint =
                  !taskFeedback.passed &&
                  !effectiveError &&
                  isSoftChoiceFeedback(taskFeedback.text);
                return (
                <div
                  className={`relative p-4 md:p-5 rounded-2xl border animate-pop-subtle ${
                    taskFeedback.passed
                      ? 'bg-[#DDF4ED] border-[#25A177]/55 text-[#134734]'
                      : isSoftHint
                      ? 'bg-[#FEF6D4] border-[#E8C55A] text-[#5C4400]'
                      : 'bg-[#FCEAEA] border-[#E66C6C]/50 text-[#8A2626]'
                  }`}
                >
                  {taskFeedback.passed && (
                    <SuccessCheckBurst
                      triggerKey={`${task.id}-${taskFeedback.text}`}
                      variant="celebration"
                    />
                  )}
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <div className="font-bold text-[17.5px] flex items-center gap-2.5">
                        {taskFeedback.passed ? (
                          <AnimatedGreenCheck size={24} />
                        ) : isSoftHint ? (
                          <HelpCircle size={20} className="text-[#9E7B00]" />
                        ) : (
                          <TriangleAlert size={19} />
                        )}
                        <span>
                          {taskFeedback.passed
                            ? autoLaunchingGame
                              ? 'Код работает — открываем игру!'
                              : 'Код работает — теперь награда!'
                            : isSoftHint
                            ? 'Проверь выбор'
                            : 'Нужно немного поправить'}
                        </span>
                      </div>
                      <p className="text-[15.5px] leading-snug">
                        {!taskFeedback.passed && effectiveError
                          ? effectiveError.friendlyMessage
                          : taskFeedback.text}
                      </p>
                    </div>

                    {!taskFeedback.passed && quickFixAction && (
                      <div>
                        <button
                          type="button"
                          onClick={handleQuickFix}
                          disabled={running}
                          className={`h-9 px-3.5 rounded-xl bg-white border text-[13.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                            isSoftHint
                              ? 'hover:bg-[#FFFDF5] border-[#D8B85B] text-[#5C4400]'
                              : 'hover:bg-[#FFFDFD] border-[#E66C6C]/60 text-[#8A2626]'
                          }`}
                        >
                          <Wand2 size={14} />
                          <span>{quickFixAction.label}</span>
                        </button>
                      </div>
                    )}

                    {taskFeedback.passed && (
                      <div className="pt-1 flex flex-wrap items-center gap-3">
                        {task.id === 'task-2' && !translationRead ? (
                          <span className="text-[14px] font-semibold text-[#134734]">
                            Ниже — перевод каждой строки. Нажми «Понятно, дальше», чтобы перейти к игре!
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={handleOpenGameTest}
                              className="frost-btn frost-btn-accent h-12 px-7 rounded-xl text-white font-bold text-[16px] inline-flex items-center gap-2.5 cursor-pointer whitespace-nowrap shadow-[0_6px_18px_rgba(4,137,142,0.28)]"
                            >
                              <Play size={18} className="relative z-10 fill-current" />
                              <span className="relative z-10">
                                {task.testMission?.playCta || 'Поиграй: проверь в деле!'}
                              </span>
                            </button>
                            {autoLaunchingGame && (
                              <button
                                type="button"
                                onClick={clearRewardTimer}
                                className="h-10 px-3.5 rounded-xl bg-white/85 hover:bg-white border border-[#25A177]/35 text-[#134734] text-[13.5px] font-semibold cursor-pointer"
                              >
                                Остаться в коде
                              </button>
                            )}
                            {task.testMission && (
                              <span className="text-[14px] font-semibold text-[#134734]">
                                Микро-миссия: {task.testMission.title.toLowerCase()}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                );
              })()}

              {/* Minimalist 2-line post-check translation summary (Task 2) */}
              {task.id === 'task-2' && (taskFeedback?.passed || verifiedForTest) && (() => {
                const xMatch = currentCode.match(
                  /gift\s*=\s*game\.create_sprite\([^)]*?\bx\s*=\s*(-?\d+)/
                );
                const parsedX = xMatch ? Number(xMatch[1]) : 300;
                return (
                  <Task2CodeTranslationMini
                    giftX={parsedX}
                    understood={translationRead}
                    onUnderstand={() => {
                      setTranslationRead(true);
                      soundEffects.playFeedback('success');
                    }}
                    onOpenBreakdown={() => setRightView('breakdown')}
                    onOpenPlay={handleOpenGameTest}
                  />
                );
              })()}

              {/* Console output / detailed Python error ONLY when present */}
              {(effectiveError || stdout.length > 0) && (
                <div className="rounded-2xl bg-[#F4F8FB] border border-[#DCE6EE] p-4 max-h-[180px] overflow-y-auto">
                  <div className="flex items-center justify-between text-[13px] font-semibold text-[#566875] mb-1.5">
                    <span className="inline-flex items-center gap-1.5">
                      <Terminal size={14} />
                      <span>Консоль Python</span>
                    </span>
                    {effectiveError?.line && (
                      <span className="text-[#B83A3A] font-bold tabular-nums">
                        Строка {effectiveError.line}
                      </span>
                    )}
                  </div>

                  {effectiveError ? (
                    <div className="text-[14.5px] space-y-1.5">
                      <div className="font-bold text-[#B83A3A]">{effectiveError.title}</div>
                      <div className="text-[#26313B]">{effectiveError.friendlyMessage}</div>
                      <div className="text-[#566875]">{effectiveError.tip}</div>
                    </div>
                  ) : (
                    <pre className="font-mono text-[14px] text-[#1E8261] whitespace-pre-wrap leading-relaxed">
                      {stdout.join('\n')}
                    </pre>
                  )}
                </div>
              )}
            </>
          ) : rightView === 'breakdown' && task.id === 'task-2' ? (
            (() => {
              const xMatch = currentCode.match(
                /gift\s*=\s*game\.create_sprite\([^)]*?\bx\s*=\s*(-?\d+)/
              );
              const gsMatch = currentCode.match(/^\s*gift_speed\s*=\s*(\d+)/m);
              const parsedX = xMatch ? Number(xMatch[1]) : 300;
              const parsedSpeed = gsMatch ? Number(gsMatch[1]) : 195;
              return (
                <Task2CodeTranslationFull
                  giftX={parsedX}
                  giftSpeed={parsedSpeed}
                  understood={translationRead}
                  positionsCount={giftPositionsSeen.length}
                  onUnderstand={() => {
                    setTranslationRead(true);
                    soundEffects.playFeedback('success');
                  }}
                  onOpenPlay={handleOpenGameTest}
                />
              );
            })()
          ) : (
            /* Step 2: Joyful Live Game Test Reward + Micro-Mission + Speed Variable Experiment */
            <div className="space-y-4 animate-pop-subtle">
              {/* Micro-mission banner with celebratory bulb/stars on transition */}
              <div
                className={`relative p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2.5 text-[14.5px] transition-colors ${
                  isMissionDone
                    ? 'bg-[#DDF4ED] border-[#25A177]/55 text-[#134734]'
                    : justPassedCelebration
                    ? 'bg-[#FEF9E3] border-[#E8C55A] text-[#4C3800] shadow-[0_0_0_3px_rgba(244,201,20,0.18)]'
                    : 'bg-[#E9F6F7] border-[#BDE4E7] text-[#153E42]'
                }`}
              >
                {justPassedCelebration && !isMissionDone && (
                  <SuccessCheckBurst triggerKey={`game-reward-${task.id}`} variant="celebration" />
                )}
                <div className="flex items-center gap-2.5 min-w-0">
                  {isMissionDone ? (
                    <CheckCircle2 size={19} className="text-[#1E8261] shrink-0" />
                  ) : (
                    <Trees
                      size={18}
                      className={justPassedCelebration ? 'text-[#9E7B00] shrink-0' : 'text-[#04898E] shrink-0'}
                    />
                  )}
                  <span className="font-bold">
                    {isMissionDone
                      ? 'Миссия выполнена!'
                      : `Микро-миссия: ${task.testMission?.title || 'проверь игру стрелками ← →'}`}
                  </span>
                </div>

                {task.testMission?.checkKind === 'edge_to_edge' ? (
                  <div className="flex items-center gap-3 text-[13px] font-bold">
                    <span className={missionLeftReached ? 'text-[#167353]' : 'text-[#566875]'}>
                      {missionLeftReached ? '✓ Левая ёлка' : '← Левая ёлка'}
                    </span>
                    <span aria-hidden="true" className="text-[#9CB0BE]">·</span>
                    <span className={missionRightReached ? 'text-[#167353]' : 'text-[#566875]'}>
                      {missionRightReached ? '✓ Правая ёлка' : '→ Правая ёлка'}
                    </span>
                  </div>
                ) : task.testMission?.checkKind === 'gift_positions' ? (
                  <div className="flex flex-wrap items-center gap-2 text-[13px] font-bold">
                    <span className="tabular-nums">
                      Позиций: {Math.min(3, giftPositionsSeen.length)} из 3
                    </span>
                    <span aria-hidden="true" className="text-[#9CB0BE]">
                      ·
                    </span>
                    <span className="text-[#026468]">
                      {giftPositionsSeen.length >= 3
                        ? 'Все 3 позиции проверены!'
                        : `Испробовано x: ${giftPositionsSeen.join(', ') || '—'}`}
                    </span>
                  </div>
                ) : task.testMission?.checkKind === 'gift_fall' ? (
                  <span className="font-bold tabular-nums text-[13.5px]">
                    Появлений: {Math.min(3, giftRespawns.length)} из 3
                  </span>
                ) : (
                  <span className="font-bold tabular-nums text-[13.5px]">
                    Очки: {snapshot?.score ?? 0} · Жизни: {snapshot?.lives ?? 3}
                  </span>
                )}
              </div>

              <GameCanvas
                engine={engine}
                canvasRef={canvasRef}
                snapshot={snapshot}
                onRestart={handleOpenGameTest}
                missionOverlay={
                  task.testMission?.checkKind === 'edge_to_edge' ? (
                    <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between">
                      <div
                        className={`px-2.5 py-1.5 rounded-xl border text-[12px] font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors ${
                          missionLeftReached
                            ? 'bg-[#DDF4ED]/95 border-[#25A177] text-[#134734]'
                            : 'bg-white/90 border-[#CFE0E8] text-[#2A3C49]'
                        }`}
                      >
                        <Trees size={14} className={missionLeftReached ? 'text-[#1E8261]' : 'text-[#04898E]'} />
                        <span>{missionLeftReached ? 'Ёлка ✓' : 'Доедь ←'}</span>
                      </div>
                      <div
                        className={`px-2.5 py-1.5 rounded-xl border text-[12px] font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors ${
                          missionRightReached
                            ? 'bg-[#DDF4ED]/95 border-[#25A177] text-[#134734]'
                            : 'bg-white/90 border-[#CFE0E8] text-[#2A3C49]'
                        }`}
                      >
                        <Trees size={14} className={missionRightReached ? 'text-[#1E8261]' : 'text-[#04898E]'} />
                        <span>{missionRightReached ? 'Ёлка ✓' : 'Доедь →'}</span>
                      </div>
                    </div>
                  ) : undefined
                }
              />

              {(mirrorPlayWarning || giftBoundaryIssue) && (
                <div className="rounded-xl bg-[#FCEAEA] border border-[#E66C6C]/60 px-4 py-3 text-[14px] text-[#8A2626] flex flex-wrap items-center justify-between gap-2.5 animate-pop-subtle">
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <TriangleAlert size={17} className="shrink-0 mt-0.5" />
                    <span className="font-semibold leading-snug">
                      {mirrorPlayWarning ||
                        'Подарок появился слишком близко к краю экрана! Держи границы в random.randint от 20 до game.width - 60.'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRightView('code')}
                    className="h-9 px-3.5 rounded-lg bg-white hover:bg-[#FFFDFD] border border-[#E66C6C]/50 text-[#8A2626] text-[13px] font-bold cursor-pointer whitespace-nowrap"
                  >
                    Поправить в коде
                  </button>
                </div>
              )}

              {/* Step 2 position micro-experiment: switch gift x live in Play view */}
              {task.testMission?.checkKind === 'gift_positions' && currentGiftXValue !== null && (
                <div className="p-3.5 rounded-xl bg-[#F4F8FB] border border-[#DCE6EE] flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-[13.5px] font-bold text-[#1D2A35] inline-flex items-center gap-1.5">
                      <Zap size={15} className="text-[#04898E]" />
                      <span>Эксперимент с позицией: поменяй x и посмотри, откуда падает подарок</span>
                    </div>
                    <div className="text-[13px] text-[#4C5F6E]">
                      {speedNote || (
                        <>
                          Сейчас в коде <code className="font-mono font-bold text-[#026468]">x = {currentGiftXValue}</code>. Попробуй 3 разных места!
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { val: 120, label: '120 · слева' },
                      { val: 300, label: '300 · центр' },
                      { val: 500, label: '500 · справа' },
                    ].map((opt) => {
                      const tried = giftPositionsSeen.includes(opt.val);
                      const active = currentGiftXValue === opt.val;
                      return (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => handleGiftPositionExperiment(opt.val)}
                          className={`h-9 px-3 rounded-lg font-mono text-[13px] font-bold cursor-pointer transition-colors whitespace-nowrap tabular-nums inline-flex items-center gap-1 ${
                            active
                              ? 'bg-[#04898E] text-white'
                              : tried
                              ? 'bg-[#DDF4ED] border border-[#25A177]/50 text-[#134734]'
                              : 'bg-white border border-[#CFE0E8] text-[#1D2A35] hover:border-[#04898E]'
                          }`}
                        >
                          {tried && !active && <CheckCircle2 size={13} className="text-[#1E8261]" />}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Variable micro-experiment: speed = 500 */}
              {task.testMission?.speedExperimentHint &&
                task.testMission?.checkKind !== 'gift_positions' &&
                currentSpeedValue !== null && (
                <div className="p-3.5 rounded-xl bg-[#F4F8FB] border border-[#DCE6EE] flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-[13.5px] font-bold text-[#1D2A35] inline-flex items-center gap-1.5">
                      <Zap size={15} className="text-[#04898E]" />
                      <span>Эксперимент с переменной: поменяй speed и почувствуй разницу</span>
                    </div>
                    <div className="text-[13px] text-[#4C5F6E]">
                      {speedNote || (
                        <>
                          Сейчас в коде <code className="font-mono font-bold text-[#026468]">speed = {currentSpeedValue}</code>. Попробуй поставить 500!
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { val: 150, label: '150 · тихо' },
                      { val: 300, label: '300 · норма' },
                      { val: 500, label: '500 · турбо!' },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => handleSpeedExperiment(opt.val)}
                        className={`h-9 px-3 rounded-lg font-mono text-[13px] font-bold cursor-pointer transition-colors whitespace-nowrap tabular-nums ${
                          currentSpeedValue === opt.val
                            ? 'bg-[#04898E] text-white'
                            : 'bg-white border border-[#CFE0E8] text-[#1D2A35] hover:border-[#04898E]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRightView('code')}
                    className="h-11 px-5 rounded-xl bg-[#F4F8FB] hover:bg-[#E5EDF2] border border-[#D5E0E8] text-[#26313B] font-semibold text-[14.5px] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Code2 size={16} />
                    <span>Доработать код</span>
                  </button>

                  {task.testMission?.checkKind === 'hud_alive' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setWinTested(true);
                          if (snapshot?.ended) {
                            void handleRun();
                            window.setTimeout(() => engine.forceScoreTarget(), 80);
                          } else {
                            engine.forceScoreTarget();
                          }
                        }}
                        className={`h-11 px-4 rounded-xl border font-semibold text-[14px] inline-flex items-center gap-2 transition-colors cursor-pointer ${
                          winTested
                            ? 'bg-[#DDF4ED] border-[#25A177]/55 text-[#134734]'
                            : 'bg-[#E0F5F6] hover:bg-[#CBECEE] border-[#04898E]/45 text-[#026468]'
                        }`}
                      >
                        {winTested ? (
                          <CheckCircle2 size={16} className="text-[#1E8261]" />
                        ) : (
                          <Trophy size={16} className="text-[#026468]" />
                        )}
                        <span>{winTested ? 'Победа проверена' : 'Проверить победу'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setFinaleTested(true);
                          if (snapshot?.ended) {
                            void handleRun();
                            window.setTimeout(() => engine.forceZeroLives(), 80);
                          } else {
                            engine.forceZeroLives();
                          }
                        }}
                        className={`h-11 px-4 rounded-xl border font-semibold text-[14px] inline-flex items-center gap-2 transition-colors cursor-pointer ${
                          finaleTested
                            ? 'bg-[#DDF4ED] border-[#25A177]/55 text-[#134734]'
                            : 'bg-[#FEF6D4] hover:bg-[#FDEBA5] border-[#E8C55A] text-[#5C4400]'
                        }`}
                      >
                        {finaleTested ? (
                          <CheckCircle2 size={16} className="text-[#1E8261]" />
                        ) : (
                          <Zap size={16} className="text-[#9E7B00]" />
                        )}
                        <span>
                          {finaleTested ? 'Финал проверен' : 'Проверить финал (0 жизней)'}
                        </span>
                      </button>
                    </>
                  )}
                </div>

                {taskIndex === coreTasks.length - 1 ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleNext}
                      className="h-11 px-4 rounded-xl bg-[#FEF6D4] hover:bg-[#F7E9A6] border border-[#E8C55A] text-[#5C4400] font-semibold text-[14.5px] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles size={15} />
                      <span>Идти на PRO</span>
                    </button>
                    <button
                      type="button"
                      onClick={onGoAssets}
                      className="frost-btn frost-btn-accent h-11 px-5 rounded-xl text-white font-semibold text-[15px] inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Palette size={16} className="relative z-10" />
                      <span className="relative z-10">Далее к дизайну</span>
                      <ArrowRight size={16} className="relative z-10" />
                    </button>
                  </div>
                ) : taskIndex > coreTasks.length - 1 ? (
                  <button
                    type="button"
                    onClick={onGoAssembly}
                    className="frost-btn frost-btn-accent h-11 px-6 rounded-xl text-white font-semibold text-[15px] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Sparkles size={16} className="relative z-10" />
                    <span className="relative z-10">Перейти к проверке всей игры</span>
                    <ArrowRight size={16} className="relative z-10" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="frost-btn frost-btn-accent h-11 px-6 rounded-xl text-white font-semibold text-[15px] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span className="relative z-10">Следующий шаг</span>
                    <ArrowRight size={16} className="relative z-10" />
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
      )}
    </div>
  );
};
