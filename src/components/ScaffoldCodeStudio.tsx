import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronRight, Code2, Dices, Info, Lock, Settings, Sparkles, Volume2 } from 'lucide-react';
import { FriendlyPythonError, LabTaskDef } from '../types';
import { PreRunWarning } from '../services/pythonLint';
import { soundEffects, SoundEffectKind } from '../services/soundEffects';
import { CodeEditor } from './CodeEditor';

interface ScaffoldCodeStudioProps {
  task: LabTaskDef;
  code: string;
  onChange: (nextCode: string) => void;
  onScratchModeChange?: (fromScratch: boolean) => void;
  verifiedForTest: boolean;
  error: FriendlyPythonError | null;
  preWarnings: PreRunWarning[];
  giftPositionsSeen?: number[];
}

interface CodeZones {
  topLines: string[];
  sampleLines: string[];
  focusLines: string[];
  bottomLines: string[];
  topStartLine: number;
  sampleStartLine: number;
  focusStartLine: number;
  bottomStartLine: number;
}

function findLineIndex(lines: string[], patterns: string[], fromIdx = 0): number {
  for (let i = fromIdx; i < lines.length; i++) {
    const t = lines[i].trim();
    if (patterns.some((p) => t.startsWith(p) || t.includes(p))) {
      return i;
    }
  }
  return -1;
}

export function splitCodeIntoZones(code: string, taskId: string): CodeZones {
  const lines = code.replace(/\r\n/g, '\n').split('\n');

  let sampleIdx = -1;
  let focusIdx = -1;
  let bottomIdx = -1;

  switch (taskId) {
    case 'task-1': {
      sampleIdx = findLineIndex(lines, ['# Если нажата стрелка влево', 'if game.key_down("LEFT")', "if game.key_down('LEFT')"]);
      const stepIdx = findLineIndex(
        lines,
        ['# ТВОЙ ШАГ'],
        sampleIdx >= 0 ? sampleIdx : 0
      );
      bottomIdx = findLineIndex(
        lines,
        ['# Не даём герою', 'if player.x < 0'],
        Math.max(0, stepIdx >= 0 ? stepIdx : sampleIdx)
      );
      if (sampleIdx >= 0 && stepIdx > sampleIdx) {
        focusIdx = stepIdx;
      } else {
        focusIdx = sampleIdx;
        sampleIdx = -1;
      }
      break;
    }
    case 'task-2': {
      sampleIdx = findLineIndex(lines, ['# Образец движка:', 'player = game.create_sprite']);
      focusIdx = findLineIndex(
        lines,
        ['# СЛОТ 1:', 'gift = game.create_sprite', '# СЛОТ 2:', 'gift.y'],
        sampleIdx >= 0 ? sampleIdx + 1 : 0
      );
      bottomIdx = -1;
      if (!(sampleIdx >= 0 && focusIdx > sampleIdx)) {
        sampleIdx = -1;
      }
      break;
    }
    case 'task-3': {
      sampleIdx = -1;
      focusIdx = findLineIndex(lines, ['# СЛОТ 1', '# ТВОЙ ШАГ:', 'if game.overlaps(player, gift)']);
      bottomIdx = findLineIndex(lines, ['if gift.y > game.height'], Math.max(0, focusIdx));
      break;
    }
    case 'task-4': {
      sampleIdx = -1;
      focusIdx = findLineIndex(lines, ['target =', 'lives =']);
      bottomIdx = findLineIndex(lines, ['speed ='], Math.max(0, focusIdx));
      break;
    }
    case 'task-pro-effects': {
      sampleIdx = -1;
      focusIdx = findLineIndex(lines, ['if game.overlaps(player, gift)']);
      bottomIdx = findLineIndex(lines, ['if gift.y > game.height'], Math.max(0, focusIdx));
      break;
    }
    case 'task-pro-random': {
      focusIdx = findLineIndex(lines, ['if gift.y > game.height:']);
      bottomIdx = findLineIndex(lines, ['hazard.y +='], Math.max(0, focusIdx));
      break;
    }
    case 'task-pro-bonus': {
      focusIdx = findLineIndex(lines, ['# Если герой поймал золотую звезду', 'if game.overlaps(player, bonus)']);
      bottomIdx = findLineIndex(lines, ['if bonus.y > game.height'], Math.max(0, focusIdx));
      break;
    }
    case 'task-pro-combo': {
      focusIdx = findLineIndex(lines, ['# ТВОЙ ШАГ:', 'gift_speed =']);
      bottomIdx = findLineIndex(lines, ['if game.key_down("LEFT")', "if game.key_down('LEFT')"], Math.max(0, focusIdx));
      break;
    }
    case 'task-pro-multi': {
      focusIdx = findLineIndex(lines, ['# Список подарков', 'gifts = [']);
      bottomIdx = findLineIndex(lines, ['bonus = game.create_sprite'], Math.max(0, focusIdx));
      break;
    }
    default:
      break;
  }

  if (focusIdx === -1) {
    return {
      topLines: [],
      sampleLines: [],
      focusLines: lines,
      bottomLines: [],
      topStartLine: 1,
      sampleStartLine: 1,
      focusStartLine: 1,
      bottomStartLine: lines.length + 1,
    };
  }

  const topEnd = sampleIdx >= 0 ? sampleIdx : focusIdx;
  const endFocus = bottomIdx > focusIdx ? bottomIdx : lines.length;
  return {
    topLines: lines.slice(0, topEnd),
    sampleLines: sampleIdx >= 0 ? lines.slice(sampleIdx, focusIdx) : [],
    focusLines: lines.slice(focusIdx, endFocus),
    bottomLines: endFocus < lines.length ? lines.slice(endFocus) : [],
    topStartLine: 1,
    sampleStartLine: topEnd + 1,
    focusStartLine: focusIdx + 1,
    bottomStartLine: endFocus + 1,
  };
}

interface Task2SplitZones {
  ok: boolean;
  topLines: string[];
  topStartLine: number;
  sample1Lines: string[];
  sample1StartLine: number;
  slot1Lines: string[];
  slot1StartLine: number;
  middleLines: string[];
  middleStartLine: number;
  slot2Lines: string[];
  slot2StartLine: number;
  bottomLines: string[];
  bottomStartLine: number;
}

function splitTask2ScratchZones(code: string): Task2SplitZones {
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  const sampleIdx = findLineIndex(lines, ['# Образец движка:', 'player = game.create_sprite']);
  const playerIdx = findLineIndex(lines, ['player = game.create_sprite'], Math.max(0, sampleIdx));
  const slot1Idx = playerIdx >= 0 ? playerIdx + 1 : -1;
  const speedIdx = findLineIndex(lines, ['speed ='], Math.max(0, slot1Idx));
  const slot2Idx = findLineIndex(lines, ['# СЛОТ 2:', 'gift.y'], Math.max(0, speedIdx));
  const returnIdx = findLineIndex(
    lines,
    ['# Готово: возврат наверх', '# Уже готово:', 'if gift.y > game.height'],
    Math.max(0, slot2Idx)
  );

  if (
    sampleIdx === -1 ||
    playerIdx === -1 ||
    speedIdx === -1 ||
    slot2Idx === -1 ||
    returnIdx === -1 ||
    !(slot1Idx <= speedIdx && speedIdx < slot2Idx && slot2Idx < returnIdx)
  ) {
    return {
      ok: false,
      topLines: [],
      topStartLine: 1,
      sample1Lines: [],
      sample1StartLine: 1,
      slot1Lines: [],
      slot1StartLine: 1,
      middleLines: [],
      middleStartLine: 1,
      slot2Lines: [],
      slot2StartLine: 1,
      bottomLines: [],
      bottomStartLine: 1,
    };
  }

  return {
    ok: true,
    topLines: lines.slice(0, sampleIdx),
    topStartLine: 1,
    sample1Lines: lines.slice(sampleIdx, playerIdx + 1),
    sample1StartLine: sampleIdx + 1,
    slot1Lines: lines.slice(slot1Idx, speedIdx),
    slot1StartLine: slot1Idx + 1,
    middleLines: lines.slice(speedIdx, slot2Idx),
    middleStartLine: speedIdx + 1,
    slot2Lines: lines.slice(slot2Idx, returnIdx),
    slot2StartLine: slot2Idx + 1,
    bottomLines: lines.slice(returnIdx),
    bottomStartLine: returnIdx + 1,
  };
}

function stripOuterQuotes(raw: string): string {
  const t = raw.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1);
  }
  return raw;
}

const PortalCodeHint: React.FC<{
  label: string;
  ariaLabel: string;
  tooltip: React.ReactNode;
  compact?: boolean;
}> = ({ label, ariaLabel, tooltip, compact = false }) => {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; below: boolean } | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  const visible = hovered || pinned;

  const updatePosition = () => {
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const tooltipWidth = 288;
    const margin = 12;
    const centerX = rect.left + rect.width / 2;
    const clampedLeft = Math.max(
      margin + tooltipWidth / 2,
      Math.min(window.innerWidth - margin - tooltipWidth / 2, centerX)
    );
    const below = rect.top < 110;
    setCoords({
      top: below ? rect.bottom + 8 : rect.top - 8,
      left: clampedLeft,
      below,
    });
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
    if (!visible) return;
    const onDocPointer = (e: PointerEvent) => {
      if (btnRef.current && !btnRef.current.contains(e.target as Node)) {
        setPinned(false);
        setHovered(false);
      }
    };
    document.addEventListener('pointerdown', onDocPointer);
    return () => document.removeEventListener('pointerdown', onDocPointer);
  }, [visible]);

  return (
    <span className="inline-flex items-center">
      <button
        ref={btnRef}
        type="button"
        onMouseEnter={(e) => {
          // Only trigger hover on real mouse pointers so tablets rely cleanly on tap/click
          if (e.nativeEvent instanceof PointerEvent && e.nativeEvent.pointerType === 'touch') return;
          setHovered(true);
          updatePosition();
        }}
        onMouseLeave={() => setHovered(false)}
        onBlur={() => setHovered(false)}
        onClick={(e) => {
          e.stopPropagation();
          setPinned((prev) => {
            const next = !prev;
            if (!next) setHovered(false);
            return next;
          });
          updatePosition();
        }}
        aria-expanded={visible}
        aria-label={ariaLabel}
        className={`inline-flex items-center gap-1 font-mono font-bold text-[#026468] border-b border-dashed border-[#04898E] hover:text-[#04898E] cursor-pointer touch-manipulation ${
          compact ? 'text-[13.5px]' : 'text-[15px]'
        }`}
      >
        <span>{label}</span>
        <Info size={12.5} className="text-[#04898E] shrink-0" />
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
              transform: coords.below ? 'translate(-50%, 0%)' : 'translate(-50%, -100%)',
            }}
            className="pointer-events-none z-[9999] w-72 px-3.5 py-2.5 rounded-xl bg-[#1D2A35] text-white font-sans text-[13px] font-medium leading-snug whitespace-normal shadow-[0_12px_30px_rgba(15,23,42,0.28)]"
          >
            {tooltip}
          </div>,
          document.body
        )}
    </span>
  );
};

const DtInlineHint: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <PortalCodeHint
    label="dt"
    ariaLabel="Что такое dt?"
    compact={compact}
    tooltip={
      <>
        <strong>dt</strong> — крошечный кусочек секунды, чтобы герой ехал плавно на любом компьютере.
      </>
    }
  />
);

interface OptionChipItem {
  value: string;
  label?: string;
  sound?: SoundEffectKind;
}

const OptionChips: React.FC<{
  label?: string;
  options: OptionChipItem[];
  currentValue: string;
  onSelect: (value: string) => void;
}> = ({ label, options, currentValue, onSelect }) => {
  const normCurrent = currentValue.trim().toLowerCase();
  return (
    <div className="flex flex-wrap items-center gap-1.5 pl-2 pt-0.5">
      {label && <span className="text-[11.5px] font-medium text-[#566875] mr-0.5">{label}</span>}
      {options.map((opt) => {
        const isActive =
          normCurrent.length > 0 && normCurrent === opt.value.trim().toLowerCase();
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => {
              if (opt.sound) soundEffects.play(opt.sound);
              onSelect(opt.value);
            }}
            className={`h-7 px-2.5 rounded-lg border font-mono text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
              isActive
                ? 'bg-[#04898E] border-[#04898E] text-white shadow-sm'
                : 'bg-white border-[#C5DCE2] text-[#24414D] hover:border-[#04898E] hover:bg-[#F0FAFB]'
            }`}
          >
            {opt.sound && (
              <Volume2
                size={12}
                className={isActive ? 'text-white shrink-0' : 'text-[#04898E] shrink-0'}
              />
            )}
            <span>{opt.label ?? opt.value}</span>
          </button>
        );
      })}
    </div>
  );
};

const SOUND_OPTIONS: OptionChipItem[] = [
  { value: 'catch', label: 'catch (подарок)', sound: 'catch' },
  { value: 'hit', label: 'hit (льдина)', sound: 'hit' },
  { value: 'bonus', label: 'bonus (звезда)', sound: 'bonus' },
];

const GIFT_X_PRESETS: OptionChipItem[] = [
  { value: '120', label: '120 · слева' },
  { value: '300', label: '300 · центр' },
  { value: '500', label: '500 · справа' },
];

const GiftXPositionPicker: React.FC<{
  currentX: string;
  onSelectX: (nextX: string) => void;
  positionsSeen?: number[];
}> = ({ currentX, onSelectX, positionsSeen = [] }) => {
  const parsed = Number(currentX);
  const hasValidX = currentX.trim() !== '' && Number.isFinite(parsed);
  const clampedX = hasValidX ? Math.max(0, Math.min(640, parsed)) : 300;
  const giftLeftPct = Math.round((clampedX / 640) * 88 + 6);

  return (
    <div className="rounded-lg bg-white/90 border border-[#CBE4E7] px-3 py-2 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
        <span className="font-semibold text-[#2B4E57]">
          Подвигай ползунок или выбери кнопку — <code className="font-mono font-bold text-[#026468]">x={hasValidX ? clampedX : '?'}</code> сразу обновится в коде
        </span>
        {positionsSeen.length > 0 && (
          <span
            className={`px-2 py-0.5 rounded-md font-bold tabular-nums whitespace-nowrap ${
              positionsSeen.length >= 3
                ? 'bg-[#DDF4ED] text-[#134734]'
                : 'bg-[#E9F6F7] text-[#026468]'
            }`}
          >
            Проверено: {Math.min(3, positionsSeen.length)} из 3
          </span>
        )}
      </div>

      {/* Live mini horizontal track showing gift position */}
      <div className="space-y-1">
        <div className="relative h-8 rounded-md bg-gradient-to-b from-[#132F42] to-[#1D435C] border border-[#2C5168] overflow-hidden select-none">
          <div className="absolute inset-x-2 top-1/2 -translate-y-1/2 h-px bg-white/15" />
          <div className="absolute left-2 top-1 text-[9.5px] font-mono font-bold text-[#9ED8DD]">0</div>
          <div className="absolute right-2 top-1 text-[9.5px] font-mono font-bold text-[#9ED8DD]">640</div>
          <div
            style={{ left: `${giftLeftPct}%` }}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-[17px] leading-none transition-[left] duration-75 drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
          >
            🎁
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <input
            type="range"
            min={20}
            max={600}
            step={10}
            value={Math.max(20, Math.min(600, clampedX))}
            onChange={(e) => onSelectX(e.target.value)}
            aria-label="Позиция подарка по горизонтали x"
            className="flex-1 accent-[#04898E] cursor-pointer h-2"
          />
          <span className="font-mono text-[12px] font-bold text-[#026468] w-14 text-right tabular-nums">
            x = {hasValidX ? clampedX : '—'}
          </span>
        </div>
      </div>

      <OptionChips
        label="Быстро:"
        currentValue={hasValidX ? String(clampedX) : ''}
        options={GIFT_X_PRESETS}
        onSelect={onSelectX}
      />
    </div>
  );
};

const Task3CommandCards: React.FC = () => (
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
    <div className="rounded-xl bg-[#FAFCFE] border border-[#DCE6EE] p-2.5 space-y-1">
      <div className="text-[11px] font-bold uppercase tracking-wide text-[#026468]">
        1. Очки
      </div>
      <div className="font-mono text-[12.5px] font-bold text-[#1D2A35]">score += 1</div>
      <div className="text-[11.5px] leading-snug text-[#4C5F6E]">
        Прибавляет 1 к счёту (постоянную панель сверху подключим в шаге 5).
      </div>
    </div>
    <div className="rounded-xl bg-[#FAFCFE] border border-[#DCE6EE] p-2.5 space-y-1.5">
      <div className="text-[11px] font-bold uppercase tracking-wide text-[#026468]">
        2. Звук — нажми, чтобы послушать
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {SOUND_OPTIONS.map((s) => (
          <button
            key={s.value}
            type="button"
            onClick={() => s.sound && soundEffects.play(s.sound)}
            className="h-6.5 px-2 rounded-md bg-white border border-[#C5DCE2] hover:border-[#04898E] text-[#026468] font-mono text-[11.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Volume2 size={11} />
            <span>{s.value}</span>
          </button>
        ))}
      </div>
    </div>
  </div>
);

const DimmedEngineSection: React.FC<{
  title: string;
  lines: string[];
  startLine: number;
  expanded: boolean;
  onToggle: () => void;
  noteLine?: number | null;
}> = ({ title, lines, startLine, expanded, onToggle, noteLine }) => {
  if (lines.length === 0) return null;
  const endLine = startLine + lines.length - 1;

  return (
    <div className="rounded-xl bg-[#F4F7FA] border border-[#DCE5ED] overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#EBF1F6] transition-colors cursor-pointer"
      >
        <span className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-[#5B6E7D] min-w-0">
          <Settings size={15} className="text-[#788B99] shrink-0" />
          <span className="truncate">{title}</span>
          <span className="text-[#7E909E] font-normal tabular-nums whitespace-nowrap shrink-0">
            · строки {startLine}–{endLine}
          </span>
        </span>
        <span className="text-[12.5px] font-semibold text-[#5B6E7D] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
          <span>{expanded ? 'Свернуть' : 'Показать'}</span>
          {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
        </span>
      </button>

      {expanded && (
        <div className="px-3 py-2.5 border-t border-[#E2EAF1] bg-[#F8FAFC] overflow-x-auto">
          <div className="font-mono text-[13px] leading-relaxed text-[#6E808E] space-y-0.5">
            {lines.map((line, i) => {
              const ln = startLine + i;
              const isLockedRef = noteLine === ln;
              return (
                <div
                  key={ln}
                  className={`flex items-center gap-3 whitespace-pre rounded px-1.5 ${
                    isLockedRef ? 'bg-[#E9EFF5] text-[#455A69] font-medium' : ''
                  }`}
                >
                  <span className="select-none w-5 text-right text-[11.5px] text-[#96A6B3] shrink-0 tabular-nums">
                    {ln}
                  </span>
                  <code className="opacity-85 flex-1">{line || ' '}</code>
                  {isLockedRef && (
                    <span
                      title="Строка движка защищена — ошибка не в ней"
                      className="inline-flex items-center gap-1 text-[11px] font-sans font-semibold text-[#5B6E7D] shrink-0"
                    >
                      <Lock size={11} />
                      <span>не трогаем</span>
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

interface BlankInputProps {
  value: string;
  placeholder: string;
  onChange: (val: string) => void;
  ariaLabel: string;
  widthClass?: string;
}

const BlankInput: React.FC<BlankInputProps> = ({
  value,
  placeholder,
  onChange,
  ariaLabel,
  widthClass = 'w-32',
}) => (
  <input
    type="text"
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
    aria-label={ariaLabel}
    spellCheck={false}
    autoCapitalize="off"
    autoComplete="off"
    className={`${widthClass} h-8 px-2.5 mx-1 rounded-lg bg-white border-2 ${
      value.trim() ? 'border-[#04898E] text-[#123336]' : 'border-[#7AC7CC] text-[#1D2A35]'
    } font-mono text-[15px] font-bold outline-none focus:border-[#026468] focus:ring-2 focus:ring-[#06B8BE]/25 placeholder:text-[#8BA3B2] placeholder:font-normal transition-colors`}
  />
);

export const ScaffoldCodeStudio: React.FC<ScaffoldCodeStudioProps> = ({
  task,
  code,
  onChange,
  onScratchModeChange,
  verifiedForTest,
  error,
  preWarnings,
  giftPositionsSeen,
}) => {
  const defaultFromScratch = (task.defaultMode ?? 'scaffold') === 'scratch';
  const [fromScratch, setFromScratch] = useState<boolean>(defaultFromScratch);
  const [showTopEngine, setShowTopEngine] = useState(false);
  const [showMiddleEngine, setShowMiddleEngine] = useState(false);
  const [showBottomEngine, setShowBottomEngine] = useState(false);
  const [showTask2Sample2, setShowTask2Sample2] = useState(true);
  const [showFullFile, setShowFullFile] = useState(false);

  useEffect(() => {
    onScratchModeChange?.(fromScratch);
  }, [fromScratch, onScratchModeChange]);

  const zones = useMemo(() => splitCodeIntoZones(code, task.id), [code, task.id]);

  const rawErrorLine = error?.line ?? preWarnings[0]?.line ?? null;
  const rawHeaderLine = error?.headerLine ?? preWarnings[0]?.headerLine ?? null;

  // Never blame locked bottom engine lines for an empty ':' block written in the student's focus zone
  const errorLine = useMemo(() => {
    if (!rawErrorLine) return null;
    if (zones.bottomLines.length > 0 && rawErrorLine >= zones.bottomStartLine) {
      if (rawHeaderLine && rawHeaderLine >= zones.focusStartLine && rawHeaderLine < zones.bottomStartLine) {
        return Math.min(zones.bottomStartLine - 1, rawHeaderLine + 1);
      }
      // Fallback: scan focusLines backwards for an unclosed ':' block
      for (let i = zones.focusLines.length - 1; i >= 0; i--) {
        const stripped = zones.focusLines[i].split('#')[0].trim();
        if (stripped.endsWith(':')) {
          return Math.min(zones.bottomStartLine - 1, zones.focusStartLine + i + 1);
        }
      }
    }
    return rawErrorLine;
  }, [rawErrorLine, rawHeaderLine, zones]);

  const errorInTop = Boolean(
    errorLine && zones.topLines.length > 0 && errorLine < zones.sampleStartLine
  );
  const errorInBottom = Boolean(
    errorLine && zones.bottomLines.length > 0 && errorLine >= zones.bottomStartLine
  );

  // Extract & update scaffold blanks cleanly inside `code`
  const scaffoldFields = useMemo(() => {
    const clean = code;
    switch (task.id) {
      case 'task-1': {
        const segment = clean.split('player.x -= speed * dt')[1]?.split('if player.x < 0')[0] ?? '';
        const active = segment
          .split('\n')
          .filter((l) => !l.trim().startsWith('#'))
          .join('\n');
        const keyMatch = active.match(/if\s+game\.key_down\(\s*["']([^"']*)["']\s*\)\s*:/);
        const opMatch = active.match(/player\.x\s*(\+=|-=)\s*/);
        return {
          b1: keyMatch?.[1] ?? '',
          b2Op: opMatch?.[1] ?? '',
        };
      }
      case 'task-2': {
        const giftLine = clean
          .split('\n')
          .find((ln) => ln.includes('create_sprite') && !ln.includes('player =') && !ln.trim().startsWith('#'));
        const gm = giftLine?.match(
          /^\s*([a-zA-Z_]\w*)\s*=\s*game\.create_sprite\(\s*["']?([^"',)]*)["']?\s*,\s*x\s*=\s*(-?\d+)\s*,\s*y\s*=\s*(-?\d+)\s*\)/
        );
        const afterWidth = clean.split('player.x = game.width - player.width')[1] ?? '';
        const fallActive = afterWidth
          .split('if gift.y > game.height')[0]
          .split('\n')
          .filter((l) => !l.trim().startsWith('#'))
          .join('\n');
        const opMatch = fallActive.match(/gift\.y\s*(\+=|-=)\s*/);
        return {
          b1Var: gm?.[1]?.trim() ?? '',
          b1Name: gm?.[2]?.trim() ?? '',
          b1X: gm?.[3] ?? '',
          b1Y: gm?.[4] ?? '0',
          b2Op: opMatch?.[1] ?? '-=',
        };
      }
      case 'task-3': {
        const block = clean.split('hazard.y += hazard_speed * dt')[1]?.split('if gift.y > game.height')[0] ?? clean;
        const active = block
          .split('\n')
          .filter((l) => !l.trim().startsWith('#'))
          .join('\n');
        const m1 = active.match(/\bif\s+game\.overlaps\(\s*player\s*,\s*(gift|hazard)\s*\)\s*:/);
        const afterM1 =
          m1 && typeof m1.index === 'number'
            ? active.slice(m1.index + m1[0].length)
            : active;
        const giftBody = afterM1.split(/\n\s*(?:elif|if)\s+game\.overlaps\b/)[0] ?? '';
        const m2 = giftBody.match(/\b(score\s*\+=\s*1|score\s*-=\s*1|lives\s*-=\s*1|lives\s*\+=\s*1)/);
        const m3 = m1
          ? afterM1.match(/\b(elif|if)\s+game\.overlaps\(\s*player\s*,\s*(hazard|gift)\s*\)\s*:/)
          : null;
        const hasHazardHeader = Boolean(m3);
        const hazardKw = hasHazardHeader ? m3![1] : '';
        const hazardTarget = hasHazardHeader ? m3![2] : '';
        const hazardBody =
          hasHazardHeader && typeof m3!.index === 'number'
            ? afterM1.slice(m3!.index + m3![0].length)
            : '';
        const m4 = hazardBody.match(/\b(lives\s*-=\s*1|lives\s*\+=\s*1|score\s*-=\s*1|score\s*\+=\s*1)/);
        return {
          s1Target: m1?.[1] ?? '',
          s2Action: m2?.[1]?.replace(/\s+/g, ' ') ?? '',
          s3Kw: hazardKw,
          s3Target: hazardTarget,
          s4Action: m4?.[1]?.replace(/\s+/g, ' ') ?? '',
        };
      }
      case 'task-4': {
        const tMatch = clean.match(/^\s*target\s*=\s*(\d+)/m);
        const lMatch = clean.match(/^\s*lives\s*=\s*(\d+)/m);
        const winMatch = clean.match(/game\.win\(\s*["']([^"']*)["']\s*\)/);
        const loseMatch = clean.match(/game\.end\(\s*["']([^"']*)["']\s*\)/);
        return {
          target: tMatch?.[1] ?? '50',
          lives: lMatch?.[1] ?? '3',
          winMsg: winMatch?.[1] ?? 'Победа! Молодец!',
          loseMsg: loseMatch?.[1] ?? 'Игра окончена!',
        };
      }
      case 'task-pro-effects': {
        const giftPart = clean.match(/if\s+game\.overlaps\(\s*player\s*,\s*gift\s*\)\s*:([\s\S]*?)(?=elif\s+game\.overlaps|$)/)?.[1] ?? '';
        const hazardPart = clean.match(/elif\s+game\.overlaps\(\s*player\s*,\s*hazard\s*\)\s*:([\s\S]*?)(?=if\s+gift\.y|$)/)?.[1] ?? '';
        return {
          gSound: giftPart.match(/game\.play_sound\(\s*["']([^"']*)["']\s*\)/)?.[1] ?? '',
          gPopup: giftPart.match(/game\.popup\(\s*["']([^"']*)["']/)?.[1] ?? '',
          hSound: hazardPart.match(/game\.play_sound\(\s*["']([^"']*)["']\s*\)/)?.[1] ?? '',
          hPopup: hazardPart.match(/game\.popup\(\s*["']([^"']*)["']/)?.[1] ?? '',
        };
      }
      case 'task-pro-random': {
        const ifPart = clean.split('if gift.y > game.height')[1]?.split('hazard.y +=')[0] ?? '';
        const xMatch = ifPart.match(/gift\.x\s*=\s*(.+)/);
        const xVal = xMatch?.[1]?.trim() ?? '';
        const randMatch = xVal.match(/^random\.randint\(\s*(.*?)\s*,\s*(.*?)\s*\)$/);
        return {
          b2Min: randMatch ? randMatch[1] : '',
          b2Max: randMatch ? randMatch[2] : '',
        };
      }
      case 'task-pro-bonus': {
        const part = clean.split('overlaps(player, bonus)')[1]?.split('bonus.y = -360')[0] ?? '';
        const active = part
          .split('\n')
          .filter((l) => !l.trim().startsWith('#'))
          .join('\n');
        const scoreMatch = active.match(/score\s*\+=\s*(.+)/);
        const soundMatch = active.match(/game\.play_sound\(\s*["']([^"']*)["']\s*\)/);
        return {
          b1: scoreMatch?.[1]?.trim() ?? '',
          b2: soundMatch?.[1] ?? '',
        };
      }
      case 'task-pro-combo': {
        const match = clean.match(/gift_speed\s*=\s*min\(\s*([^,\s]+)\s*,\s*195\s*\+\s*score\s*\*\s*([^)\s]+)\s*\)/);
        return {
          bCap: match?.[1]?.trim() ?? '',
          bStep: match?.[2]?.trim() ?? '',
        };
      }
      case 'task-pro-multi': {
        const listPart = clean.split('gifts = [')[1]?.split(']')[0] ?? '';
        const giftLines = listPart.split('\n').filter((l) => l.includes('create_sprite'));
        const third = giftLines[2]?.trim() ?? '';
        const xm = third.match(/x\s*=\s*(-?\d+)/);
        const ym = third.match(/y\s*=\s*(-?\d+)/);
        return {
          bX: xm?.[1] ?? '',
          bY: ym?.[1] ?? '',
        };
      }
      default:
        return {};
    }
  }, [code, task.id]);

  const updateTask1 = (nextB1: string, nextOp: string) => {
    const cleanKey = stripOuterQuotes(nextB1).trim();
    const op = nextOp.trim();
    const lines = code.replace(/\r\n/g, '\n').split('\n');
    const leftIdx = findLineIndex(lines, ['player.x -= speed * dt']);
    const endIdx = findLineIndex(lines, ['# Не даём герою', 'if player.x < 0'], Math.max(0, leftIdx));
    if (leftIdx === -1 || endIdx === -1) return;

    const middle: string[] = ['', '    # ТВОЙ ШАГ: допиши 2 строки для движения вправо ("RIGHT")'];
    if (cleanKey || op) {
      middle.push(`    if game.key_down("${cleanKey || 'RIGHT'}"):`);
      middle.push(op ? `        player.x ${op} speed * dt` : '        pass');
      middle.push('');
    } else {
      middle.push('', '');
    }

    const next = [...lines.slice(0, leftIdx + 1), ...middle, ...lines.slice(endIdx)].join('\n');
    onChange(next);
  };

  const updateTask2 = (nextX: string, nextOp: string) => {
    const xVal = nextX.trim();
    const op = nextOp.trim() === '+=' ? '+=' : nextOp.trim() === '-=' ? '-=' : nextOp.trim() || '-=';

    const lines = code.replace(/\r\n/g, '\n').split('\n');
    const playerIdx = findLineIndex(lines, ['player = game.create_sprite']);
    const speedIdx = findLineIndex(lines, ['speed ='], Math.max(0, playerIdx));
    const widthIdx = findLineIndex(lines, ['player.x = game.width - player.width'], Math.max(0, speedIdx));
    const ifIdx = findLineIndex(lines, ['if gift.y > game.height'], Math.max(0, widthIdx));
    if (playerIdx === -1 || speedIdx === -1 || widthIdx === -1 || ifIdx === -1) return;

    const slot1Line = xVal ? `gift = game.create_sprite("gift", x=${xVal}, y=0)` : '';
    const slot1Block = ['# СЛОТ 1: подарок', slot1Line, ''];
    const slot2Block = [
      '',
      '    # СЛОТ 2: падение вниз',
      `    gift.y ${op} gift_speed * dt`,
      '',
      '    # Готово: возврат наверх',
    ];

    const updated = [
      ...lines.slice(0, playerIdx + 1),
      ...slot1Block,
      ...lines.slice(speedIdx, widthIdx + 1),
      ...slot2Block,
      ...lines.slice(ifIdx),
    ].join('\n');
    onChange(updated);
  };

  const updateTask3 = (
    nextS1Target: string,
    nextS2Action: string,
    nextS3Kw: string,
    nextS3Target: string,
    nextS4Action: string
  ) => {
    const lines = code.replace(/\r\n/g, '\n').split('\n');
    const startIdx = findLineIndex(lines, ['# СЛОТ 1', '# ТВОЙ ШАГ:', 'if game.overlaps(player, gift)']);
    const endIdx = findLineIndex(lines, ['if gift.y > game.height'], Math.max(0, startIdx));
    if (startIdx === -1 || endIdx === -1) return;

    const block: string[] = [];
    const hasBranch1 = nextS1Target.trim().length > 0 || nextS2Action.trim().length > 0;
    const hasBranch2 =
      nextS3Kw.trim().length > 0 || nextS3Target.trim().length > 0 || nextS4Action.trim().length > 0;

    block.push('    # СЛОТ 1 — если подарок коснулся героя (if условие:)');
    if (hasBranch1) {
      block.push(`    if game.overlaps(player, ${nextS1Target.trim() || 'gift'}):`);
      block.push('        # СЛОТ 2 — прибавить 1 очко (отступ 4 пробела)');
      if (nextS2Action.trim()) {
        block.push(`        ${nextS2Action.trim()}`);
      }
      block.push(`        ${nextS1Target.trim() === 'hazard' ? 'hazard.y = -200' : 'gift.y = -40'}`);
    } else if (hasBranch2) {
      block.push('    if game.overlaps(player, gift):');
      block.push('        # СЛОТ 2 — прибавить 1 очко (отступ 4 пробела)');
      block.push('        gift.y = -40');
    } else {
      block.push('');
      block.push('        # СЛОТ 2 — прибавить 1 очко (отступ 4 пробела)');
    }

    block.push('');
    block.push('    # СЛОТ 3 — иначе если льдина hazard коснулась героя (elif условие:)');
    if (hasBranch2) {
      const kw = nextS3Kw.trim() === 'if' ? 'if' : 'elif';
      const tgt = nextS3Target.trim() || 'hazard';
      block.push(`    ${kw} game.overlaps(player, ${tgt}):`);
      block.push('        # СЛОТ 4 — отнять 1 жизнь (отступ 4 пробела)');
      if (nextS4Action.trim()) {
        block.push(`        ${nextS4Action.trim()}`);
      }
      block.push(`        ${tgt === 'gift' ? 'gift.y = -40' : 'hazard.y = -200'}`);
    } else {
      block.push('');
      block.push('        # СЛОТ 4 — отнять 1 жизнь (отступ 4 пробела)');
    }
    block.push('');
    const next = [...lines.slice(0, startIdx), ...block, ...lines.slice(endIdx)].join('\n');
    onChange(next);
  };

  const updateTask4 = (nextTarget: string, nextLives: string, nextWinMsg: string, nextLoseMsg: string) => {
    let next = code.replace(/\r\n/g, '\n');
    const cleanTarget = String(Math.max(5, Math.min(200, Math.round(Number(nextTarget) || 50))));
    const cleanLives = String(Math.max(1, Math.min(5, Math.round(Number(nextLives) || 3))));
    if (/^\s*target\s*=\s*\d+/m.test(next)) {
      next = next.replace(/^(\s*target\s*=\s*)\d+/m, `$1${cleanTarget}`);
    } else {
      next = next.replace(/^(\s*score\s*=\s*0.*)$/m, `$1\ntarget = ${cleanTarget}`);
    }
    if (/^\s*lives\s*=\s*\d+/m.test(next)) {
      next = next.replace(/^(\s*lives\s*=\s*)\d+/m, `$1${cleanLives}`);
    }
    const cleanWin = stripOuterQuotes(nextWinMsg).trim() || 'Победа! Молодец!';
    const cleanLose = stripOuterQuotes(nextLoseMsg).trim() || 'Игра окончена!';
    next = next.replace(/game\.win\(\s*["'][^"']*["']\s*\)/, `game.win("${cleanWin}")`);
    next = next.replace(/game\.end\(\s*["'][^"']*["']\s*\)/, `game.end("${cleanLose}")`);
    onChange(next);
  };

  const updateProEffects = (nextGSound: string, nextGPopup: string, nextHSound: string, nextHPopup: string) => {
    const lines = code.replace(/\r\n/g, '\n').split('\n');
    const startIdx = findLineIndex(lines, ['if game.overlaps(player, gift)']);
    const endIdx = findLineIndex(lines, ['if gift.y > game.height'], Math.max(0, startIdx));
    if (startIdx === -1 || endIdx === -1) return;

    const cleanGSound = stripOuterQuotes(nextGSound).trim();
    const cleanGPopup = stripOuterQuotes(nextGPopup).trim();
    const cleanHSound = stripOuterQuotes(nextHSound).trim();
    const cleanHPopup = stripOuterQuotes(nextHPopup).trim();

    const block: string[] = [
      '    if game.overlaps(player, gift):',
      '        score += 1',
      '        # Эффекты подарка:',
    ];
    if (cleanGSound) {
      block.push(`        game.play_sound("${cleanGSound}")`);
    }
    if (cleanGPopup) {
      block.push(`        game.popup("${cleanGPopup}", gift.x + 24, gift.y)`);
    }
    block.push(
      '        gift.y = -40',
      '    elif game.overlaps(player, hazard):',
      '        lives -= 1',
      '        # Эффекты льдины:'
    );
    if (cleanHSound) {
      block.push(`        game.play_sound("${cleanHSound}")`);
    }
    if (cleanHPopup) {
      block.push(`        game.popup("${cleanHPopup}", hazard.x + 24, hazard.y)`);
    }
    block.push('        hazard.y = -200', '');
    const next = [...lines.slice(0, startIdx), ...block, ...lines.slice(endIdx)].join('\n');
    onChange(next);
  };

  const updateProRandom = (nextMin: string, nextMax: string) => {
    const lines = code.replace(/\r\n/g, '\n').split('\n');
    const ifIdx = findLineIndex(lines, ['if gift.y > game.height']);
    const hazardIdx = findLineIndex(lines, ['hazard.y +='], Math.max(0, ifIdx));
    if (ifIdx === -1 || hazardIdx === -1) return;

    const hasRandArg = nextMin.trim().length > 0 || nextMax.trim().length > 0;
    const xExpr = hasRandArg ? `random.randint(${nextMin}, ${nextMax})` : '300';
    const block = [
      '    if gift.y > game.height:',
      '        gift.y = -40',
      '        # ТВОЙ ШАГ: вместо 300 задай случайный x (от 20 до game.width - 60)',
      `        gift.x = ${xExpr}`,
      '',
    ];
    const next = [...lines.slice(0, ifIdx), ...block, ...lines.slice(hazardIdx)].join('\n');
    onChange(next);
  };

  const updateProBonus = (nextB1: string, nextB2: string) => {
    const lines = code.replace(/\r\n/g, '\n').split('\n');
    const overlapIdx = findLineIndex(lines, ['if game.overlaps(player, bonus)']);
    const engineIdx = findLineIndex(
      lines,
      ['# Эффект движка', 'game.popup("+3"', 'bonus.y = -360'],
      Math.max(0, overlapIdx)
    );
    if (overlapIdx === -1 || engineIdx === -1) return;

    const middle: string[] = ['        # ТВОЙ ШАГ (2 строки): 1) +3 очка  2) звук "bonus"'];
    if (nextB1.trim() || nextB2.trim()) {
      if (nextB1.trim()) middle.push(`        score += ${nextB1.trim()}`);
      if (nextB2.trim()) middle.push(`        game.play_sound("${stripOuterQuotes(nextB2)}")`);
    } else {
      middle.push('        ', '        ');
    }

    const next = [...lines.slice(0, overlapIdx + 1), ...middle, ...lines.slice(engineIdx)].join('\n');
    onChange(next);
  };

  const updateProCombo = (nextCap: string, nextStep: string) => {
    const lines = code.replace(/\r\n/g, '\n').split('\n');
    const idx = findLineIndex(lines, ['gift_speed =']);
    if (idx === -1) return;
    const cap = nextCap.trim();
    const step = nextStep.trim();
    lines[idx] =
      cap || step
        ? `    gift_speed = min(${cap || '340'}, 195 + score * ${step || '4'})`
        : '    gift_speed = 200';
    onChange(lines.join('\n'));
  };

  const updateProMulti = (nextX: string, nextY: string) => {
    const lines = code.replace(/\r\n/g, '\n').split('\n');
    const listIdx = findLineIndex(lines, ['gifts = [']);
    const closeIdx = findLineIndex(lines, [']'], Math.max(0, listIdx));
    if (listIdx === -1 || closeIdx === -1) return;

    const middle = [
      '    game.create_sprite("gift", x=120, y=-40),',
      '    game.create_sprite("gift", x=340, y=-190),',
      '    # ТВОЙ ШАГ: добавь 3-й подарок в список ниже (x=540, y=-320) и поставь запятую',
    ];
    if (nextX.trim() || nextY.trim()) {
      middle.push(`    game.create_sprite("gift", x=${nextX.trim() || '540'}, y=${nextY.trim() || '-320'}),`);
    }
    const next = [...lines.slice(0, listIdx + 1), ...middle, ...lines.slice(closeIdx)].join('\n');
    onChange(next);
  };

  const renderScaffoldTarget = () => {
    switch (task.id) {
      case 'task-1': {
        const b1 = scaffoldFields.b1 ?? '';
        const b2Op = scaffoldFields.b2Op ?? '';
        const leftSource = zones.sampleLines.length > 0 ? zones.sampleLines : zones.focusLines;
        const leftStart = zones.sampleLines.length > 0 ? zones.sampleStartLine : zones.focusStartLine;
        const leftIdx = leftSource.findIndex((l) => l.includes('game.key_down("LEFT")'));
        const leftLineNo = leftIdx >= 0 ? leftStart + leftIdx : 11;
        const stepIdx = zones.focusLines.findIndex((l) => l.includes('# ТВОЙ ШАГ'));
        const targetLine1 = stepIdx >= 0 ? zones.focusStartLine + stepIdx + 1 : leftLineNo + 4;
        const targetLine2 = targetLine1 + 1;

        return (
          <div className="space-y-3">
            {/* Bright Sample: LEFT */}
            <div className="rounded-xl bg-[#FAFCFE] border border-[#CFE0E8] p-3.5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] font-bold text-[#566875]">
                <span>Образец — движение влево (уже работает)</span>
                <span className="font-normal">Сделай зеркально для вправо →</span>
              </div>
              <div className="font-mono text-[15.5px] leading-relaxed text-[#1D2A35] space-y-0.5 overflow-x-auto">
                <div className="flex items-baseline gap-3 whitespace-pre">
                  <span className="w-5 text-right text-[12px] text-[#8BA1B0] select-none tabular-nums">
                    {leftLineNo}
                  </span>
                  <span>
                    <span className="text-[#03767A] font-semibold">if</span> game.key_down(
                    <span className="text-[#1E8261] font-semibold">&quot;LEFT&quot;</span>):
                  </span>
                </div>
                <div className="flex items-baseline gap-3 whitespace-pre">
                  <span className="w-5 text-right text-[12px] text-[#8BA1B0] select-none tabular-nums">
                    {leftLineNo + 1}
                  </span>
                  <span>
                    {'    '}player.x <span className="font-bold text-[#B83A3A]">-=</span> speed *{' '}
                    <DtInlineHint compact />
                  </span>
                </div>
              </div>
            </div>

            {/* Bright Target Zone: 2 tiny single-token slots */}
            <div className="rounded-xl bg-[#E9F7F8] border-2 border-[#04898E]/45 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13.5px] font-bold text-[#026468]">
                  ТВОЙ ШАГ — выбери или впиши 2 значения
                </span>
                <span className="text-[12px] font-medium text-[#3F5361]">
                  кавычки, скобки и speed * dt уже на месте
                </span>
              </div>

              <div className="space-y-2.5 font-mono text-[15.5px]">
                {/* Row 1 */}
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-y-1.5 px-3 py-2 rounded-lg bg-white/95 border border-[#BFE6E8]">
                    <span className="w-5 mr-2.5 text-right text-[12px] text-[#04898E] font-bold select-none tabular-nums">
                      {targetLine1}
                    </span>
                    <span className="text-[#03767A] font-semibold mr-1.5">if</span>
                    <span className="text-[#1D2A35]">game.key_down(&quot;</span>
                    <BlankInput
                      value={b1}
                      placeholder="RIGHT"
                      onChange={(v) => updateTask1(v, b2Op)}
                      ariaLabel="Клавиша для движения вправо"
                      widthClass="w-24"
                    />
                    <span className="text-[#1D2A35]">&quot;):</span>
                  </div>
                  <OptionChips
                    label="Варианты:"
                    currentValue={b1}
                    options={[
                      { value: 'LEFT', label: 'LEFT (влево)' },
                      { value: 'RIGHT', label: 'RIGHT (вправо)' },
                      { value: 'UP', label: 'UP (вверх)' },
                    ]}
                    onSelect={(v) => updateTask1(v, b2Op)}
                  />
                </div>

                {/* Row 2 with explicit 4-space indent marker */}
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-y-1.5 px-3 py-2 rounded-lg bg-white/95 border border-[#BFE6E8]">
                    <span className="w-5 mr-2.5 text-right text-[12px] text-[#04898E] font-bold select-none tabular-nums">
                      {targetLine2}
                    </span>
                    <span className="mr-2 px-1.5 py-0.5 rounded bg-[#DDF4ED] text-[#146548] font-sans text-[11.5px] font-bold whitespace-nowrap">
                      4 пробела →
                    </span>
                    <span className="text-[#1D2A35] mr-1.5">player.x</span>
                    <BlankInput
                      value={b2Op}
                      placeholder="+="
                      onChange={(v) => updateTask1(b1, v)}
                      ariaLabel="Знак направления (+= вправо, -= влево)"
                      widthClass="w-14 text-center"
                    />
                    <span className="text-[#1D2A35] ml-1.5">
                      speed * <DtInlineHint compact />
                    </span>
                  </div>
                  <OptionChips
                    label="Знак:"
                    currentValue={b2Op}
                    options={[
                      { value: '-=', label: '-= (влево)' },
                      { value: '+=', label: '+= (вправо)' },
                    ]}
                    onSelect={(v) => updateTask1(b1, v)}
                  />
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'task-2': {
        const b1X = scaffoldFields.b1X ?? '';
        const b2Op = scaffoldFields.b2Op ?? '-=';
        const allLines = code.replace(/\r\n/g, '\n').split('\n');
        const playerIdx = findLineIndex(allLines, ['player = game.create_sprite']);
        const slot1CommentIdx = findLineIndex(allLines, ['# СЛОТ 1:'], Math.max(0, playerIdx));
        const giftCreateIdx = allLines.findIndex(
          (ln) => ln.includes('create_sprite') && !ln.includes('player =') && !ln.trim().startsWith('#')
        );
        const slot1LineNo =
          giftCreateIdx >= 0 ? giftCreateIdx + 1 : slot1CommentIdx >= 0 ? slot1CommentIdx + 2 : 6;
        const slot2MoveIdx = findLineIndex(allLines, ['gift.y +=' , 'gift.y -='], Math.max(0, slot1CommentIdx));
        const slot2LineNo = slot2MoveIdx >= 0 ? slot2MoveIdx + 1 : 22;

        return (
          <div className="space-y-3">
            {/* Mirror Sample 1 & 2 */}
            <div className="rounded-xl bg-[#FAFCFE] border border-[#CFE0E8] p-3.5 space-y-2.5">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-bold text-[#566875]">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock size={12} className="text-[#788B99]" />
                    <span>Образец 1 — герой (строка движка)</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#E0F5F6] text-[#026468] text-[11px] font-bold">
                    точно так же ставим подарок
                  </span>
                </div>
                <div className="font-mono text-[14.5px] leading-relaxed text-[#1D2A35] overflow-x-auto whitespace-pre">
                  player = game.create_sprite(<span className="text-[#1E8261] font-semibold">&quot;player&quot;</span>, x=310, y=410)
                </div>
              </div>

              <div className="pt-2 border-t border-[#E2EAF1] space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-bold text-[#566875]">
                  <span>Образец 2 — твоя строка из шага 1</span>
                  <span className="px-2 py-0.5 rounded-md bg-[#DDF4ED] text-[#146548] text-[11px] font-bold">
                    теперь двигаем по вертикали
                  </span>
                </div>
                <div className="font-mono text-[14.5px] leading-relaxed text-[#1D2A35] overflow-x-auto whitespace-pre">
                  player.x <span className="font-bold text-[#026468]">+=</span> speed * <DtInlineHint compact />
                </div>
              </div>
            </div>

            {/* Two ultra-simple numbered slots synced with real line numbers */}
            <div className="rounded-xl bg-[#E9F7F8] border-2 border-[#04898E]/45 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13.5px] font-bold text-[#026468]">
                  ТВОЙ КОД — строки {slot1LineNo} и {slot2LineNo}
                </span>
                <span className="text-[12px] font-medium text-[#3F5361]">
                  двигай ползунок — число меняется в коде
                </span>
              </div>

              {/* Slot 1: Choose X position with interactive slider & presets */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-y-1.5 px-3 py-2.5 rounded-lg bg-white/95 border border-[#BFE6E8] font-mono text-[14.5px]">
                  <span className="shrink-0 w-5 h-5 mr-2 rounded-full bg-[#04898E] text-white font-sans text-[11.5px] font-bold flex items-center justify-center tabular-nums">
                    1
                  </span>
                  <span className="w-6 mr-2 text-right text-[11.5px] text-[#7A8C98] select-none tabular-nums">
                    {slot1LineNo}
                  </span>
                  <span>gift = game.create_sprite(&quot;gift&quot;, x=</span>
                  <BlankInput
                    value={b1X}
                    placeholder="300"
                    onChange={(v) => updateTask2(v, b2Op)}
                    ariaLabel="Позиция x подарка"
                    widthClass="w-16 text-center"
                  />
                  <span>
                    , y=
                    <PortalCodeHint
                      label="0"
                      ariaLabel="Почему y = 0?"
                      compact
                      tooltip={
                        <>
                          <strong>y = 0</strong> — самый верх экрана. Чем больше y, тем ниже предмет.
                        </>
                      }
                    />
                    )
                  </span>
                </div>
                <GiftXPositionPicker
                  currentX={b1X}
                  onSelectX={(v) => updateTask2(v, b2Op)}
                  positionsSeen={giftPositionsSeen}
                />
              </div>

              {/* Slot 2: Vertical fall (+= instead of -=) */}
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-y-1.5 px-3 py-2.5 rounded-lg bg-white/95 border border-[#BFE6E8] font-mono text-[15px]">
                  <span className="shrink-0 w-5 h-5 mr-2 rounded-full bg-[#04898E] text-white font-sans text-[11.5px] font-bold flex items-center justify-center tabular-nums">
                    2
                  </span>
                  <span className="w-6 mr-2 text-right text-[11.5px] text-[#7A8C98] select-none tabular-nums">
                    {slot2LineNo}
                  </span>
                  <span className="mr-2">gift.y</span>
                  <BlankInput
                    value={b2Op}
                    placeholder="+="
                    onChange={(v) => updateTask2(b1X || '300', v)}
                    ariaLabel="Знак направления падения (+= вниз, -= вверх)"
                    widthClass="w-14 text-center"
                  />
                  <span className="ml-1.5">
                    <PortalCodeHint
                      label="gift_speed"
                      ariaLabel="Что такое gift_speed?"
                      compact
                      tooltip={
                        <>
                          <strong>gift_speed</strong> — скорость падения подарка (195 пикселей в секунду).
                        </>
                      }
                    />{' '}
                    * <DtInlineHint compact />
                  </span>
                </div>
                <OptionChips
                  label="Куда летит:"
                  currentValue={b2Op}
                  options={[
                    { value: '-=', label: '-= (вверх)' },
                    { value: '+=', label: '+= (вниз ↓)' },
                  ]}
                  onSelect={(v) => updateTask2(b1X || '300', v)}
                />
              </div>

              {/* Muted given return-to-top block */}
              <div className="px-3 py-2 rounded-lg bg-[#FAFCFE] border border-[#DCE6EE] font-mono text-[13.5px] text-[#5B6E7D] space-y-0.5">
                <div className="text-[11.5px] font-sans font-semibold text-[#7A8C98] mb-0.5">
                  Готово — возврат наверх:
                </div>
                <div>if gift.y &gt; game.height:</div>
                <div className="pl-4">
                  gift.y ={' '}
                  <PortalCodeHint
                    label="-40"
                    ariaLabel="Почему gift.y = -40?"
                    compact
                    tooltip={
                      <>
                        <strong>−40</strong> — чуть выше верхнего края экрана (y = 0), чтобы подарок выплывал плавно.
                      </>
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'task-3': {
        const s1Target = scaffoldFields.s1Target ?? '';
        const s2Action = scaffoldFields.s2Action ?? '';
        const s3Kw = scaffoldFields.s3Kw ?? '';
        const s3Target = scaffoldFields.s3Target ?? '';
        const s4Action = scaffoldFields.s4Action ?? '';

        return (
          <div className="space-y-3">
            {/* Two separate mirror samples: Sample A (gift) & Sample B (hazard) */}
            <div className="grid sm:grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[#FAFCFE] border border-[#CBE4DC] p-3 space-y-1">
                <div className="flex items-center justify-between gap-2 text-[12px] font-bold text-[#146548]">
                  <span>Образец А · подарок</span>
                  <span className="px-1.5 py-0.5 rounded bg-[#DDF4ED] text-[11px]">награда</span>
                </div>
                <div className="font-mono text-[13.5px] leading-relaxed text-[#1D2A35]">
                  <div>
                    <span className="text-[#03767A] font-semibold">if</span> game.overlaps(player, <span className="text-[#026468] font-semibold">gift</span>):
                  </div>
                  <div className="pl-4">
                    score <span className="font-bold text-[#026468]">+=</span> 1
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#FAFCFE] border border-[#EBCACA] p-3 space-y-1">
                <div className="flex items-center justify-between gap-2 text-[12px] font-bold text-[#8A2626]">
                  <span>Образец Б · льдина</span>
                  <span className="px-1.5 py-0.5 rounded bg-[#FCEAEA] text-[11px]">опасность</span>
                </div>
                <div className="font-mono text-[13.5px] leading-relaxed text-[#1D2A35]">
                  <div>
                    <span className="text-[#03767A] font-semibold">elif</span> game.overlaps(player, <span className="text-[#B83A3A] font-semibold">hazard</span>):
                  </div>
                  <div className="pl-4">
                    lives <span className="font-bold text-[#B83A3A]">-=</span> 1
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[#E9F7F8] border-2 border-[#04898E]/45 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13.5px] font-bold text-[#026468]">
                  ТВОЙ ШАГ — 4 слота блока if / elif
                </span>
                <span className="text-[12px] font-medium text-[#3F5361]">
                  выбирай кнопки — код обновится сам
                </span>
              </div>

              <div className="space-y-2.5 font-mono text-[14.5px]">
                {/* Slot 1 */}
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-y-1.5 px-3 py-2 rounded-lg bg-white/95 border border-[#BFE6E8]">
                    <span className="shrink-0 w-5 h-5 mr-2 rounded-full bg-[#04898E] text-white font-sans text-[11.5px] font-bold flex items-center justify-center tabular-nums">
                      1
                    </span>
                    <span className="text-[#03767A] font-semibold mr-1.5">if</span>
                    <span>game.overlaps(player, </span>
                    <BlankInput
                      value={s1Target}
                      placeholder="gift"
                      onChange={(v) => updateTask3(v, s2Action, s3Kw, s3Target, s4Action)}
                      ariaLabel="Слот 1: объект проверки"
                      widthClass="w-20 text-center"
                    />
                    <span>):</span>
                  </div>
                  <OptionChips
                    label="Кого ловим:"
                    currentValue={s1Target}
                    options={[
                      { value: 'gift', label: 'gift (подарок)' },
                      { value: 'hazard', label: 'hazard (льдина)' },
                    ]}
                    onSelect={(v) => updateTask3(v, s2Action, s3Kw, s3Target, s4Action)}
                  />
                </div>

                {/* Slot 2 */}
                <div className="space-y-1 pl-3 border-l-2 border-[#04898E]/30">
                  <div className="flex flex-wrap items-center gap-y-1.5 px-3 py-2 rounded-lg bg-white/95 border border-[#BFE6E8]">
                    <span className="shrink-0 w-5 h-5 mr-2 rounded-full bg-[#04898E] text-white font-sans text-[11.5px] font-bold flex items-center justify-center tabular-nums">
                      2
                    </span>
                    <BlankInput
                      value={s2Action}
                      placeholder="score += 1"
                      onChange={(v) => updateTask3(s1Target, v, s3Kw, s3Target, s4Action)}
                      ariaLabel="Слот 2: действие за подарок"
                      widthClass="w-36 text-center"
                    />
                  </div>
                  <OptionChips
                    label="Что делать:"
                    currentValue={s2Action}
                    options={[
                      { value: 'score += 1', label: 'score += 1 (+1 очко)' },
                      { value: 'score -= 1', label: 'score -= 1 (−1 очко)' },
                      { value: 'lives -= 1', label: 'lives -= 1 (−1 жизнь)' },
                    ]}
                    onSelect={(v) => updateTask3(s1Target, v, s3Kw, s3Target, s4Action)}
                  />
                </div>

                {/* Slot 3 */}
                <div className="space-y-1 pt-1">
                  <div className="flex flex-wrap items-center gap-y-1.5 px-3 py-2 rounded-lg bg-white/95 border border-[#BFE6E8]">
                    <span className="shrink-0 w-5 h-5 mr-2 rounded-full bg-[#04898E] text-white font-sans text-[11.5px] font-bold flex items-center justify-center tabular-nums">
                      3
                    </span>
                    <BlankInput
                      value={s3Kw}
                      placeholder="elif"
                      onChange={(v) => updateTask3(s1Target, s2Action, v, s3Target || 'hazard', s4Action)}
                      ariaLabel="Слот 3: elif или if"
                      widthClass="w-16 text-center"
                    />
                    <span className="ml-1.5">game.overlaps(player, </span>
                    <BlankInput
                      value={s3Target}
                      placeholder="hazard"
                      onChange={(v) => updateTask3(s1Target, s2Action, s3Kw || 'elif', v, s4Action)}
                      ariaLabel="Слот 3: объект льдины"
                      widthClass="w-20 text-center"
                    />
                    <span>):</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <OptionChips
                      label="Ветка:"
                      currentValue={s3Kw}
                      options={[
                        { value: 'elif', label: 'elif (иначе, если)' },
                        { value: 'if', label: 'if (отдельно)' },
                      ]}
                      onSelect={(v) => updateTask3(s1Target, s2Action, v, s3Target || 'hazard', s4Action)}
                    />
                    <OptionChips
                      label="Объект:"
                      currentValue={s3Target}
                      options={[
                        { value: 'hazard', label: 'hazard (льдина)' },
                        { value: 'gift', label: 'gift (подарок)' },
                      ]}
                      onSelect={(v) => updateTask3(s1Target, s2Action, s3Kw || 'elif', v, s4Action)}
                    />
                  </div>
                </div>

                {/* Slot 4 */}
                <div className="space-y-1 pl-3 border-l-2 border-[#C85A5A]/35">
                  <div className="flex flex-wrap items-center gap-y-1.5 px-3 py-2 rounded-lg bg-white/95 border border-[#BFE6E8]">
                    <span className="shrink-0 w-5 h-5 mr-2 rounded-full bg-[#B83A3A] text-white font-sans text-[11.5px] font-bold flex items-center justify-center tabular-nums">
                      4
                    </span>
                    <BlankInput
                      value={s4Action}
                      placeholder="lives -= 1"
                      onChange={(v) => updateTask3(s1Target, s2Action, s3Kw || 'elif', s3Target || 'hazard', v)}
                      ariaLabel="Слот 4: действие за льдину"
                      widthClass="w-36 text-center"
                    />
                  </div>
                  <OptionChips
                    label="Что делать:"
                    currentValue={s4Action}
                    options={[
                      { value: 'lives -= 1', label: 'lives -= 1 (−1 жизнь)' },
                      { value: 'lives += 1', label: 'lives += 1 (+1 жизнь)' },
                      { value: 'score -= 1', label: 'score -= 1 (−1 очко)' },
                    ]}
                    onSelect={(v) => updateTask3(s1Target, s2Action, s3Kw || 'elif', s3Target || 'hazard', v)}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FAFCFE] border border-[#DCE6EE] text-[12px] text-[#5B6E7D]">
                <span>Сброс подарка и льдины наверх движок делает автоматически. Звук и «+1» — в PRO-бонусе!</span>
              </div>
            </div>
          </div>
        );
      }

      case 'task-4': {
        const target = Number(scaffoldFields.target ?? 50) || 50;
        const lives = Number(scaffoldFields.lives ?? 3) || 3;
        const winMsg = scaffoldFields.winMsg ?? 'Победа! Молодец!';
        const loseMsg = scaffoldFields.loseMsg ?? 'Игра окончена!';

        return (
          <div className="space-y-3">
            <div className="rounded-xl bg-[#E9F7F8] border-2 border-[#04898E]/45 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13.5px] font-bold text-[#026468]">
                  НАСТРОЙ СВОЮ ВЕРСИЮ ИГРЫ
                </span>
                <span className="text-[12px] font-medium text-[#3F5361]">
                  меняй числа — условия уже готовы
                </span>
              </div>

              {/* Target score slider + presets */}
              <div className="rounded-xl bg-white/95 border border-[#BFE6E8] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[15px] font-bold text-[#1D2A35]">
                    target = <span className="text-[#026468]">{target}</span>
                  </span>
                  <span className="text-[12.5px] font-semibold text-[#566875]">
                    {target <= 25 ? 'Лёгкая игра' : target <= 65 ? 'Обычная сложность' : 'Сложный вызов'}
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={120}
                  step={5}
                  value={Math.max(10, Math.min(120, target))}
                  onChange={(e) => updateTask4(e.target.value, String(lives), winMsg, loseMsg)}
                  aria-label="Цель очков target"
                  className="w-full accent-[#04898E] cursor-pointer"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { v: '20', label: '20 · легко' },
                    { v: '50', label: '50 · норма' },
                    { v: '100', label: '100 · сложно' },
                  ].map((preset) => (
                    <button
                      key={preset.v}
                      type="button"
                      onClick={() => updateTask4(preset.v, String(lives), winMsg, loseMsg)}
                      className={`h-8 px-3 rounded-lg text-[12.5px] font-bold border cursor-pointer transition-colors ${
                        String(target) === preset.v
                          ? 'bg-[#04898E] border-[#04898E] text-white'
                          : 'bg-[#F4F8FB] border-[#C6D5E0] text-[#2A3C49] hover:border-[#04898E]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Starting lives presets */}
              <div className="rounded-xl bg-white/95 border border-[#BFE6E8] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[15px] font-bold text-[#1D2A35]">
                    lives = <span className="text-[#B83A3A]">{lives}</span>
                  </span>
                  <span className="text-[12.5px] text-[#566875]">сердечек на старте</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { v: '1', label: '1 · хардкор' },
                    { v: '3', label: '3 · норма' },
                    { v: '5', label: '5 · спокойно' },
                  ].map((preset) => (
                    <button
                      key={preset.v}
                      type="button"
                      onClick={() => updateTask4(String(target), preset.v, winMsg, loseMsg)}
                      className={`h-9 px-3.5 rounded-lg text-[13px] font-bold border cursor-pointer transition-colors ${
                        String(lives) === preset.v
                          ? 'bg-[#B83A3A] border-[#B83A3A] text-white'
                          : 'bg-[#F4F8FB] border-[#C6D5E0] text-[#2A3C49] hover:border-[#B83A3A]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional messages */}
              <div className="grid sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[12px] font-bold text-[#146548]">Надпись победы:</label>
                  <input
                    type="text"
                    value={winMsg}
                    onChange={(e) => updateTask4(String(target), String(lives), e.target.value, loseMsg)}
                    className="w-full h-9 px-3 rounded-lg bg-white border border-[#BFE6E8] text-[13px] font-semibold text-[#1D2A35] focus:outline-none focus:border-[#04898E]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-bold text-[#8A2626]">Надпись при 0 жизней:</label>
                  <input
                    type="text"
                    value={loseMsg}
                    onChange={(e) => updateTask4(String(target), String(lives), winMsg, e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-white border border-[#BFE6E8] text-[13px] font-semibold text-[#1D2A35] focus:outline-none focus:border-[#B83A3A]"
                  />
                </div>
              </div>
            </div>

            {/* Ready-made conditions preview (read-only) */}
            <div className="rounded-xl bg-[#FAFCFE] border border-[#CFE0E8] p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#566875]">
                <Lock size={12} className="text-[#788B99]" />
                <span>Готовые условия финала (уже в коде)</span>
              </div>
              <div className="font-mono text-[13.5px] leading-relaxed text-[#1D2A35] space-y-0.5 overflow-x-auto">
                <div>game.set_hud(score=score, lives=lives)</div>
                <div>
                  <span className="text-[#03767A] font-semibold">if</span> score &gt;= <strong className="text-[#026468]">{target}</strong>:
                </div>
                <div className="pl-4 text-[#146548]">game.win(&quot;{winMsg}&quot;)</div>
                <div>
                  <span className="text-[#03767A] font-semibold">if</span> lives &lt;= <strong className="text-[#B83A3A]">0</strong>:
                </div>
                <div className="pl-4 text-[#8A2626]">game.end(&quot;{loseMsg}&quot;)</div>
              </div>
            </div>
          </div>
        );
      }

      case 'task-pro-effects': {
        const gSound = (scaffoldFields.gSound ?? '').trim();
        const gPopup = (scaffoldFields.gPopup ?? '').trim();
        const hSound = (scaffoldFields.hSound ?? '').trim();
        const hPopup = (scaffoldFields.hPopup ?? '').trim();
        const effectsEnabled =
          gSound === 'catch' && gPopup.length > 0 && hSound === 'hit' && hPopup.length > 0;

        return (
          <div className="rounded-xl bg-[#E9F7F8] border-2 border-[#04898E]/45 p-4 space-y-3.5">
            {/* Single master toggle (Variant A) */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[14.5px] font-bold text-[#026468]">
                <Volume2 size={18} className="shrink-0" />
                <span>Добавить звук и всплывающий текст</span>
              </div>
              <div
                className="inline-flex items-center p-1 rounded-xl bg-white border border-[#BFE6E8]"
                role="group"
                aria-label="Переключатель эффектов"
              >
                <button
                  type="button"
                  onClick={() => updateProEffects('catch', '+1', 'hit', '-1 жизнь')}
                  className={`h-9 px-4 rounded-lg text-[13.5px] font-bold transition-colors cursor-pointer ${
                    effectsEnabled
                      ? 'bg-[#04898E] text-white shadow-sm'
                      : 'text-[#3F5361] hover:text-[#026468] hover:bg-[#F0FAFB]'
                  }`}
                >
                  ВКЛ
                </button>
                <button
                  type="button"
                  onClick={() => updateProEffects('', '', '', '')}
                  className={`h-9 px-4 rounded-lg text-[13.5px] font-bold transition-colors cursor-pointer ${
                    !effectsEnabled
                      ? 'bg-[#3F5361] text-white shadow-sm'
                      : 'text-[#566875] hover:text-[#1D2A35] hover:bg-[#F4F8FB]'
                  }`}
                >
                  ВЫКЛ
                </button>
              </div>
            </div>

            {/* Clear two-branch preview (Подарок / Льдина) */}
            <div className="grid sm:grid-cols-2 gap-2.5">
              <div
                className={`rounded-xl p-3 space-y-1.5 border transition-colors ${
                  effectsEnabled
                    ? 'bg-white border-[#CBE4DC]'
                    : 'bg-white/60 border-dashed border-[#C7D7E0] opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-[12.5px] font-bold text-[#146548]">
                    Подарок (при поимке)
                  </span>
                  <button
                    type="button"
                    onClick={() => soundEffects.play('catch')}
                    title="Послушать звук catch"
                    className="h-6 px-2 rounded-md bg-[#E6F5EE] hover:bg-[#D1EDE0] text-[#146548] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 size={11} />
                    <span>catch</span>
                  </button>
                </div>
                <div className="font-mono text-[12.5px] leading-relaxed text-[#1D2A35] break-words">
                  <div>game.play_sound(&quot;catch&quot;)</div>
                  <div>game.popup(&quot;+1&quot;, gift.x + 24, gift.y)</div>
                </div>
              </div>

              <div
                className={`rounded-xl p-3 space-y-1.5 border transition-colors ${
                  effectsEnabled
                    ? 'bg-white border-[#EBCACA]'
                    : 'bg-white/60 border-dashed border-[#C7D7E0] opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-[12.5px] font-bold text-[#8A2626]">
                    Льдина (hazard, при ударе)
                  </span>
                  <button
                    type="button"
                    onClick={() => soundEffects.play('hit')}
                    title="Послушать звук hit"
                    className="h-6 px-2 rounded-md bg-[#FCEAEA] hover:bg-[#F7D7D7] text-[#8A2626] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 size={11} />
                    <span>hit</span>
                  </button>
                </div>
                <div className="font-mono text-[12.5px] leading-relaxed text-[#1D2A35] break-words">
                  <div>game.play_sound(&quot;hit&quot;)</div>
                  <div>game.popup(&quot;-1 жизнь&quot;, hazard.x + 24, hazard.y)</div>
                </div>
              </div>
            </div>

            <div className="text-[12.5px] text-[#3F5361]">
              {effectsEnabled
                ? 'Эффекты добавлены в обе ветки — нажми «Проверить код», чтобы испытать в игре!'
                : 'Нажми «ВКЛ», чтобы автоматически вставить эти 4 команды в код.'}
            </div>
          </div>
        );
      }

      case 'task-pro-random': {
        const b2Min = scaffoldFields.b2Min ?? '';
        const b2Max = scaffoldFields.b2Max ?? '';
        return (
          <div className="rounded-xl bg-[#E9F7F8] border-2 border-[#04898E]/45 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13.5px] font-bold text-[#026468]">
                БОНУС 6 — случайный x подарка
              </span>
              <span className="text-[12.5px] font-medium text-[#3F5361]">
                выбери «от» и «до»
              </span>
            </div>

            <div className="rounded-lg bg-white/95 border border-[#BFE6E8] px-3 py-2 text-[13px] text-[#223B45] space-y-0.5">
              <div className="flex items-center gap-2 font-semibold text-[#026468]">
                <Dices size={14} className="shrink-0" />
                <span>
                  <code className="font-mono">randint(1, 6)</code> → выпадает 1…6, включая оба края
                </span>
              </div>
              <div className="text-[#455F6B] pl-5">
                Твой: от <strong className="font-mono text-[#026468]">20</strong> до правого края (<strong className="font-mono text-[#026468]">game.width - 60</strong>)
              </div>
            </div>

            <div className="space-y-2 font-mono text-[15px]">
              <div className="px-3 py-2 rounded-lg bg-[#FAFCFE] border border-[#DCE6EE] text-[#4C5F6E] space-y-1">
                <div>
                  <span className="text-[#03767A] font-semibold">if</span> gift.y &gt; game.height:
                </div>
                <div className="pl-4">
                  gift.y ={' '}
                  <PortalCodeHint
                    label="-40"
                    ariaLabel="Почему gift.y = -40?"
                    compact
                    tooltip={
                      <>
                        <strong>−40</strong> — чуть выше верхнего края экрана (y = 0), чтобы подарок выплывал плавно.
                      </>
                    }
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-y-1.5 px-3 py-2 rounded-lg bg-white/95 border border-[#BFE6E8]">
                  <span className="mr-2 px-1.5 py-0.5 rounded bg-[#DDF4ED] text-[#146548] font-sans text-[11.5px] font-bold whitespace-nowrap">
                    4 пробела →
                  </span>
                  <span>gift.x = random.randint(</span>
                  <BlankInput
                    value={b2Min}
                    placeholder="20"
                    onChange={(v) => updateProRandom(v, b2Max)}
                    ariaLabel="Левая граница (от)"
                    widthClass="w-16 text-center"
                  />
                  <span>,</span>
                  <BlankInput
                    value={b2Max}
                    placeholder="game.width - 60"
                    onChange={(v) => updateProRandom(b2Min, v)}
                    ariaLabel="Правая граница (до)"
                    widthClass="w-40 max-w-full text-center"
                  />
                  <span>)</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <OptionChips
                    label="от:"
                    currentValue={b2Min}
                    options={[
                      { value: '0', label: '0 (впритык)' },
                      { value: '20', label: '20 (с отступом)' },
                    ]}
                    onSelect={(v) => updateProRandom(v, b2Max)}
                  />
                  <OptionChips
                    label="до:"
                    currentValue={b2Max}
                    options={[
                      { value: 'game.width', label: 'game.width (вылезет)' },
                      { value: 'game.width - 60', label: 'game.width - 60 (внутри)' },
                    ]}
                    onSelect={(v) => updateProRandom(b2Min, v)}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2 pt-0.5 text-[13px] text-[#2F4856]">
              <Info size={15} className="text-[#04898E] shrink-0 mt-0.5" />
              <span>
                Границы поля: от{' '}
                <PortalCodeHint
                  label="20"
                  ariaLabel="Почему левая граница 20?"
                  compact
                  tooltip={
                    <>
                      <strong>20</strong> — отступ от левого края (0), чтобы подарок не прилипал к стенке.
                    </>
                  }
                />{' '}
                до{' '}
                <PortalCodeHint
                  label="game.width - 60"
                  ariaLabel="Почему правая граница game.width - 60?"
                  compact
                  tooltip={
                    <>
                      <strong>− 60</strong> — ширина подарка (~54 px) плюс отступ справа, чтобы он не вылезал за правый край экрана (700).
                    </>
                  }
                />
                .
              </span>
            </div>
          </div>
        );
      }

      case 'task-pro-bonus': {
        const b1 = scaffoldFields.b1 ?? '';
        const b2 = scaffoldFields.b2 ?? '';
        return (
          <div className="space-y-3">
            {/* Mirror sample: gift from Step 3 */}
            <div className="rounded-xl bg-[#FAFCFE] border border-[#CFE0E8] p-3.5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] font-bold text-[#566875]">
                <span>Образец из шага 3 — обычный подарок</span>
                <span className="font-normal">Звезда даёт больше очков!</span>
              </div>
              <div className="font-mono text-[14.5px] leading-relaxed text-[#1D2A35] space-y-0.5">
                <div>
                  <span className="text-[#03767A] font-semibold">if</span> game.overlaps(player, gift):
                </div>
                <div className="pl-4">score += 1 · game.play_sound(&quot;catch&quot;)</div>
              </div>
            </div>

            <div className="rounded-xl bg-[#E9F7F8] border-2 border-[#04898E]/45 p-4 space-y-2.5">
              <div className="text-[13.5px] font-bold text-[#026468]">
                БОНУС 7 — поимка золотой звезды (+3 очка)
              </div>
              <div className="px-3 py-2 rounded-lg bg-[#FAFCFE] border border-[#DCE6EE] font-mono text-[15px] text-[#1D2A35]">
                <span className="text-[#03767A] font-semibold">if</span> game.overlaps(player, bonus):
              </div>
              <div className="space-y-2.5 font-mono text-[15px]">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-y-1.5 px-3 py-2 rounded-lg bg-white/95 border border-[#BFE6E8]">
                    <span className="shrink-0 w-5 h-5 mr-2 rounded-full bg-[#04898E] text-white font-sans text-[11.5px] font-bold flex items-center justify-center tabular-nums">
                      1
                    </span>
                    <span className="mr-1.5">score +=</span>
                    <BlankInput
                      value={b1}
                      placeholder="3"
                      onChange={(v) => updateProBonus(v, b2)}
                      ariaLabel="Сколько очков за звезду"
                      widthClass="w-16 text-center"
                    />
                  </div>
                  <OptionChips
                    label="Сколько очков:"
                    currentValue={b1}
                    options={[
                      { value: '1', label: '1 (как подарок)' },
                      { value: '3', label: '3 (звезда!)' },
                      { value: '5', label: '5 (много)' },
                    ]}
                    onSelect={(v) => updateProBonus(v, b2)}
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-y-1.5 px-3 py-2 rounded-lg bg-white/95 border border-[#BFE6E8]">
                    <span className="shrink-0 w-5 h-5 mr-2 rounded-full bg-[#04898E] text-white font-sans text-[11.5px] font-bold flex items-center justify-center tabular-nums">
                      2
                    </span>
                    <span>game.play_sound(&quot;</span>
                    <BlankInput
                      value={b2}
                      placeholder="bonus"
                      onChange={(v) => updateProBonus(b1, v)}
                      ariaLabel="Звук звезды"
                      widthClass="w-24 text-center"
                    />
                    <span>&quot;)</span>
                  </div>
                  <OptionChips
                    label="Звук:"
                    currentValue={b2}
                    options={SOUND_OPTIONS}
                    onSelect={(v) => updateProBonus(b1, v)}
                  />
                </div>
              </div>

              <div className="px-3 py-2 rounded-lg bg-[#FAFCFE] border border-[#DCE6EE] font-mono text-[12.5px] text-[#5B6E7D]">
                <span className="font-sans font-semibold text-[#7A8C98]">Движок сделает сам: </span>
                game.popup(&quot;+3&quot;, ...)
              </div>
            </div>
          </div>
        );
      }

      case 'task-pro-combo': {
        const bCap = scaffoldFields.bCap ?? '';
        const bStep = scaffoldFields.bStep ?? '';
        const capNum = Number(bCap) || 340;
        const stepNum = Number(bStep) || 4;
        const s0 = Math.min(capNum, 195 + 0 * stepNum);
        const s10 = Math.min(capNum, 195 + 10 * stepNum);
        const s50 = Math.min(capNum, 195 + 50 * stepNum);

        return (
          <div className="rounded-xl bg-[#E9F7F8] border-2 border-[#04898E]/45 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13.5px] font-bold text-[#026468]">
                БОНУС 8 — выбери потолок и шаг ускорения
              </span>
              <span className="text-[12px] font-medium text-[#3F5361]">
                combo=combo уже подключён движком
              </span>
            </div>

            <div className="space-y-2 font-mono text-[15px]">
              <div className="flex flex-wrap items-center gap-y-1.5 px-3 py-2.5 rounded-lg bg-white/95 border border-[#BFE6E8]">
                <span className="mr-1.5">gift_speed = min(</span>
                <BlankInput
                  value={bCap}
                  placeholder="340"
                  onChange={(v) => updateProCombo(v, bStep)}
                  ariaLabel="Максимальная скорость (потолок)"
                  widthClass="w-16 text-center"
                />
                <span>, 195 + score * </span>
                <BlankInput
                  value={bStep}
                  placeholder="4"
                  onChange={(v) => updateProCombo(bCap, v)}
                  ariaLabel="На сколько ускоряться за каждое очко"
                  widthClass="w-14 text-center"
                />
                <span>)</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <OptionChips
                  label="Потолок:"
                  currentValue={bCap}
                  options={[
                    { value: '260', label: '260 (легко)' },
                    { value: '340', label: '340 (норма)' },
                    { value: '450', label: '450 (безумно!)' },
                  ]}
                  onSelect={(v) => updateProCombo(v, bStep)}
                />
                <OptionChips
                  label="Шаг за очко:"
                  currentValue={bStep}
                  options={[
                    { value: '2', label: '+2' },
                    { value: '4', label: '+4' },
                    { value: '8', label: '+8' },
                  ]}
                  onSelect={(v) => updateProCombo(bCap, v)}
                />
              </div>
            </div>

            {/* Live calculator */}
            <div className="rounded-lg bg-white/95 border border-[#BFE6E8] px-3 py-2 text-[12.5px] text-[#2F4856] flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-bold text-[#026468]">Живой расчёт:</span>
              <span className="font-mono tabular-nums">
                0 очков → <strong>{s0}</strong>
              </span>
              <span aria-hidden="true" className="text-[#9CB0BE]">·</span>
              <span className="font-mono tabular-nums">
                10 очков → <strong>{s10}</strong>
              </span>
              <span aria-hidden="true" className="text-[#9CB0BE]">·</span>
              <span className="font-mono tabular-nums">
                50 очков → <strong>{s50}</strong>
                {195 + 50 * stepNum > capNum ? ' (потолок!)' : ''}
              </span>
            </div>
          </div>
        );
      }

      case 'task-pro-multi': {
        const bX = scaffoldFields.bX ?? '';
        const bY = scaffoldFields.bY ?? '';
        return (
          <div className="rounded-xl bg-[#E9F7F8] border-2 border-[#04898E]/45 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13.5px] font-bold text-[#026468]">
                БОНУС 9 — 3-й подарок в списке gifts
              </span>
              <span className="text-[12px] font-medium text-[#3F5361]">
                кавычки, скобки и запятая снаружи
              </span>
            </div>

            <div className="rounded-lg bg-[#FAFCFE] border border-[#DCE6EE] px-3 py-2 font-mono text-[13.5px] text-[#4C5F6E] space-y-1">
              <div>gifts = [</div>
              <div className="pl-4">game.create_sprite(&quot;gift&quot;, x=120, y=-40),</div>
              <div className="pl-4">game.create_sprite(&quot;gift&quot;, x=340, y=-190),</div>
            </div>

            <div className="space-y-2 font-mono text-[14.5px]">
              <div className="flex flex-wrap items-center gap-y-1.5 px-3 py-2.5 rounded-lg bg-white/95 border border-[#BFE6E8]">
                <span className="mr-2 px-1.5 py-0.5 rounded bg-[#DDF4ED] text-[#146548] font-sans text-[11.5px] font-bold whitespace-nowrap">
                  4 пробела →
                </span>
                <span>game.create_sprite(&quot;gift&quot;, x=</span>
                <BlankInput
                  value={bX}
                  placeholder="540"
                  onChange={(v) => updateProMulti(v, bY)}
                  ariaLabel="Позиция x третьего подарка"
                  widthClass="w-16 text-center"
                />
                <span>, y=</span>
                <BlankInput
                  value={bY}
                  placeholder="-320"
                  onChange={(v) => updateProMulti(bX, v)}
                  ariaLabel="Стартовая высота y третьего подарка"
                  widthClass="w-16 text-center"
                />
                <span>),</span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <OptionChips
                  label="x:"
                  currentValue={bX}
                  options={[{ value: '480' }, { value: '540' }, { value: '600' }]}
                  onSelect={(v) => updateProMulti(v, bY)}
                />
                <OptionChips
                  label="y (очередь):"
                  currentValue={bY}
                  options={[
                    { value: '-260', label: '-260 (скоро)' },
                    { value: '-320', label: '-320 (позже)' },
                    { value: '-400', label: '-400 (ещё позже)' },
                  ]}
                  onSelect={(v) => updateProMulti(bX, v)}
                />
              </div>
            </div>

            <div className="flex items-start gap-2 pt-0.5 text-[12.5px] text-[#2F4856]">
              <Info size={14} className="text-[#04898E] shrink-0 mt-0.5" />
              <span>
                Отрицательный{' '}
                <PortalCodeHint
                  label="y = -320"
                  ariaLabel="Почему y = -320?"
                  compact
                  tooltip={
                    <>
                      Чем ниже число (−40 → −190 → −320), тем выше над экраном стартует подарок — поэтому они вылетают красиво по очереди!
                    </>
                  }
                />{' '}
                ставит 3-й подарок выше экрана, чтобы все 3 падали волной, а не вместе.
              </span>
            </div>
          </div>
        );
      }

      default:
        return null;
    }
  };

  const focusSliceCode = zones.focusLines.join('\n');

  const handleFocusSliceChange = (nextSlice: string) => {
    const parts: string[] = [];
    if (zones.topLines.length > 0) parts.push(zones.topLines.join('\n'));
    if (zones.sampleLines.length > 0) parts.push(zones.sampleLines.join('\n'));
    parts.push(nextSlice);
    if (zones.bottomLines.length > 0) parts.push(zones.bottomLines.join('\n'));
    onChange(parts.join('\n'));
  };

  const focusErrorLine =
    errorLine && errorLine >= zones.focusStartLine && errorLine < zones.bottomStartLine
      ? errorLine - zones.focusStartLine + 1
      : null;

  const scaffoldLabel = defaultFromScratch ? 'Нужен каркас (страховка)' : 'Каркас (поля ввода)';
  const scratchLabel = defaultFromScratch
    ? task.id === 'task-3'
      ? 'Подсветка зоны (пишу сам)'
      : 'Пишу с нуля'
    : 'Правлю код сам';

  return (
    <div className="space-y-3">
      {/* Mode bar: Scaffold vs Write From Scratch */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F4F8FB] border border-[#DCE6EE]">
          {defaultFromScratch ? (
            <>
              <button
                type="button"
                onClick={() => setFromScratch(true)}
                className={`h-8 px-3 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  fromScratch
                    ? 'bg-white text-[#026468] shadow-sm'
                    : 'text-[#566875] hover:text-[#1D2A35]'
                }`}
              >
                <Code2 size={14} />
                <span>{scratchLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFromScratch(false);
                  setShowFullFile(false);
                }}
                className={`h-8 px-3 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  !fromScratch
                    ? 'bg-white text-[#1D2A35] shadow-sm'
                    : 'text-[#566875] hover:text-[#1D2A35]'
                }`}
              >
                <Sparkles size={14} />
                <span>{scaffoldLabel}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setFromScratch(false);
                  setShowFullFile(false);
                }}
                className={`h-8 px-3 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  !fromScratch
                    ? 'bg-white text-[#026468] shadow-sm'
                    : 'text-[#566875] hover:text-[#1D2A35]'
                }`}
              >
                <Sparkles size={14} />
                <span>{scaffoldLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => setFromScratch(true)}
                className={`h-8 px-3 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  fromScratch
                    ? 'bg-white text-[#1D2A35] shadow-sm'
                    : 'text-[#566875] hover:text-[#1D2A35]'
                }`}
              >
                <Code2 size={14} />
                <span>{scratchLabel}</span>
              </button>
            </>
          )}
        </div>

        {fromScratch && (
          <button
            type="button"
            onClick={() => setShowFullFile((v) => !v)}
            className="text-[12.5px] font-semibold text-[#566875] hover:text-[#026468] cursor-pointer whitespace-nowrap"
          >
            {showFullFile ? 'Свернуть движок' : 'Открыть весь файл'}
          </button>
        )}
      </div>

      {fromScratch && showFullFile ? (
        <div className="min-h-[380px]">
          <CodeEditor
            value={code}
            onChange={onChange}
            errorLine={errorLine}
            ghostHint={!verifiedForTest ? (task.ghostHint ?? null) : null}
            ghostIdleMs={10000}
            writeSlot={
              !verifiedForTest && task.writeSlotPrompt
                ? {
                    marker: '# ТВОЙ ШАГ',
                    prompt: task.writeSlotPrompt,
                    linePrompts: task.writeSlotLinePrompts,
                    fallbackAfter: task.writeSlotFallbackAfter,
                    defaultIndent:
                      task.id === 'task-pro-effects' || task.id === 'task-pro-bonus'
                        ? '        '
                        : '    ',
                  }
                : null
            }
            minHeight="380px"
          />
        </div>
      ) : (
        <div className="space-y-2.5">
          {/* Top collapsed engine lines */}
          <DimmedEngineSection
            title="Движок игры — уже готов, не трогаем"
            lines={zones.topLines}
            startLine={zones.topStartLine}
            expanded={showTopEngine}
            onToggle={() => setShowTopEngine((v) => !v)}
            noteLine={errorInTop ? errorLine : null}
          />

          {/* Bright Focus Area */}
          {!fromScratch ? (
            renderScaffoldTarget()
          ) : task.id === 'task-2' && (() => {
              const t2 = splitTask2ScratchZones(code);
              if (!t2.ok) return false;
              const spliceTask2 = (nextSlot1: string, nextSlot2: string) => {
                const parts: string[] = [];
                if (t2.topLines.length > 0) parts.push(t2.topLines.join('\n'));
                if (t2.sample1Lines.length > 0) parts.push(t2.sample1Lines.join('\n'));
                parts.push(nextSlot1);
                if (t2.middleLines.length > 0) parts.push(t2.middleLines.join('\n'));
                parts.push(nextSlot2);
                if (t2.bottomLines.length > 0) parts.push(t2.bottomLines.join('\n'));
                onChange(parts.join('\n'));
              };
              const slot1Code = t2.slot1Lines.join('\n');
              const slot2Code = t2.slot2Lines.join('\n');
              const slot1ErrorLine =
                errorLine && errorLine >= t2.slot1StartLine && errorLine < t2.middleStartLine
                  ? errorLine - t2.slot1StartLine + 1
                  : null;
              const slot2ErrorLine =
                errorLine && errorLine >= t2.slot2StartLine && errorLine < t2.bottomStartLine
                  ? errorLine - t2.slot2StartLine + 1
                  : null;
              const currentX = scaffoldFields.b1X ?? '';
              const currentOp = scaffoldFields.b2Op ?? '-=';

              return (
                <div className="space-y-2.5">
                  {/* Sample 1: player sprite */}
                  <div className="rounded-xl bg-[#FAFCFE] border border-[#CFE0E8] p-3 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-bold text-[#566875]">
                      <span className="inline-flex items-center gap-1.5">
                        <Lock size={12} className="text-[#788B99]" />
                        <span>Образец 1 — герой (строка движка)</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#E0F5F6] text-[#026468] text-[11px] font-bold">
                        сделай так же для подарка
                      </span>
                    </div>
                    <div className="font-mono text-[14px] leading-relaxed text-[#1D2A35] overflow-x-auto">
                      {t2.sample1Lines.map((line, i) => {
                        const ln = t2.sample1StartLine + i;
                        if (line.trim().startsWith('#')) return null;
                        return (
                          <div key={ln} className="flex items-baseline gap-3 whitespace-pre">
                            <span className="w-5 text-right text-[12px] text-[#8BA1B0] select-none tabular-nums">
                              {ln}
                            </span>
                            <code>{line}</code>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Slot 1 compact editor + synced X position slider */}
                  <div className="rounded-xl overflow-hidden border-2 border-[#04898E]/55 bg-[#E9F7F8]/40">
                    <div className="px-3.5 py-2 bg-[#E9F7F8] border-b border-[#BFE6E8] flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[12.5px] font-bold text-[#026468] inline-flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-[#04898E] text-white text-[11.5px] font-bold flex items-center justify-center tabular-nums">
                          1
                        </span>
                        <span>
                          Строки {t2.slot1StartLine}–{t2.slot1StartLine + Math.max(0, t2.slot1Lines.length - 1)} · подарок
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setFromScratch(false);
                          setShowFullFile(false);
                        }}
                        className="h-7 px-2.5 rounded-lg bg-white hover:bg-[#F0FAFB] border border-[#B2DCE0] text-[#026468] text-[11.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Sparkles size={12} />
                        <span>← Вернуться к полям ввода</span>
                      </button>
                    </div>
                    <CodeEditor
                      value={slot1Code}
                      onChange={(v) => spliceTask2(v, slot2Code)}
                      lineNumberOffset={t2.slot1StartLine - 1}
                      borderless
                      errorLine={slot1ErrorLine}
                      minHeight="84px"
                    />
                    <div className="p-2.5 bg-[#E9F7F8]/70 border-t border-[#CBE4E7]">
                      <GiftXPositionPicker
                        currentX={currentX}
                        onSelectX={(v) => updateTask2(v, currentOp)}
                        positionsSeen={giftPositionsSeen}
                      />
                    </div>
                  </div>

                  {/* Collapsed middle engine lines (hero movement from Step 1) */}
                  <DimmedEngineSection
                    title="Управление героем из шага 1 — уже готово, не трогаем"
                    lines={t2.middleLines}
                    startLine={t2.middleStartLine}
                    expanded={showMiddleEngine}
                    onToggle={() => setShowMiddleEngine((v) => !v)}
                    noteLine={
                      errorLine && errorLine >= t2.middleStartLine && errorLine < t2.slot2StartLine
                        ? errorLine
                        : null
                    }
                  />

                  {/* Sample 2 from Step 1 (1-click collapsible, visible by default) */}
                  <div className="rounded-xl bg-[#FAFCFE] border border-[#CFE0E8] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowTask2Sample2((v) => !v)}
                      className="w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-[#F0F6FA] cursor-pointer"
                    >
                      <span className="text-[12px] font-bold text-[#566875] inline-flex items-center gap-2">
                        <span>Образец 2 — твоя строка из шага 1</span>
                        <span className="px-2 py-0.5 rounded-md bg-[#DDF4ED] text-[#146548] text-[11px] font-bold">
                          по вертикали
                        </span>
                      </span>
                      <span className="text-[11.5px] font-semibold text-[#566875] inline-flex items-center gap-1">
                        <span>{showTask2Sample2 ? 'Свернуть' : 'Показать'}</span>
                        {showTask2Sample2 ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      </span>
                    </button>
                    {showTask2Sample2 && (
                      <div className="px-3.5 py-2 border-t border-[#E2EAF1] font-mono text-[14px] text-[#1D2A35] overflow-x-auto whitespace-pre">
                        player.x <span className="font-bold text-[#026468]">+=</span> speed * <DtInlineHint compact />
                      </div>
                    )}
                  </div>

                  {/* Slot 2 compact editor */}
                  <div className="rounded-xl overflow-hidden border-2 border-[#04898E]/55">
                    <div className="px-3.5 py-2 bg-[#E9F7F8] border-b border-[#BFE6E8] flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[12.5px] font-bold text-[#026468] inline-flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-[#04898E] text-white text-[11.5px] font-bold flex items-center justify-center tabular-nums">
                          2
                        </span>
                        <span>
                          Строки {t2.slot2StartLine}–{t2.slot2StartLine + Math.max(0, t2.slot2Lines.length - 1)} · падение вниз
                        </span>
                      </span>
                      <span className="text-[11.5px] font-medium text-[#3F5361]">
                        поменяй -= на +=
                      </span>
                    </div>
                    <CodeEditor
                      value={slot2Code}
                      onChange={(v) => spliceTask2(slot1Code, v)}
                      lineNumberOffset={t2.slot2StartLine - 1}
                      borderless
                      errorLine={slot2ErrorLine}
                      minHeight="76px"
                    />
                  </div>

                  {/* Collapsed bottom return-to-top lines */}
                  <DimmedEngineSection
                    title="Возврат наверх — уже готово, не трогаем"
                    lines={t2.bottomLines}
                    startLine={t2.bottomStartLine}
                    expanded={showBottomEngine}
                    onToggle={() => setShowBottomEngine((v) => !v)}
                    noteLine={errorLine && errorLine >= t2.bottomStartLine ? errorLine : null}
                  />

                  <div className="flex items-center gap-2 text-[13px] text-[#3F5361] px-1">
                    <DtInlineHint compact />
                    <span>
                      — крошечный кусочек секунды, чтобы падение было плавным на любом компьютере.
                    </span>
                  </div>
                </div>
              );
            })() || (
            <div className="space-y-2.5">
              {zones.sampleLines.length > 0 && (
                <div className="rounded-xl bg-[#FAFCFE] border border-[#CFE0E8] p-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] font-bold text-[#566875]">
                    <span className="inline-flex items-center gap-1.5">
                      <Lock size={13} className="text-[#788B99]" />
                      <span>
                        {task.id === 'task-2'
                          ? 'Образец 1 — герой (строка движка)'
                          : task.id === 'task-3'
                          ? 'Образец: лёд (уже работает — не трогаем)'
                          : task.id === 'task-4'
                          ? 'Образец из шага 3 — подарок'
                          : 'Образец — движение влево (смотри, не меняй)'}
                      </span>
                    </span>
                    <span className="font-normal">
                      {task.id === 'task-2'
                        ? 'уже работает, сделай так же для подарка'
                        : task.id === 'task-3'
                        ? 'Сделай зеркально для подарка'
                        : task.id === 'task-4'
                        ? 'Сделай наоборот для льдины'
                        : 'Сделай зеркально для RIGHT'}
                    </span>
                  </div>
                  <div className="font-mono text-[14.5px] leading-relaxed text-[#1D2A35] space-y-0.5 overflow-x-auto">
                    {zones.sampleLines.map((line, i) => {
                      const ln = zones.sampleStartLine + i;
                      if (!line.trim()) return null;
                      const isComment = line.trim().startsWith('#');
                      return (
                        <div key={ln} className="flex items-baseline gap-3 whitespace-pre">
                          <span className="w-5 text-right text-[12px] text-[#8BA1B0] select-none tabular-nums">
                            {ln}
                          </span>
                          <code className={isComment ? 'text-[#7D909D] italic text-[13px]' : 'text-[#1D2A35]'}>
                            {line}
                          </code>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {task.id === 'task-pro-random' && (
                <div className="rounded-xl bg-[#F4F8FB] border border-[#DCE6EE] px-3.5 py-2.5 text-[13px] text-[#223B45] space-y-0.5">
                  <div className="flex items-center gap-2 font-semibold text-[#026468]">
                    <Dices size={14} className="shrink-0" />
                    <span>
                      <code className="font-mono">randint(1, 6)</code> → выпадает 1…6, включая оба края
                    </span>
                  </div>
                  <div className="text-[#455F6B] pl-5">
                    Твой: от <strong className="font-mono text-[#026468]">20</strong> до правого края (<strong className="font-mono text-[#026468]">game.width - 60</strong>)
                  </div>
                </div>
              )}

              {task.id === 'task-3' && (
                <div className="space-y-2.5">
                  {/* Familiar engine if example */}
                  <div className="rounded-xl bg-[#FAFCFE] border border-[#CFE0E8] p-3.5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-bold text-[#566875]">
                      <span className="inline-flex items-center gap-1.5">
                        <Lock size={12} className="text-[#788B99]" />
                        <span>Образец из движка</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#E0F5F6] text-[#026468] text-[11px] font-bold">
                        if условие: → действие с отступом
                      </span>
                    </div>
                    <div className="font-mono text-[14px] leading-relaxed text-[#1D2A35]">
                      <div className="flex items-baseline gap-3">
                        <span className="w-5 text-right text-[12px] text-[#8BA1B0] select-none tabular-nums">18</span>
                        <span>
                          <span className="text-[#03767A] font-semibold">if</span> player.x &lt; 0:
                        </span>
                      </div>
                      <div className="flex items-baseline gap-3">
                        <span className="w-5 text-right text-[12px] text-[#8BA1B0] select-none tabular-nums">19</span>
                        <span className="pl-4">player.x = 0</span>
                      </div>
                    </div>
                    <div className="text-[12.5px] text-[#4C5F6E]">
                      Ты это уже видел: <code className="font-mono font-semibold text-[#026468]">if условие:</code> → действие с отступом 4 пробела.
                    </div>
                  </div>

                  {/* 3 Command Sticker Cards */}
                  <div className="grid sm:grid-cols-3 gap-2">
                    <div className="rounded-xl bg-white border border-[#BFE6E8] px-3 py-2 space-y-0.5">
                      <div className="font-mono text-[12.5px] font-bold text-[#026468] break-words">
                        🎯 game.overlaps(player, gift)
                      </div>
                      <div className="text-[12px] text-[#4C5F6E]">
                        коснулись ли герой и подарок (для льдины — <code className="font-mono">hazard</code>)
                      </div>
                    </div>
                    <div className="rounded-xl bg-white border border-[#CBE4DC] px-3 py-2 space-y-0.5">
                      <div className="font-mono text-[12.5px] font-bold text-[#146548]">
                        ➕ score += 1
                      </div>
                      <div className="text-[12px] text-[#4C5F6E]">
                        прибавить 1 очко
                      </div>
                    </div>
                    <div className="rounded-xl bg-white border border-[#EBCACA] px-3 py-2 space-y-0.5">
                      <div className="font-mono text-[12.5px] font-bold text-[#8A2626]">
                        ➖ lives -= 1
                      </div>
                      <div className="text-[12px] text-[#4C5F6E]">
                        отнять 1 жизнь
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div
                className={`rounded-xl overflow-hidden ${
                  task.id === 'task-3'
                    ? 'border-2 border-[#04898E]/65 shadow-[0_0_0_3px_rgba(6,184,190,0.12)]'
                    : 'border-2 border-[#04898E]/40'
                }`}
              >
                <div className="px-3.5 py-2 bg-[#E9F7F8] border-b border-[#BFE6E8] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12.5px] font-bold text-[#026468]">
                    ТВОЙ ШАГ — строки {zones.focusStartLine}–
                    {zones.focusStartLine + zones.focusLines.length - 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setFromScratch(false);
                      setShowFullFile(false);
                    }}
                    className="h-7 px-2.5 rounded-lg bg-white hover:bg-[#F0FAFB] border border-[#B2DCE0] text-[#026468] text-[11.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Sparkles size={12} />
                    <span>← Вернуться к полям ввода</span>
                  </button>
                </div>
                <CodeEditor
                  value={focusSliceCode}
                  onChange={handleFocusSliceChange}
                  lineNumberOffset={zones.focusStartLine - 1}
                  borderless
                  errorLine={focusErrorLine}
                  ghostHint={!verifiedForTest && task.id !== 'task-3' ? (task.ghostHint ?? null) : null}
                  ghostIdleMs={10000}
                  slotMarkers={
                    task.id === 'task-3'
                      ? [
                          {
                            marker: '# СЛОТ 1',
                            label: 'Слот 1',
                            tone: 'teal',
                            done: /if\s+game\.overlaps\(\s*player\s*,\s*gift\s*\)\s*:/.test(code),
                          },
                          {
                            marker: '# СЛОТ 2',
                            label: 'Слот 2',
                            tone: 'mint',
                            done: /score\s*\+=\s*1\b/.test(
                              code.match(
                                /if\s+game\.overlaps\(\s*player\s*,\s*gift\s*\)\s*:([\s\S]*?)(?=elif\s+game\.overlaps|if\s+gift\.y|if\s+hazard\.y|$)/
                              )?.[1] ?? ''
                            ),
                          },
                          {
                            marker: '# СЛОТ 3',
                            label: 'Слот 3',
                            tone: 'teal',
                            done: /elif\s+game\.overlaps\(\s*player\s*,\s*hazard\s*\)\s*:/.test(code),
                          },
                          {
                            marker: '# СЛОТ 4',
                            label: 'Слот 4',
                            tone: 'coral',
                            done: /lives\s*-=\s*1\b/.test(
                              code.match(
                                /elif\s+game\.overlaps\(\s*player\s*,\s*hazard\s*\)\s*:([\s\S]*?)(?=if\s+gift\.y|if\s+hazard\.y|$)/
                              )?.[1] ?? ''
                            ),
                          },
                        ]
                      : null
                  }
                  writeSlot={
                    !verifiedForTest && task.id !== 'task-3' && task.writeSlotPrompt
                      ? {
                          marker: '# ТВОЙ ШАГ',
                          prompt: task.writeSlotPrompt,
                          linePrompts: task.writeSlotLinePrompts,
                          fallbackAfter: task.writeSlotFallbackAfter,
                          defaultIndent:
                            task.id === 'task-pro-effects' || task.id === 'task-pro-bonus'
                              ? '        '
                              : '    ',
                        }
                      : null
                  }
                  minHeight={task.id === 'task-3' ? '265px' : '170px'}
                />
              </div>

              {(task.id === 'task-1' || task.id === 'task-2') && (
                <div className="flex items-center gap-2 text-[13px] text-[#3F5361] px-1">
                  <DtInlineHint compact />
                  <span>
                    — крошечный кусочек секунды, чтобы движение было плавным на любом компьютере. После «:» Enter сам поставит 4 пробела.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Bottom collapsed engine lines */}
          <DimmedEngineSection
            title="Движок игры — края экрана и остальное (не трогаем)"
            lines={zones.bottomLines}
            startLine={zones.bottomStartLine}
            expanded={showBottomEngine}
            onToggle={() => setShowBottomEngine((v) => !v)}
            noteLine={errorInBottom ? errorLine : null}
          />
        </div>
      )}
    </div>
  );
};
