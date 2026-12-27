import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookmarkCheck,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  Gift,
  Heart,
  HelpCircle,
  Layers,
  Lightbulb,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Wand2,
  X,
} from 'lucide-react';
import { DIAGNOSTIC_TASKS } from '../data/curriculum';
import {
  DEFAULT_IMAGES,
  DiagnosticAnswer,
  DiagnosticTaskDef,
  FriendlyPythonError,
  ProgressRecord,
  TrackChoice,
} from '../types';
import { sharedPythonRuntime } from '../services/pythonRuntime';
import { soundEffects } from '../services/soundEffects';
import { CodeEditor } from './CodeEditor';
import { AnimatedGreenCheck, SuccessCheckBurst } from './SuccessCheckBurst';

interface DiagnosticScreenProps {
  progress: ProgressRecord;
  track?: TrackChoice;
  onSelectTrack?: (track: TrackChoice) => void;
  onAnswer: (answer: DiagnosticAnswer) => void;
  onHintOpen?: (taskId: string) => void;
  onComplete: () => void;
  onBack: () => void;
}

type StepPhase = 'study' | 'quiz';
type RoleViewMode = 'coding' | 'design';

const KEY_TOKEN_REGEX =
  /(print\(\)|\+=|-=|<=|(?<![<>+-])=(?![=])|Переменная|4 пробела|Tab|score|lives|distance|\bif\b|«:»|(?<=\s):(?=\s|$)|PNG)/g;

function renderHighlightedText(text: string, seen?: Set<string>): React.ReactNode {
  const parts = text.split(KEY_TOKEN_REGEX);
  const isKeyWord = (p: string) =>
    p === 'Переменная' ||
    p === '=' ||
    p === '<=' ||
    p === '+=' ||
    p === '-=' ||
    p === 'if' ||
    p === ':' ||
    p === '«:»' ||
    p === 'PNG';
  const isCodeTerm = (p: string) =>
    p === 'print()' ||
    p === 'score' ||
    p === 'lives' ||
    p === 'distance' ||
    p === '4 пробела' ||
    p === 'Tab';

  return parts.map((part, idx) => {
    if (!part) return null;

    if (isKeyWord(part)) {
      const normalized = part === '«:»' ? ':' : part;
      const isFirst = Boolean(seen && !seen.has(normalized));
      if (isFirst && seen) seen.add(normalized);

      const isMono = part !== 'Переменная' && part !== 'PNG';
      if (isFirst) {
        return (
          <span
            key={idx}
            className={`inline-block px-1.5 py-0.5 mx-0.5 rounded-md bg-[#E1F3F4] text-[#025D61] font-bold text-[1.06em] leading-snug align-baseline ${
              isMono ? 'font-mono' : ''
            }`}
          >
            {part}
          </span>
        );
      }

      return (
        <span
          key={idx}
          className={`font-bold text-[1.08em] text-[#142F38] ${isMono ? 'font-mono' : ''}`}
        >
          {part}
        </span>
      );
    }

    if (isCodeTerm(part)) {
      const isFirst = Boolean(seen && !seen.has(part));
      if (isFirst && seen) seen.add(part);

      if (isFirst) {
        return (
          <span
            key={idx}
            className="inline-block px-1.5 py-0.5 mx-0.5 rounded-md bg-[#E1F3F4] text-[#025D61] font-mono font-bold text-[1.02em] leading-snug align-baseline"
          >
            {part}
          </span>
        );
      }

      return (
        <span key={idx} className="font-mono font-bold text-[1.04em] text-[#1D2A35]">
          {part}
        </span>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderHighlightedTitle(title: string): React.ReactNode {
  const parts = title.split(/(Переменная|\+=|-=|\bif\b|PNG)/g);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part === '+=' || part === '-=' || part === 'if') {
      return (
        <span
          key={idx}
          className="font-mono font-extrabold text-[1.06em] text-[#026468] mx-0.5"
        >
          {part}
        </span>
      );
    }
    if (part === 'Переменная' || part === 'PNG') {
      return (
        <span key={idx} className="text-[#026468]">
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const GarlandBulbIcon: React.FC<{ lit: boolean; current: boolean }> = ({ lit, current }) => (
  <svg viewBox="0 0 32 40" className="w-7 h-9" aria-hidden="true">
    <rect x="11" y="2" width="10" height="6" rx="2" fill={lit ? '#26313B' : '#6A7E8D'} />
    <path
      d="M16 8 C8 8 6 15 6 20 C6 26 10 30 11 33 C12 36 20 36 21 33 C22 30 26 26 26 20 C26 15 24 8 16 8 Z"
      fill={lit ? '#FDE047' : current ? '#E0F5F6' : '#F4F8FB'}
      stroke={lit ? '#D97706' : current ? '#04898E' : '#B7C8D4'}
      strokeWidth="2"
    />
    <path
      d="M13 24 L15 17 L17 22 L19 17"
      fill="none"
      stroke={lit ? '#B45309' : current ? '#04898E' : '#9EB1BF'}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* Hand placing a number cube into a labeled 'score' box (large sticker visual for '=') */
const VariableHandBoxSticker: React.FC<{ value: number | string }> = ({ value }) => (
  <div className="shrink-0 flex flex-col items-center select-none" aria-hidden="true">
    <div className="flex items-end -mb-1.5 z-20">
      <svg viewBox="0 0 64 34" className="w-14 h-8 text-[#F5C6A5]">
        <path
          d="M22 4 C25 2 30 3 32 7 L38 14 C40 16 39 20 36 21 L28 22 L18 19 C15 18 13 14 14 10 Z"
          fill="#F5C6A5"
          stroke="#B57B56"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M32 7 L43 12 C46 13 46 17 43 18 L36 19"
          fill="#F5C6A5"
          stroke="#B57B56"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
      <div className="-ml-6 mb-0.5 px-2.5 h-8 min-w-[2.4rem] rounded-lg bg-[#04898E] border-2 border-[#025D61] text-white font-mono text-[16px] font-extrabold flex items-center justify-center shadow-sm tabular-nums">
        {value}
      </div>
    </div>
    <div className="text-[12px] font-bold text-[#026468] leading-none mb-0.5">↓</div>
    <div className="w-24 h-12 rounded-b-xl rounded-t-sm bg-[#F5D9A6] border-2 border-[#B98A46] flex items-center justify-center shadow-inner">
      <span className="px-2.5 py-0.5 rounded bg-white border border-[#B98A46]/70 font-mono text-[14px] font-extrabold text-[#1D2A35]">
        score
      </span>
    </div>
  </div>
);

const RuleVisualSticker: React.FC<{ task: DiagnosticTaskDef }> = ({ task }) => {
  switch (task.demoKind) {
    case 'variable':
      return <VariableHandBoxSticker value={10} />;
    case 'plusminus':
      return (
        <div
          className="shrink-0 flex flex-col items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white border-2 border-[#9CD8DB] shadow-xs select-none"
          aria-hidden="true"
        >
          <span className="font-mono text-[15px] font-extrabold text-[#027377] tabular-nums">
            0 → +1 → 1
          </span>
          <span className="font-mono text-[15px] font-extrabold text-[#B83A3A] tabular-nums">
            3 → -1 → 2 ♥
          </span>
        </div>
      );
    case 'if_colon':
      return (
        <div
          className="shrink-0 flex flex-col items-center justify-center px-3.5 py-2.5 rounded-2xl bg-white border-2 border-[#9CD8DB] shadow-xs select-none"
          aria-hidden="true"
        >
          <div className="font-mono text-[16px] font-extrabold text-[#026468]">
            &lt;= <span className="text-[#4C5F6E] font-sans text-[13px] font-semibold">порог</span>
          </div>
          <div className="font-mono text-[18px] font-extrabold text-[#026468]">
            : <span className="text-[#4C5F6E] font-sans text-[13px] font-semibold">открой блок</span>
          </div>
        </div>
      );
    case 'indent_code':
      return (
        <div
          className="shrink-0 flex flex-col items-start px-3.5 py-2.5 rounded-2xl bg-white border-2 border-[#9CD8DB] shadow-xs select-none font-mono text-[14px]"
          aria-hidden="true"
        >
          <div className="font-bold text-[#026468]">if score &gt; 0:</div>
          <div className="flex items-center gap-1.5 mt-1">
            <span className="px-1.5 py-0.5 rounded bg-[#DDF4ED] text-[#146548] font-sans text-[11.5px] font-bold">
              4 пробела →
            </span>
            <span className="font-bold text-[#1D2A35]">внутри if</span>
          </div>
        </div>
      );
    case 'design_png':
      return (
        <div
          className="shrink-0 flex items-center gap-2 px-3 py-2.5 rounded-2xl bg-white border-2 border-[#9CD8DB] shadow-xs select-none"
          aria-hidden="true"
        >
          <div className="w-10 h-10 rounded-lg bg-[#E5F6F7] border border-[#04898E] flex items-center justify-center text-[11px] font-extrabold text-[#026468]">
            PNG
          </div>
          <span className="text-[#4C5F6E] font-bold">+</span>
          <div className="w-10 h-10 rounded-full bg-[#FEF6D4] border border-[#D97706] flex items-center justify-center text-[11px] font-extrabold text-[#8A5A00]">
            Дар
          </div>
          <span className="text-[#4C5F6E] font-bold">≠</span>
          <div className="w-10 h-10 rounded-sm rotate-45 scale-75 bg-[#FCEAEA] border border-[#B83A3A] flex items-center justify-center">
            <span className="-rotate-45 text-[10px] font-extrabold text-[#9E2828]">Лёд</span>
          </div>
        </div>
      );
    case 'design_layers':
      return (
        <div
          className="shrink-0 flex flex-col gap-1 px-3 py-2 rounded-2xl bg-white border-2 border-[#9CD8DB] shadow-xs select-none text-[12px] font-bold"
          aria-hidden="true"
        >
          <div className="px-2.5 py-0.5 rounded bg-[#04898E] text-white">3. HUD сверху</div>
          <div className="px-2.5 py-0.5 rounded bg-[#FEF6D4] text-[#7A4F00]">2. Спрайты</div>
          <div className="px-2.5 py-0.5 rounded bg-[#E6EEF3] text-[#3F5361]">1. Фон сзади</div>
        </div>
      );
    default:
      return null;
  }
};

const LOCKED_CODE_LINES = ['score = 1', 'if score > 0:'] as const;
const LOCKED_CODE_PREFIX = `${LOCKED_CODE_LINES.join('\n')}\n`;

const CONFETTI_PIECES = [
  { left: '10%', color: '#06B8BE', delay: '0ms' },
  { left: '22%', color: '#F4C914', delay: '100ms' },
  { left: '34%', color: '#2DAD83', delay: '50ms' },
  { left: '46%', color: '#E66C6C', delay: '150ms' },
  { left: '58%', color: '#06B8BE', delay: '80ms' },
  { left: '70%', color: '#F4C914', delay: '130ms' },
  { left: '82%', color: '#2DAD83', delay: '40ms' },
  { left: '92%', color: '#E66C6C', delay: '170ms' },
];

export const DiagnosticScreen: React.FC<DiagnosticScreenProps> = ({
  progress,
  track,
  onSelectTrack,
  onAnswer,
  onHintOpen,
  onComplete,
  onBack,
}) => {
  const [roleMode, setRoleMode] = useState<RoleViewMode>(() =>
    track === 'design' ? 'design' : 'coding'
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [phase, setPhase] = useState<StepPhase>('study');

  const [visited, setVisited] = useState<string[]>([DIAGNOSTIC_TASKS[0]?.id].filter(Boolean));
  const [demoTried, setDemoTried] = useState<string[]>([]);
  const [selectedOptions, setSelectedOptions] = useState<string[]>([]);
  const [checkedWrongIds, setCheckedWrongIds] = useState<string[]>([]);
  const [code, setCode] = useState('');
  const [hintOpen, setHintOpen] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string; output?: string } | null>(
    null
  );
  const [codeError, setCodeError] = useState<FriendlyPythonError | null>(null);
  const [codeErrorsCount, setCodeErrorsCount] = useState(0);
  const [showSummary, setShowSummary] = useState(false);
  const summarySoundPlayedRef = useRef(false);
  const attemptStartedAtRef = useRef<number>(Date.now());
  const hintLoggedForStepRef = useRef<Set<string>>(new Set());

  // Bulbs passed + 1st-try stars (⭐)
  const [chargedIds, setChargedIds] = useState<string[]>(() =>
    Object.entries(progress.diagnosticAnswers)
      .filter(([, ans]) => ans.correct)
      .map(([id]) => id)
  );
  const [firstTryStarIds, setFirstTryStarIds] = useState<string[]>(() =>
    Object.entries(progress.diagnosticAnswers)
      .filter(([, ans]) => ans.correct && ans.attempts === 1)
      .map(([id]) => id)
  );

  // Interactive mini-sandbox states
  const [printText, setPrintText] = useState('Ловец подарков');
  const [spokenPhrase, setSpokenPhrase] = useState('Ловец подарков');
  const [printRunCount, setPrintRunCount] = useState(1);

  const [boxScore, setBoxScore] = useState(10);
  const [customBoxInput, setCustomBoxInput] = useState('25');
  const [cubeDropTick, setCubeDropTick] = useState(0);

  const [demoScore, setDemoScore] = useState(0);
  const [demoLives, setDemoLives] = useState(3);
  const [opLog, setOpLog] = useState<string[]>(['score = 0', 'lives = 3']);
  const [lastOpKind, setLastOpKind] = useState<'init' | 'add' | 'sub'>('init');

  // Topic 4 slider controls variable `distance` (0..60); touching when distance <= 10
  const [distance, setDistance] = useState(40);
  const [indentOn, setIndentOn] = useState(true);
  const [indentTestScore, setIndentTestScore] = useState(1);

  // Design interactive sandbox states
  const [pngTransparent, setPngTransparent] = useState(true);
  const [itemsDistinct, setItemsDistinct] = useState(true);
  const [layerOrderPreset, setLayerOrderPreset] = useState<'good' | 'bg_top' | 'hud_bottom'>('good');

  const visibleTasks = useMemo(
    () =>
      roleMode === 'design'
        ? DIAGNOSTIC_TASKS
        : DIAGNOSTIC_TASKS.filter((t) => t.roleScope !== 'design'),
    [roleMode]
  );

  const safeStepIndex = Math.min(stepIndex, Math.max(0, visibleTasks.length - 1));
  const task = visibleTasks[safeStepIndex];
  const isClose = distance <= 10;
  const hasTriedCurrentDemo = Boolean(task && demoTried.includes(task.id));
  const unlockedBySafety = Boolean(attempts >= 2 && feedback !== null && !feedback.ok);
  const canAdvance = Boolean(feedback?.ok || unlockedBySafety);
  const showFullBreakdown = Boolean(feedback?.ok || unlockedBySafety);

  const activeLesson =
    roleMode === 'design' && task?.designerLesson ? task.designerLesson : task?.lesson;
  const activeTranslation =
    roleMode === 'design' && task?.designerTranslation
      ? task.designerTranslation
      : task?.keyCodeTranslation;

  // Sync external track if updated
  useEffect(() => {
    if (track === 'design') setRoleMode('design');
    else if (track === 'coding') setRoleMode('coding');
  }, [track]);

  // Scroll back to top cleanly on step/phase/summary change
  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
  }, [safeStepIndex, phase, showSummary]);

  // Play celebratory levelUp sound once when entering Summary screen
  useEffect(() => {
    if (showSummary) {
      if (!summarySoundPlayedRef.current) {
        summarySoundPlayedRef.current = true;
        soundEffects.play('levelUp');
      }
    } else {
      summarySoundPlayedRef.current = false;
    }
  }, [showSummary]);

  const handleRoleSwitch = (nextRole: RoleViewMode) => {
    setRoleMode(nextRole);
    if (track && onSelectTrack) {
      onSelectTrack(nextRole);
    }
    if (nextRole === 'coding' && stepIndex >= 5) {
      moveTo(0, DIAGNOSTIC_TASKS.filter((t) => t.roleScope !== 'design'));
    }
  };

  const markDemoTried = () => {
    if (!task) return;
    setDemoTried((prev) => (prev.includes(task.id) ? prev : [...prev, task.id]));
  };

  const markBulbCharged = (taskId: string, isFirstTry: boolean) => {
    setChargedIds((prev) => (prev.includes(taskId) ? prev : [...prev, taskId]));
    if (isFirstTry) {
      setFirstTryStarIds((prev) => (prev.includes(taskId) ? prev : [...prev, taskId]));
    }
  };

  const consumeAttemptDurationSec = () => {
    const now = Date.now();
    const sec = Math.max(1, Math.min(600, Math.round((now - attemptStartedAtRef.current) / 1000)));
    attemptStartedAtRef.current = now;
    return sec;
  };

  const moveTo = (idx: number, taskList = visibleTasks) => {
    const target = taskList[idx];
    if (!target) return;
    soundEffects.stopFeedback();
    setStepIndex(idx);
    setPhase('study');
    setVisited((prev) => (prev.includes(target.id) ? prev : [...prev, target.id]));
    setSelectedOptions([]);
    setCheckedWrongIds([]);
    setHintOpen(false);
    setAttempts(0);
    setCodeErrorsCount(0);
    setFeedback(null);
    setCodeError(null);
    attemptStartedAtRef.current = Date.now();
  };

  const handleSingleSelect = (optId: string) => {
    setCheckedWrongIds([]);
    setFeedback(null);
    setSelectedOptions([optId]);
  };

  const handleSingleCheck = () => {
    const optId = selectedOptions[0];
    if (!optId) {
      setFeedback({
        ok: false,
        text: 'Сначала выбери один из вариантов ответа, а потом нажми «Проверить ответ».',
      });
      return;
    }
    const opt = task.options?.find((o) => o.id === optId);
    if (!opt) return;
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    onAnswer({
      taskId: task.id,
      selectedOption: optId,
      correct: opt.isCorrect,
      attempts: nextAttempts,
      errorType: opt.isCorrect ? undefined : 'WrongOption',
      errorMessage: opt.isCorrect ? undefined : opt.reason || opt.label,
      durationSec: consumeAttemptDurationSec(),
      hintUsed: hintOpen,
      answeredAt: new Date().toISOString(),
      topic: task.topic,
    });

    if (opt.isCorrect) {
      soundEffects.playFeedback('success');
      setCheckedWrongIds([]);
      markBulbCharged(task.id, nextAttempts === 1);
      setFeedback({ ok: true, text: task.explanation, output: task.successOutput });
    } else {
      soundEffects.playFeedback('error');
      setCheckedWrongIds([optId]);
      if (nextAttempts >= 2) {
        markBulbCharged(task.id, false);
        setFeedback({
          ok: false,
          text: `${
            opt.reason || 'Этот вариант не подходит.'
          } Смотри разбор ниже — лампочка зажглась, можно идти дальше!`,
        });
      } else {
        setFeedback({
          ok: false,
          text: opt.reason || 'Почти! Загляни в правило или попробуй ещё разок.',
        });
      }
    }
  };

  const handleToggleMulti = (optId: string) => {
    setCheckedWrongIds([]);
    setFeedback(null);
    setSelectedOptions((prev) =>
      prev.includes(optId) ? prev.filter((id) => id !== optId) : [...prev, optId]
    );
  };

  const handleMultiCheck = () => {
    if (!task.options) return;
    if (selectedOptions.length === 0) {
      setFeedback({
        ok: false,
        text: task.findIncorrect
          ? 'Сначала отметь хотя бы один неверный вариант.'
          : 'Сначала отметь хотя бы один подходящий вариант.',
      });
      return;
    }

    const correctIds = task.options.filter((o) => o.isCorrect).map((o) => o.id);
    const foundCount = correctIds.filter((id) => selectedOptions.includes(id)).length;
    const wrongPicked = task.options.filter(
      (o) => selectedOptions.includes(o.id) && !o.isCorrect
    );
    const missedCount = correctIds.length - foundCount;
    const isExact = wrongPicked.length === 0 && missedCount === 0;

    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    const multiErrMsg = isExact
      ? undefined
      : wrongPicked.length > 0
      ? wrongPicked[0].reason || `Неверный выбор: ${wrongPicked.map((w) => w.label).join(', ')}`
      : `Не отмечено вариантов: ${missedCount}`;

    onAnswer({
      taskId: task.id,
      selectedOption: selectedOptions.join(','),
      correct: isExact,
      attempts: nextAttempts,
      errorType: isExact ? undefined : wrongPicked.length > 0 ? 'WrongOption' : 'IncompleteMulti',
      errorMessage: multiErrMsg,
      durationSec: consumeAttemptDurationSec(),
      hintUsed: hintOpen,
      answeredAt: new Date().toISOString(),
      topic: task.topic,
    });

    if (isExact) {
      soundEffects.playFeedback('success');
      setCheckedWrongIds([]);
      markBulbCharged(task.id, nextAttempts === 1);
      setFeedback({ ok: true, text: task.explanation, output: task.successOutput });
    } else {
      soundEffects.playFeedback('error');
      setCheckedWrongIds(wrongPicked.map((w) => w.id));

      const partialLabel = task.findIncorrect
        ? `Ты нашёл ${foundCount} из ${correctIds.length} ошибок.`
        : `Ты нашёл ${foundCount} из ${correctIds.length} верных вариантов.`;

      const detailText =
        wrongPicked.length > 0
          ? `${wrongPicked[0].reason || 'Один из отмеченных вариантов сюда не подходит.'}${
              missedCount > 0 ? ' И проверь остальные пункты.' : ''
            }`
          : 'То, что отмечено — верно, но есть ещё подходящие варианты.';

      if (nextAttempts >= 2) {
        markBulbCharged(task.id, false);
        setFeedback({
          ok: false,
          text: `${partialLabel} ${detailText} Разбор открыт ниже — можно идти дальше!`,
        });
      } else {
        setFeedback({
          ok: false,
          text: `${partialLabel} ${detailText}`,
        });
      }
    }
  };

  // Pre-flight & runtime error map specifically tailored for beginners writing print inside if
  const handleCodeRun = async () => {
    const nextAttempts = attempts + 1;
    setCodeError(null);

    const normalizedCode = code.replace(/\t/g, '    ');
    const trimmed = normalizedCode.trim();
    const safetyNote =
      nextAttempts >= 2
        ? ' Можно нажать «Подставить шаблон» или сразу идти дальше.'
        : '';

    const failWithHelpfulError = (
      friendlyMsg: string,
      errorLineNo: number | undefined,
      errType: string,
      printedOut?: string
    ) => {
      soundEffects.playFeedback('error');
      setAttempts(nextAttempts);
      setCodeErrorsCount((c) => c + 1);
      if (nextAttempts >= 2) markBulbCharged(task.id, false);
      setCodeError({
        type: errType,
        title: errType,
        friendlyMessage: friendlyMsg,
        tip: '',
        line: errorLineNo,
        rawMessage: friendlyMsg,
      });
      setFeedback({
        ok: false,
        text: `${friendlyMsg}${safetyNote}`,
        output: printedOut,
      });
      onAnswer({
        taskId: task.id,
        codeInput: `${LOCKED_CODE_PREFIX}${normalizedCode}`,
        correct: false,
        attempts: nextAttempts,
        errorType: errType,
        errorMessage: friendlyMsg,
        durationSec: consumeAttemptDurationSec(),
        hintUsed: hintOpen,
        answeredAt: new Date().toISOString(),
        topic: task.topic,
      });
    };

    // 1. Empty block right after `if score > 0:`
    if (trimmed.length === 0) {
      failWithHelpfulError(
        'Python ждёт сдвинутую строку после if: — блок не может быть пустым. Нажми Tab и напиши print("Ура!").',
        1,
        'IndentationError'
      );
      return;
    }

    // 2. Smart / typographic guillemets «Ура!» or curly quotes “ ” ‘ ’
    if (/[«»“”„‘’]/.test(normalizedCode)) {
      failWithHelpfulError(
        'Кавычки должны быть прямыми: " или \' — вот такие (не ёлочки «»). Замени их на "Ура!" или \'Ура!\'.',
        1,
        'SyntaxError'
      );
      return;
    }

    // 3. Capitalized Print
    if (/^\s*Print\b/.test(normalizedCode)) {
      failWithHelpfulError(
        'Команда Print написана с большой буквы — в Python все команды пишутся со строчной: print("Ура!").',
        1,
        'NameError'
      );
      return;
    }

    // 4. Missing parentheses around print argument: e.g. print "Ура!"
    if (/^\s*print\s+["']/.test(normalizedCode)) {
      failWithHelpfulError(
        'После print обязательно нужны круглые скобки: print("Ура!").',
        1,
        'SyntaxError'
      );
      return;
    }

    const lines = normalizedCode.split('\n');
    const activeLine = lines.find((l) => l.trim().length > 0) ?? '';
    const leadingSpaces = activeLine.match(/^ */)?.[0].length ?? 0;

    // 5. Missing indent (0 spaces) or wrong partial indent (e.g. 1-3 spaces) BEFORE running
    if (leadingSpaces === 0) {
      failWithHelpfulError(
        'Нет отступа! Python ждёт сдвинутую строку после if: — нажми клавишу Tab (4 пробела) перед print.',
        1,
        'IndentationError'
      );
      return;
    }

    if (leadingSpaces !== 4) {
      failWithHelpfulError(
        `Сейчас в начале строки ${leadingSpaces} пробел(а), а нужно ровно 4 пробела (одно нажатие Tab).`,
        1,
        'IndentationError'
      );
      return;
    }

    // Run in real Pyodide runtime
    const fullCode = `${LOCKED_CODE_PREFIX}${normalizedCode}`;
    const res = await sharedPythonRuntime.runSnippet(fullCode);

    if (!res.ok && res.error) {
      const localLine =
        typeof res.error.line === 'number'
          ? Math.max(1, res.error.line - LOCKED_CODE_LINES.length)
          : 1;
      failWithHelpfulError(res.error.friendlyMessage, localLine, res.error.type);
      return;
    }

    const printed = res.stdout.join('\n').trim();
    const printLine = lines.find((l) => /^ {4}print\s*\(/.test(l));
    const passed = Boolean(printLine && printed.length > 0);

    if (passed) {
      setAttempts(nextAttempts);
      soundEffects.playFeedback('success');
      markBulbCharged(task.id, nextAttempts === 1);
      setFeedback({ ok: true, text: task.explanation, output: printed });
      onAnswer({
        taskId: task.id,
        codeInput: fullCode,
        correct: true,
        attempts: nextAttempts,
        durationSec: consumeAttemptDurationSec(),
        hintUsed: hintOpen,
        answeredAt: new Date().toISOString(),
        topic: task.topic,
      });
    } else if (!printLine) {
      failWithHelpfulError(
        'Используй команду print("Ура!") (или с одинарными кавычками print(\'Ура!\')) с отступом 4 пробела.',
        1,
        'SyntaxError',
        printed
      );
    } else {
      failWithHelpfulError(
        'Напиши внутри print("Ура!") текст, чтобы он появился на экране.',
        1,
        'SyntaxError'
      );
    }
  };

  const handleApplyTemplate = () => {
    setCode(task.templateLine || '    print("Ура!")');
    setCodeError(null);
    setFeedback(null);
    setHintOpen(true);
    if (!hintLoggedForStepRef.current.has(task.id)) {
      hintLoggedForStepRef.current.add(task.id);
      onHintOpen?.(task.id);
    }
  };

  const handleInsertFourSpaces = () => {
    const trimmed = code.replace(/^ +/, '');
    setCode(`    ${trimmed}`);
    setCodeError(null);
    setFeedback(null);
  };

  const handleNext = () => {
    if (!canAdvance) return;
    if (safeStepIndex < visibleTasks.length - 1) {
      moveTo(safeStepIndex + 1);
    } else {
      setShowSummary(true);
    }
  };

  // Summary screen: "Движок заряжен!" + badge "Калибровщик" + confetti + bulb map
  if (showSummary) {
    return (
      <div className="relative z-10 max-w-[820px] mx-auto px-6 py-10 md:py-12 animate-card-enter">
        <div className="relative overflow-hidden bg-white/95 backdrop-blur-xl rounded-[26px] border border-white p-8 md:p-11 text-center shadow-[0_16px_44px_rgba(32,62,84,0.10)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-32 overflow-hidden"
          >
            {CONFETTI_PIECES.map((piece, idx) => (
              <span
                key={idx}
                className="animate-confetti-piece absolute top-2 w-2.5 h-4 rounded-sm"
                style={{
                  left: piece.left,
                  backgroundColor: piece.color,
                  animationDelay: piece.delay,
                }}
              />
            ))}
          </div>

          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FEF6D4] border border-[#F4C914]/70 text-[#7A5900] text-[14px] font-bold mb-4">
            <Award size={17} className="text-[#B47D00]" />
            <span>Бейдж разблокирован: Калибровщик</span>
          </div>

          <h1 className="text-[32px] md:text-[42px] font-bold text-[#1D2A35] leading-tight mb-3 text-balance">
            Движок заряжен!
          </h1>

          <p className="text-[17.5px] leading-relaxed text-[#384A58] max-w-xl mx-auto mb-6">
            Все {visibleTasks.length} лампочек гирлянды горят. Без оценок и процентов — только твоя
            карта готовности к игре.
          </p>

          <div className="bg-[#F4F8FB] border border-[#CFE0E8] rounded-2xl p-5 mb-6 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="text-[15px] font-bold text-[#1D2A35] inline-flex items-center gap-2">
                <Sparkles size={18} className="text-[#04898E]" />
                <span>Карта лампочек разминки</span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[13px] font-semibold text-[#4C5F6E] tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Lightbulb size={14} className="text-[#04898E]" />
                  Пройдено тем: {visibleTasks.length}
                </span>
                {firstTryStarIds.length > 0 && (
                  <span className="inline-flex items-center gap-1 text-[#7A5900]">
                    <Star size={14} className="fill-[#F4C914] text-[#B47D00]" />
                    С 1-й попытки: {firstTryStarIds.length}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {visibleTasks.map((t) => {
                const hasStar = firstTryStarIds.includes(t.id);
                return (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-white border border-[#DCE6EE]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <GarlandBulbIcon lit current={false} />
                      <div className="min-w-0">
                        <div className="text-[15px] font-bold text-[#1D2A35] truncate">
                          {t.index}. {t.topic}
                        </div>
                        <div className="text-[13px] font-medium text-[#4C5F6E]">
                          💡 Повторил и проверил
                        </div>
                      </div>
                    </div>
                    {hasStar && (
                      <Star
                        size={16}
                        aria-label="С первой попытки"
                        className="shrink-0 fill-[#F4C914] text-[#B47D00]"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <button
            onClick={onComplete}
            className="frost-btn frost-btn-accent h-14 px-9 rounded-2xl text-white font-semibold text-[18px] inline-flex items-center gap-2.5 cursor-pointer"
          >
            <span className="relative z-10">
              {roleMode === 'design'
                ? 'Перейти к выбору роли и графике'
                : 'Выбрать роль: код или дизайн'}
            </span>
            <ArrowRight size={20} className="relative z-10" />
          </button>
        </div>
      </div>
    );
  }

  const renderSandbox = () => {
    switch (task.demoKind) {
      case 'print':
        return (
          <div className="space-y-3.5">
            <div className="flex flex-wrap gap-2.5">
              <input
                type="text"
                value={printText}
                onChange={(e) => {
                  setPrintText(e.target.value);
                  markDemoTried();
                }}
                maxLength={36}
                placeholder="Напиши фразу для игры…"
                className="flex-1 min-w-[190px] h-11 px-4 rounded-xl bg-white border border-[#C6D5E0] text-[16px] font-medium text-[#1D2A35] outline-none focus:border-[#04898E]"
              />
              <button
                type="button"
                onClick={() => {
                  const phrase = printText.trim() || 'Ловец подарков';
                  setSpokenPhrase(phrase);
                  setPrintRunCount((c) => c + 1);
                  markDemoTried();
                }}
                className="h-11 px-5 rounded-xl bg-[#04898E] hover:bg-[#03767A] text-white font-semibold text-[15px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Play size={15} />
                <span>Запустить print()</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-white border border-[#CFE0E8]">
              <code className="font-mono text-[17px] font-bold text-[#1D2A35]">
                print(
                <span className="px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#7A4F00]">
                  &quot;{printText.trim() || 'Ловец подарков'}&quot;
                </span>
                )
              </code>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#E5F6F7] border border-[#BFE6E8] text-[14.5px] font-semibold text-[#025D61] tabular-nums">
                <span className="text-[12.5px] uppercase tracking-wide opacity-80">
                  Вывод · запуск {printRunCount}:
                </span>
                <span className="font-mono font-extrabold text-[#123336]">{spokenPhrase}</span>
              </div>
            </div>
          </div>
        );

      case 'variable': {
        const applyCustomBox = () => {
          const parsed = Number(customBoxInput);
          if (!Number.isFinite(parsed)) return;
          setBoxScore(Math.trunc(parsed));
          setCubeDropTick((t) => t + 1);
          markDemoTried();
        };

        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-5 p-5 rounded-2xl bg-white border border-[#CFE0E8]">
              <div className="flex items-center gap-5">
                <div className="relative w-32 h-30 flex flex-col items-center justify-end select-none">
                  <div className="w-28 flex justify-between -mb-1 z-0">
                    <div className="w-12 h-3 bg-[#E3C18D] border border-[#B98A46] rounded-t-sm -rotate-12 origin-bottom-right" />
                    <div className="w-12 h-3 bg-[#E3C18D] border border-[#B98A46] rounded-t-sm rotate-12 origin-bottom-left" />
                  </div>
                  <div
                    key={cubeDropTick}
                    className="animate-cube-drop z-10 -mb-3 min-w-[3.4rem] px-2.5 h-12 rounded-xl bg-[#04898E] border-2 border-[#025D61] text-white font-mono text-[20px] font-extrabold flex items-center justify-center shadow-sm tabular-nums"
                  >
                    {boxScore}
                  </div>
                  <div className="z-20 w-28 h-14 rounded-b-xl rounded-t-sm bg-[#F5D9A6] border-2 border-[#B98A46] flex items-center justify-center shadow-inner">
                    <span className="px-2.5 py-0.5 rounded bg-white border border-[#B98A46]/60 font-mono text-[15px] font-extrabold text-[#1D2A35]">
                      score
                    </span>
                  </div>
                </div>

                <div>
                  <div className="text-[14px] text-[#4C5F6E]">
                    {roleMode === 'design' ? 'Число сейчас в HUD' : 'Сейчас внутри коробки'}
                  </div>
                  <div className="text-[36px] font-extrabold font-mono text-[#027377] tabular-nums leading-tight">
                    {boxScore}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="text-[13.5px] font-semibold text-[#4C5F6E]">
                  Положи число в коробку:
                </div>
                <div className="flex flex-wrap gap-2">
                  {[0, 10, 50].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        setBoxScore(val);
                        setCustomBoxInput(String(val));
                        setCubeDropTick((t) => t + 1);
                        markDemoTried();
                      }}
                      className={`h-10 px-4 rounded-xl font-mono text-[16px] font-bold cursor-pointer transition-colors tabular-nums ${
                        boxScore === val
                          ? 'bg-[#1D2A35] text-white'
                          : 'bg-[#F4F8FB] border border-[#C6D5E0] text-[#1D2A35] hover:border-[#04898E]'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={customBoxInput}
                    onChange={(e) => setCustomBoxInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') applyCustomBox();
                    }}
                    aria-label="Своё число для переменной score"
                    placeholder="Своё число"
                    className="w-28 h-10 px-3 rounded-xl bg-[#F4F8FB] border border-[#C6D5E0] font-mono text-[15px] font-bold text-[#1D2A35] outline-none focus:border-[#04898E] tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={applyCustomBox}
                    className="h-10 px-3.5 rounded-xl bg-[#E5F6F7] hover:bg-[#D3EEF0] border border-[#9CD8DB] text-[#026468] text-[14px] font-bold cursor-pointer whitespace-nowrap"
                  >
                    Положить
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-white border border-[#CFE0E8]">
              <code className="font-mono text-[17px] font-bold text-[#1D2A35]">
                <span className="px-1.5 py-0.5 rounded bg-[#E1F4F5] text-[#026468]">score</span> ={' '}
                <span className="text-[#7A4F00] tabular-nums">{boxScore}</span>
              </code>
              <span className="text-[16px] font-medium text-[#2A3C49]">
                Читаем: «В <span className="font-mono font-bold">score</span> положили{' '}
                <span className="font-mono font-bold tabular-nums">{boxScore}</span>».
              </span>
            </div>
          </div>
        );
      }

      case 'plusminus':
        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-2xl bg-white border border-[#CFE0E8]">
              <div className="flex items-center gap-7">
                <div>
                  <div className="text-[14px] text-[#4C5F6E]">
                    {roleMode === 'design' ? 'Число в HUD (score)' : 'Очки (score)'}
                  </div>
                  <div className="text-[34px] font-extrabold font-mono text-[#027377] tabular-nums leading-tight">
                    {demoScore}
                  </div>
                </div>
                <div>
                  <div className="text-[14px] text-[#4C5F6E]">
                    {roleMode === 'design' ? 'Сердечки (lives)' : 'Жизни (lives)'}
                  </div>
                  <div className="flex items-center gap-1.5 h-[44px]">
                    {[0, 1, 2].map((i) => (
                      <Heart
                        key={i}
                        size={26}
                        className={
                          i < demoLives
                            ? 'fill-[#E05C5C] text-[#E05C5C]'
                            : 'text-[#C6D4DF]'
                        }
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const nextScore = demoScore + 1;
                    setDemoScore(nextScore);
                    setOpLog((prev) => [...prev.slice(-5), `score += 1  # стало ${nextScore}`]);
                    setLastOpKind('add');
                    markDemoTried();
                  }}
                  className="h-11 px-4 rounded-xl bg-[#04898E] hover:bg-[#03767A] text-white text-[15px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Gift size={16} />
                  <span>Подарок (+= 1)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextLives = Math.max(0, demoLives - 1);
                    setDemoLives(nextLives);
                    setOpLog((prev) => [...prev.slice(-5), `lives -= 1  # стало ${nextLives}`]);
                    setLastOpKind('sub');
                    markDemoTried();
                  }}
                  className="h-11 px-4 rounded-xl bg-[#E6EEF3] hover:bg-[#D5E2EA] text-[#1D2A35] text-[15px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <span>Льдина (-= 1)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDemoScore(0);
                    setDemoLives(3);
                    setOpLog(['score = 0', 'lives = 3']);
                    setLastOpKind('init');
                    markDemoTried();
                  }}
                  aria-label="Сбросить пример"
                  className="h-11 w-11 rounded-xl bg-[#F4F8FB] border border-[#C6D5E0] hover:bg-[#E6EEF3] text-[#3F5361] flex items-center justify-center cursor-pointer"
                >
                  <RotateCcw size={16} />
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[#CFE0E8] space-y-1">
              <div className="text-[12.5px] font-bold text-[#566875] mb-1">
                Живой журнал кода:
              </div>
              <pre className="font-mono text-[15.5px] leading-relaxed text-[#1D2A35] max-h-32 overflow-y-auto">
                <code>{opLog.join('\n')}</code>
              </pre>
            </div>

            <div className="text-[16.5px] font-medium text-[#2A3C49]">
              Читаем:{' '}
              {lastOpKind === 'add'
                ? '«Прибавь 1 к score — число выросло и сохранилось».'
                : lastOpKind === 'sub'
                ? '«Отними 1 от lives — стало на 1 сердечко меньше».'
                : '«В score положи 0, а в lives — 3».'}
            </div>
          </div>
        );

      case 'if_colon': {
        // As distance drops from 60 down to 0, gift approaches player and touches when distance <= 10
        const giftPosTop = Math.round(68 - (distance / 60) * 60);

        return (
          <div className="space-y-4">
            <div className="p-5 rounded-2xl bg-white border border-[#CFE0E8]">
              <div className="relative h-32 rounded-xl bg-[#F4F8FB] border border-[#CFE0E8] overflow-hidden mb-4">
                <div
                  className={`w-12 h-12 rounded-xl text-white flex items-center justify-center font-bold text-[13.5px] absolute left-1/2 -translate-x-1/2 transition-all duration-150 ${
                    isClose ? 'bg-[#1E8261]' : 'bg-[#04989E]'
                  }`}
                  style={{ top: `${giftPosTop}%` }}
                >
                  gift
                </div>
                <div className="w-28 h-8 rounded-lg bg-[#1D2A35] text-white text-[13.5px] font-semibold flex items-center justify-center absolute left-1/2 -translate-x-1/2 bottom-2">
                  player
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label
                  htmlFor="warmup-distance-slider"
                  className="text-[15.5px] font-semibold text-[#2A3C49] whitespace-nowrap tabular-nums"
                >
                  <span className="font-mono font-bold text-[#026468]">distance</span> = {distance}
                </label>
                <input
                  id="warmup-distance-slider"
                  type="range"
                  min={0}
                  max={60}
                  value={distance}
                  onChange={(e) => {
                    setDistance(Number(e.target.value));
                    markDemoTried();
                  }}
                  className="flex-1 min-w-[130px] accent-[#04898E]"
                />
                <span
                  className={`text-[15px] font-bold whitespace-nowrap ${
                    isClose ? 'text-[#167353]' : 'text-[#4C5F6E]'
                  }`}
                >
                  {isClose ? '✓ distance <= 10! Коснулись' : 'Ещё далеко (> 10)'}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[#CFE0E8] space-y-2">
              <pre className="font-mono text-[17.5px] leading-relaxed text-[#1D2A35] overflow-x-auto">
                <code>
                  <span className="text-[#4C5F6E]">distance = </span>
                  <span className="font-extrabold text-[#026468] tabular-nums">{distance}</span>
                  {'\n'}
                  <span className="font-extrabold text-[#026468]">if</span> distance{' '}
                  <span className="font-extrabold text-[#026468]">&lt;=</span> 10
                  <span className="font-extrabold text-[1.15em] text-[#026468]">:</span>
                  {'\n'}
                  {'    '}
                  <span className={isClose ? 'text-[#167353] font-bold' : 'text-[#4C5F6E]'}>
                    score += 1   {isClose ? '# выполнилось!' : '# ждёт (distance <= 10)'}
                  </span>
                </code>
              </pre>
              <div className="text-[14px] font-semibold text-[#026468] bg-[#E5F6F7] px-3 py-1.5 rounded-lg inline-block">
                Строка с отступом в 4 пробела — действие внутри if
              </div>
            </div>
          </div>
        );
      }

      case 'indent_code': {
        const isError = !indentOn;
        const willPrint = indentOn && indentTestScore > 0;
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <div className="text-[15px] font-semibold text-[#2A3C49]">
                  1. Попробуй оба числа (<span className="font-mono">score</span>):
                </div>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#E6EEF3]">
                  {[
                    { val: 0, label: '0 очков' },
                    { val: 1, label: '1 очко' },
                  ].map((item) => (
                    <button
                      key={item.val}
                      type="button"
                      onClick={() => {
                        setIndentTestScore(item.val);
                        markDemoTried();
                      }}
                      className={`h-10 rounded-lg text-[15px] font-semibold cursor-pointer transition-colors ${
                        indentTestScore === item.val
                          ? 'bg-white text-[#1D2A35] shadow-sm'
                          : 'text-[#4C5F6E] hover:text-[#1D2A35]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[15px] font-semibold text-[#2A3C49]">
                  2. Проверь отступ перед <span className="font-mono">print</span>:
                </div>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#E6EEF3]">
                  <button
                    type="button"
                    onClick={() => {
                      setIndentOn(true);
                      markDemoTried();
                    }}
                    className={`h-10 rounded-lg text-[15px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      indentOn
                        ? 'bg-white text-[#1D2A35] shadow-sm'
                        : 'text-[#4C5F6E] hover:text-[#1D2A35]'
                    }`}
                  >
                    4 пробела →
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIndentOn(false);
                      markDemoTried();
                    }}
                    className={`h-10 rounded-lg text-[15px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      !indentOn
                        ? 'bg-white text-[#1D2A35] shadow-sm'
                        : 'text-[#4C5F6E] hover:text-[#1D2A35]'
                    }`}
                  >
                    Нет отступа
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#CFE0E8] space-y-2.5 overflow-x-auto">
              <div className="font-mono text-[17.5px] font-semibold text-[#1D2A35]">
                score = <span className="font-extrabold text-[#026468] tabular-nums">{indentTestScore}</span>
              </div>
              <div className="font-mono text-[17.5px] font-semibold text-[#1D2A35]">
                <span className="font-extrabold text-[#026468]">if</span> score &gt; 0
                <span className="font-extrabold text-[#026468]">:</span>{' '}
                {!isError && (
                  <span
                    className={`font-sans text-[14.5px] font-semibold ml-2 ${
                      indentTestScore > 0 ? 'text-[#146548]' : 'text-[#566875]'
                    }`}
                  >
                    ← {indentTestScore > 0 ? 'правда (1 > 0)' : 'ложь (0 не больше 0)'}
                  </span>
                )}
              </div>
              <div className="flex items-center font-mono text-[17.5px]">
                {indentOn ? (
                  <>
                    <span className="inline-block px-2 py-0.5 mr-2 rounded-lg bg-[#DDF4ED] text-[#146548] text-[13px] font-sans font-bold whitespace-nowrap">
                      4 пробела →
                    </span>
                    <span className="font-semibold text-[#1D2A35]">print(&quot;Ура!&quot;)</span>
                  </>
                ) : (
                  <span className="font-semibold text-[#B83A3A]">
                    print(&quot;Ура!&quot;) ← нет сдвига после if:
                  </span>
                )}
              </div>
            </div>

            {/* Distinct educational states for ALL combinations: Error / False-skip / True-print */}
            <div
              className={`p-4 rounded-2xl border ${
                isError
                  ? 'bg-[#FCEAEA] border-[#E66C6C]/60 text-[#7D1D1D]'
                  : willPrint
                  ? 'bg-[#DDF4ED] border-[#25A177]/50 text-[#124533]'
                  : 'bg-[#F4F8FB] border-[#B8CBD7] text-[#2A3C49]'
              }`}
            >
              <div className="text-[13px] font-bold mb-1">
                {isError ? 'Ошибка Python (IndentationError):' : 'Что выйдет в консоли:'}
              </div>
              {isError ? (
                <div className="text-[16px] font-bold leading-snug">
                  Python ждёт сдвинутую строку после <span className="font-mono">if:</span> — блок не может быть пустым
                </div>
              ) : willPrint ? (
                <div className="space-y-0.5">
                  <div className="font-mono text-[20px] font-extrabold">Ура!</div>
                  <div className="text-[14.5px] font-medium">
                    Условие правда — команда внутри <span className="font-mono font-bold">if</span> сработала.
                  </div>
                </div>
              ) : (
                <div className="space-y-0.5">
                  <div className="font-mono text-[17px] italic text-[#566875]">(консоль пустая)</div>
                  <div className="text-[15.5px] font-bold text-[#1D2A35]">
                    Условие ложно — <span className="font-mono">print</span> внутри{' '}
                    <span className="font-mono">if</span> молчит
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      }

      case 'design_png':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setPngTransparent((v) => !v);
                  markDemoTried();
                }}
                className="h-11 px-4 rounded-xl bg-white border border-[#C6D5E0] hover:border-[#04898E] text-[14.5px] font-semibold text-[#1D2A35] inline-flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Eye size={16} className="text-[#04898E]" />
                  <span>Фон героя:</span>
                </span>
                <span className={pngTransparent ? 'text-[#167353] font-bold' : 'text-[#B83A3A] font-bold'}>
                  {pngTransparent ? 'PNG (прозрачный)' : 'JPG (белый квадрат)'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setItemsDistinct((v) => !v);
                  markDemoTried();
                }}
                className="h-11 px-4 rounded-xl bg-white border border-[#C6D5E0] hover:border-[#04898E] text-[14.5px] font-semibold text-[#1D2A35] inline-flex items-center justify-between gap-2 cursor-pointer"
              >
                <span>Подарок и льдина:</span>
                <span className={itemsDistinct ? 'text-[#167353] font-bold' : 'text-[#B83A3A] font-bold'}>
                  {itemsDistinct ? 'Разные цвет и форма' : 'Сливаются'}
                </span>
              </button>
            </div>

            <div className="relative h-40 rounded-2xl overflow-hidden border border-[#9CD8DB] bg-gradient-to-b from-[#BCE3F2] via-[#D8EFF8] to-[#F1F8FC] p-4 flex flex-col justify-between">
              <div className="flex justify-around items-center pt-1">
                <div className="flex flex-col items-center gap-1">
                  <div
                    className={`px-2.5 h-12 flex items-center justify-center gap-1 font-bold text-[12px] shadow-sm transition-all ${
                      itemsDistinct
                        ? 'rounded-2xl bg-[#F59E0B] text-white border-2 border-[#B45309]'
                        : 'rounded-xl bg-[#6EC1DE] text-[#123336] border-2 border-[#3C95B5]'
                    }`}
                  >
                    <Gift size={14} className="shrink-0" />
                    <span>Подарок</span>
                  </div>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <div
                    className={`w-12 h-12 flex items-center justify-center font-bold text-[12px] shadow-sm transition-all ${
                      itemsDistinct
                        ? 'rotate-45 rounded-sm bg-[#B83A3A] text-white border-2 border-[#7D1D1D]'
                        : 'rounded-xl bg-[#76C8E4] text-[#123336] border-2 border-[#3C95B5]'
                    }`}
                  >
                    <span className={itemsDistinct ? '-rotate-45' : ''}>Лёд</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-center">
                <div
                  className={`px-4 py-2 flex items-center gap-2 transition-all ${
                    pngTransparent
                      ? 'bg-transparent'
                      : 'bg-white border border-[#CBD5E1] shadow-sm rounded-sm'
                  }`}
                >
                  <div className="w-10 h-10 rounded-full bg-[#04898E] border-2 border-white shadow-sm flex items-center justify-center text-white text-[11px] font-extrabold">
                    Герой
                  </div>
                </div>
              </div>
            </div>

            <div className="text-[15.5px] font-medium text-[#2A3C49]">
              {pngTransparent && itemsDistinct
                ? '✓ Идеально: герой естественно стоит на снегу, а подарок и льдина считываются мгновенно.'
                : !pngTransparent
                ? '⚠ Вокруг героя торчит белый прямоугольник JPG — на зимней сцене это выглядит неряшливо.'
                : '⚠ Подарок и льдина одного цвета и формы — игрок не успеет увернуться!'}
            </div>
          </div>
        );

      case 'design_layers': {
        const layerOrder =
          layerOrderPreset === 'good'
            ? [
                { z: 3, role: 'Сверху (слой 3)', name: 'Очки и жизни (HUD)', ok: true },
                { z: 2, role: 'Посередине (слой 2)', name: 'Герой, подарок и льдина', ok: true },
                { z: 1, role: 'Сзади (слой 1)', name: 'Зимний фон', ok: true },
              ]
            : layerOrderPreset === 'bg_top'
            ? [
                { z: 3, role: 'Сверху (слой 3)', name: 'Очки и жизни (HUD)', ok: true },
                { z: 2, role: 'Посередине (слой 2)', name: 'Зимний фон — закрыл всё снизу', ok: false },
                { z: 1, role: 'Сзади (слой 1)', name: 'Герой и подарок (спрятаны!)', ok: false },
              ]
            : [
                { z: 3, role: 'Сверху (слой 3)', name: 'Герой, подарок и льдина', ok: true },
                { z: 2, role: 'Посередине (слой 2)', name: 'Зимний фон — закрыл счёт', ok: false },
                { z: 1, role: 'Сзади (слой 1)', name: 'Очки и жизни (спрятаны!)', ok: false },
              ];

        const bgZ = layerOrderPreset === 'good' ? 10 : 20;
        const spritesZ = layerOrderPreset === 'bg_top' ? 5 : 30;
        const hudZ = layerOrderPreset === 'hud_bottom' ? 5 : 40;

        return (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'good' as const, label: 'Правильно: Фон → Герой → Счёт' },
                { id: 'bg_top' as const, label: 'Ошибка: Фон поверх героя' },
                { id: 'hud_bottom' as const, label: 'Ошибка: Фон поверх счёта' },
              ].map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setLayerOrderPreset(preset.id);
                    markDemoTried();
                  }}
                  className={`h-10 px-3.5 rounded-xl text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    layerOrderPreset === preset.id
                      ? preset.id === 'good'
                        ? 'bg-[#04898E] text-white'
                        : 'bg-[#B45309] text-white'
                      : 'bg-white border border-[#C6D5E0] text-[#1D2A35] hover:border-[#04898E]'
                  }`}
                >
                  <Layers size={15} />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
              {/* Visual game preview */}
              <div className="md:col-span-7 relative h-52 rounded-2xl overflow-hidden border border-[#9CD8DB] bg-[#D9EEF8]">
                {/* Layer: Background */}
                <div
                  className="absolute inset-0 transition-opacity duration-200"
                  style={{ zIndex: bgZ }}
                >
                  <img
                    src={DEFAULT_IMAGES.background}
                    alt="Зимний фон игры"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-[#0E3147]/20 via-transparent to-[#0E3147]/25" />
                </div>

                {/* Layer: Hero, Gift & Ice */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{ zIndex: spritesZ }}
                >
                  {/* Falling Gift */}
                  <div className="absolute top-12 left-[22%] flex flex-col items-center">
                    <div className="w-11 h-11 rounded-xl bg-[#E11D48] border-2 border-white shadow-md flex items-center justify-center">
                      <Gift size={22} className="text-[#FDE047]" />
                    </div>
                    <span className="mt-1 px-1.5 py-0.5 rounded bg-white/90 text-[11px] font-bold text-[#1D2A35]">
                      Подарок
                    </span>
                  </div>

                  {/* Falling Hazard */}
                  <div className="absolute top-16 right-[22%] flex flex-col items-center">
                    <div className="w-10 h-10 rotate-45 rounded-sm bg-[#38BDF8] border-2 border-white shadow-md flex items-center justify-center">
                      <span className="-rotate-45 text-[14px] font-extrabold text-white leading-none">
                        *
                      </span>
                    </div>
                    <span className="mt-2 px-1.5 py-0.5 rounded bg-white/90 text-[11px] font-bold text-[#1D2A35]">
                      Льдина
                    </span>
                  </div>

                  {/* Hero at bottom */}
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center">
                    <div className="w-14 h-14 rounded-2xl bg-white border-2 border-[#04898E] shadow-lg overflow-hidden">
                      <img
                        src={DEFAULT_IMAGES.player}
                        alt="Герой игры"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span className="mt-1 px-2 py-0.5 rounded bg-[#04898E] text-white text-[11px] font-bold">
                      Герой
                    </span>
                  </div>
                </div>

                {/* Ghost hint when sprites are hidden behind background */}
                {layerOrderPreset === 'bg_top' && (
                  <div
                    className="absolute inset-0 flex items-center justify-center pointer-events-none"
                    style={{ zIndex: 25 }}
                  >
                    <div className="px-3.5 py-2 rounded-xl border-2 border-dashed border-white bg-[#1D2A35]/70 text-white text-[13px] font-semibold">
                      Герой и подарок спрятались за фоном
                    </div>
                  </div>
                )}

                {/* Layer: HUD (Score & Lives) */}
                <div
                  className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none"
                  style={{ zIndex: hudZ }}
                >
                  <span className="px-3 py-1 rounded-lg bg-white/95 border border-[#C6D5E0] text-[13px] font-bold text-[#1D2A35] shadow-sm tabular-nums">
                    Очки: 5
                  </span>
                  <span className="px-3 py-1 rounded-lg bg-white/95 border border-[#C6D5E0] text-[13px] font-bold text-[#B83A3A] shadow-sm inline-flex items-center gap-1">
                    <Heart size={13} fill="currentColor" />
                    <Heart size={13} fill="currentColor" />
                    <Heart size={13} fill="currentColor" />
                  </span>
                </div>

                {/* Ghost hint when HUD is hidden behind background */}
                {layerOrderPreset === 'hud_bottom' && (
                  <div
                    className="absolute top-3 left-3 right-3 flex items-center justify-center pointer-events-none"
                    style={{ zIndex: 25 }}
                  >
                    <div className="px-3 py-1 rounded-lg border-2 border-dashed border-white bg-[#1D2A35]/75 text-white text-[12.5px] font-semibold">
                      Очки и жизни спрятались за фоном
                    </div>
                  </div>
                )}
              </div>

              {/* Explicit Layer Stack Diagram (Top -> Bottom) */}
              <div className="md:col-span-5 flex flex-col justify-between gap-2 bg-white border border-[#DCE6EE] rounded-2xl p-3">
                <div className="text-[12px] font-bold text-[#566875]">
                  Как слои лежат друг на друге
                </div>
                <div className="space-y-2">
                  {layerOrder.map((layer) => (
                    <div
                      key={layer.z}
                      className={`px-3 py-2 rounded-xl border text-[13px] ${
                        layer.ok
                          ? 'bg-[#F4F8FB] border-[#DCE6EE] text-[#1D2A35]'
                          : 'bg-[#FFF3E8] border-[#E7BFA0] text-[#91430F]'
                      }`}
                    >
                      <div className="text-[11px] font-semibold opacity-80">{layer.role}</div>
                      <div className="font-bold leading-snug">{layer.name}</div>
                    </div>
                  ))}
                </div>
                <div className="text-[11.5px] text-[#6B7E8C]">
                  Верхний слой всегда перекрывает нижние.
                </div>
              </div>
            </div>

            <div className="text-[15px] font-medium text-[#2A3C49]">
              {layerOrderPreset === 'good'
                ? '✓ Всё видно: зимний фон сзади, поверх него бегает герой и падают подарок со льдиной, а счёт и жизни всегда сверху.'
                : layerOrderPreset === 'bg_top'
                ? '⚠ Фон нарисовался поверх героя — играть невозможно, потому что персонажа и подарка не видно!'
                : '⚠ Фон накрыл счёт и жизни — игрок не понимает, сколько у него очков и сердечек!'}
            </div>
          </div>
        );
      }

      default:
        return (
          <pre className="p-4 rounded-xl bg-white border border-[#CFE0E8] font-mono text-[17px] text-[#1D2A35]">
            <code>{task.code}</code>
          </pre>
        );
    }
  };

  const renderQuestionSection = (isCombined = false) => {
    const pickedOptions = task.options
      ? task.options.filter((o) => selectedOptions.includes(o.id) && o.reason)
      : [];
    const fallbackReveal =
      unlockedBySafety && task.options
        ? task.options.filter(
            (o) => o.isCorrect && o.reason && !selectedOptions.includes(o.id)
          )
        : [];
    const primaryBreakdown = [...pickedOptions, ...fallbackReveal];
    const primaryIds = new Set(primaryBreakdown.map((o) => o.id));
    const spoilerOptions = task.options
      ? task.options.filter((o) => !primaryIds.has(o.id) && Boolean(o.reason))
      : [];

    return (
      <div className={isCombined ? 'pt-6 border-t border-[#DCE6EE]' : ''}>
        {task.findIncorrect ? (
          <div className="mb-4 px-4 py-3 rounded-xl bg-[#FCEAEA] border border-[#E66C6C]/60 flex flex-wrap items-center justify-between gap-2 text-[#9E2828]">
            <div className="inline-flex items-center gap-2 font-bold text-[15.5px]">
              <Search size={17} />
              <span>🔍 Найди ошибки</span>
            </div>
            <span className="text-[14px] font-semibold">
              {task.modeLabel || 'Отметь все неверные строки (их несколько)'}
            </span>
          </div>
        ) : (
          <div className="text-[14.5px] font-semibold text-[#3F5361] mb-1.5">
            {task.modeLabel ||
              (task.kind === 'code' ? 'Напиши 1 строку кода' : 'Выбери верный ответ')}
          </div>
        )}

        <h2
          className={`${
            isCombined ? 'text-[22px] md:text-[25px]' : 'text-[24px] md:text-[28px]'
          } font-bold leading-snug text-[#1D2A35] mb-5`}
        >
          {task.question}
        </h2>

        {task.kind === 'choice' ? (
          <div className="space-y-2.5 mb-5">
            {task.options?.map((opt) => {
              const isMulti = task.selectionMode === 'multi';
              const isSelected = selectedOptions.includes(opt.id);
              const isWrongMarked = checkedWrongIds.includes(opt.id);
              const isRevealed = showFullBreakdown;

              let style = task.findIncorrect
                ? 'border-[#E7C6C6] bg-white hover:border-[#D94F4F] hover:bg-[#FFF8F8] text-[#1D2A35]'
                : 'border-[#C6D5E0] bg-white hover:border-[#04898E] hover:bg-[#F5FBFB] text-[#1D2A35]';

              if (isRevealed && opt.isCorrect) {
                style = task.findIncorrect
                  ? 'border-[#D94F4F] bg-[#FCEAEA] text-[#7D1D1D]'
                  : 'border-[#25A177] bg-[#DDF4ED] text-[#124533]';
              } else if (isWrongMarked) {
                style = 'border-[#E0B74F] bg-[#FEF6D4] text-[#5C4400]';
              } else if (isSelected) {
                style = task.findIncorrect
                  ? 'border-[#D94F4F] bg-[#FCEAEA] text-[#7D1D1D]'
                  : isMulti
                  ? 'border-[#04898E] bg-[#E5F6F7] text-[#0D383B]'
                  : opt.isCorrect
                  ? 'border-[#25A177] bg-[#DDF4ED] text-[#124533]'
                  : 'border-[#E0B74F] bg-[#FEF6D4] text-[#5C4400]';
              } else if (isRevealed && !opt.isCorrect) {
                style = 'border-[#DCE6EE] bg-[#F6F9FB] text-[#526573]';
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    isMulti ? handleToggleMulti(opt.id) : handleSingleSelect(opt.id)
                  }
                  className={`w-full text-left px-4 py-3.5 rounded-2xl border transition-colors cursor-pointer flex items-center gap-3.5 ${style}`}
                >
                  <span
                    className={`shrink-0 w-6 h-6 flex items-center justify-center border-2 transition-colors ${
                      isMulti ? 'rounded-md' : 'rounded-full'
                    } ${
                      isRevealed && opt.isCorrect
                        ? task.findIncorrect
                          ? 'bg-[#D94F4F] border-[#D94F4F] text-white'
                          : 'bg-[#25A177] border-[#25A177] text-white'
                        : isWrongMarked
                        ? 'bg-[#E0B74F] border-[#E0B74F] text-white'
                        : isSelected
                        ? task.findIncorrect
                          ? 'bg-[#D94F4F] border-[#D94F4F] text-white'
                          : 'bg-[#04898E] border-[#04898E] text-white'
                        : task.findIncorrect
                        ? 'bg-white border-[#DFA9A9]'
                        : 'bg-white border-[#B5C6D4]'
                    }`}
                  >
                    {(isSelected || (isRevealed && opt.isCorrect)) &&
                      (task.findIncorrect ? (
                        <X size={14} strokeWidth={3} />
                      ) : isMulti ? (
                        <Check size={14} strokeWidth={3} />
                      ) : (
                        <span className="w-2.5 h-2.5 rounded-full bg-white" />
                      ))}
                  </span>
                  <span
                    className={`text-[16.5px] font-semibold leading-snug ${
                      task.isCodeOptions ? 'font-mono' : ''
                    }`}
                  >
                    {opt.label}
                  </span>
                </button>
              );
            })}

            {!feedback?.ok && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={
                    task.selectionMode === 'multi' ? handleMultiCheck : handleSingleCheck
                  }
                  className="frost-btn frost-btn-accent h-12 px-7 rounded-xl text-white font-semibold text-[16px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <span className="relative z-10 inline-flex items-center gap-2">
                    <Check size={17} />
                    <span>
                      {task.selectionMode === 'multi' ? 'Проверить выбор' : 'Проверить ответ'}
                    </span>
                  </span>
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Clean written task editor: locked lines above, visible 4-space ruler + active editable line below */
          <div className="space-y-4 mb-5">
            <div className="overflow-hidden rounded-xl border border-[#D5E0E8] bg-white">
              {/* Locked lines 1..2 */}
              <div
                aria-readonly="true"
                className="select-none bg-[#F8FBFD] border-b border-[#E5EDF2] font-mono text-[15.5px] leading-[1.65]"
              >
                <div className="flex">
                  <div className="min-w-[40px] pr-[6px] bg-[#F4F8FB] border-r border-[#E5EDF2] text-[#7A8C98] tabular-nums py-2">
                    {LOCKED_CODE_LINES.map((_, idx) => (
                      <div key={idx} className="pl-[10px] pr-[8px] text-right">
                        <span className="text-[13.5px]">{idx + 1}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex-1 py-2 px-3 text-[#26313B] whitespace-pre overflow-x-auto">
                    <div>
                      score <span className="text-[#455966]">=</span>{' '}
                      <span className="text-[#A36B00]">1</span>
                    </div>
                    <div>
                      <span className="text-[#03767A] font-semibold">if</span> score{' '}
                      <span className="text-[#455966]">&gt;</span>{' '}
                      <span className="text-[#A36B00]">0</span>
                      <span className="text-[#455966]">:</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Visible 4-space indent ruler + "Курсор здесь" banner */}
              <div className="flex items-center justify-between gap-3 px-3 py-1.5 bg-[#E9F7F8] border-b border-[#CBEAEF] text-[12.5px]">
                <div className="flex items-center gap-2 font-mono text-[#026468] font-bold">
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-white border border-[#9CD8DB] tracking-[0.2em]">
                    1·2·3·4
                  </span>
                  <span className="font-sans">Линейка отступа (4 пробела = Tab)</span>
                </div>
                <span className="font-bold text-[#026468]">↓ Курсор здесь</span>
              </div>

              {/* Single clean editable zone */}
              <div className="h-[96px]">
                <CodeEditor
                  value={code}
                  onChange={(nextCode) => {
                    setCode(nextCode);
                    setFeedback(null);
                  }}
                  errorLine={codeError?.line ?? null}
                  lineNumberOffset={LOCKED_CODE_LINES.length}
                  borderless
                  minHeight="96px"
                  placeholderText='Нажми Tab (4 пробела) и напиши print("Ура!")'
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleCodeRun}
                className="h-12 px-6 rounded-xl bg-[#04898E] hover:bg-[#03767A] text-white font-semibold text-[15.5px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Play size={16} />
                <span>Запустить</span>
              </button>
              <button
                type="button"
                onClick={handleInsertFourSpaces}
                className="h-12 px-4 rounded-xl bg-[#E5F6F7] hover:bg-[#D3EEF0] border border-[#9CD8DB] text-[#026468] font-semibold text-[14.5px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span>+ Tab (4 пробела)</span>
              </button>
              {(attempts >= 2 || codeErrorsCount >= 2) && !feedback?.ok && (
                <button
                  type="button"
                  onClick={handleApplyTemplate}
                  className="h-12 px-5 rounded-xl bg-[#E6EEF3] hover:bg-[#D5E2EA] text-[#1D2A35] font-semibold text-[15px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Wand2 size={16} />
                  <span>Подставить шаблон</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setCode('');
                  setCodeError(null);
                  setFeedback(null);
                }}
                aria-label="Сбросить код"
                className="h-12 w-12 rounded-xl bg-white border border-[#C6D5E0] hover:bg-[#EEF4F8] text-[#3F5361] flex items-center justify-center cursor-pointer"
              >
                <RotateCcw size={17} />
              </button>
            </div>
          </div>
        )}

        {feedback && (
          <div
            className={`relative mb-5 p-5 rounded-2xl border animate-pop-subtle ${
              feedback.ok
                ? 'bg-[#DDF4ED] border-[#25A177]/45 text-[#134734]'
                : 'bg-[#FEF6D4] border-[#E0B74F]/60 text-[#5C4400]'
            }`}
          >
            {feedback.ok && <SuccessCheckBurst triggerKey={`${task.id}-${attempts}`} />}
            <div className="font-bold text-[18px] mb-1 inline-flex items-center gap-2.5">
              {feedback.ok && <AnimatedGreenCheck size={24} />}
              <span>
                {feedback.ok
                  ? 'Отлично!'
                  : unlockedBySafety
                  ? 'Разобрали вместе!'
                  : 'Попробуем ещё раз'}
              </span>
            </div>
            <p className="text-[16px] leading-relaxed">{feedback.text}</p>
            {feedback.output !== undefined && feedback.output !== '' && (
              <div className="mt-3 px-4 py-2 rounded-xl bg-white/90 font-mono text-[15px] font-semibold text-[#1D2A35]">
                Вывод: {feedback.output}
              </div>
            )}
            {!feedback.ok && (
              <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setCheckedWrongIds([]);
                    setFeedback(null);
                    if (task.kind === 'choice') setSelectedOptions([]);
                  }}
                  className="h-10 px-4 rounded-xl bg-[#1D2A35] hover:bg-[#141D25] text-white font-semibold text-[14.5px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={15} />
                  <span>Попробовать ещё раз</span>
                </button>
                {!task.compactSingleScreen && (
                  <button
                    type="button"
                    onClick={() => setPhase('study')}
                    className="h-10 px-4 rounded-xl bg-white/90 hover:bg-white border border-[#D8B85B] text-[#5C4400] font-semibold text-[14.5px] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <BookOpen size={15} />
                    <span>Посмотреть правило</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Breakdown: expand student-picked options + put remaining under spoiler */}
        {showFullBreakdown && task.kind === 'choice' && primaryBreakdown.length > 0 && (
          <div className="mb-5 p-5 rounded-2xl bg-[#F4F8FB] border border-[#CFE0E8] space-y-4">
            <div>
              <div className="text-[15px] font-bold text-[#1D2A35] mb-2.5">
                {unlockedBySafety
                  ? 'Разбор твоего выбора и верного ответа:'
                  : 'Разбор твоего выбора:'}
              </div>
              <ul className="divide-y divide-[#DCE6EE]">
                {primaryBreakdown.map((o) => {
                  const isBad = task.findIncorrect ? o.isCorrect : !o.isCorrect;
                  return (
                    <li
                      key={o.id}
                      className="py-2.5 first:pt-0 last:pb-0 text-[15px] leading-snug"
                    >
                      <span
                        className={`inline-block mr-2 px-2 py-0.5 rounded-md text-[12px] font-bold align-middle ${
                          isBad
                            ? 'bg-[#FCEAEA] text-[#B83A3A]'
                            : 'bg-[#DDF4ED] text-[#146548]'
                        }`}
                      >
                        {task.findIncorrect
                          ? o.isCorrect
                            ? 'Ошибка (нужно было отметить)'
                            : 'Верная строка'
                          : o.isCorrect
                          ? 'Верно'
                          : 'Не подходит'}
                      </span>
                      <span
                        className={`font-bold text-[#1D2A35] ${
                          task.isCodeOptions ? 'font-mono text-[15.5px]' : ''
                        }`}
                      >
                        {o.label}
                      </span>
                      <span className="text-[#455A69]"> — {o.reason}</span>
                    </li>
                  );
                })}
              </ul>
            </div>

            {spoilerOptions.length > 0 && (
              <details className="pt-3 border-t border-[#DCE6EE] group">
                <summary className="list-none flex items-center justify-between gap-2 text-[14.5px] font-bold text-[#026468] hover:text-[#03767A] cursor-pointer select-none">
                  <span>Показать разбор остальных вариантов ({spoilerOptions.length})</span>
                  <ChevronDown
                    size={17}
                    className="transition-transform group-open:rotate-180"
                  />
                </summary>
                <ul className="mt-3 divide-y divide-[#DCE6EE]">
                  {spoilerOptions.map((o) => {
                    const isBad = task.findIncorrect ? o.isCorrect : !o.isCorrect;
                    return (
                      <li
                        key={o.id}
                        className="py-2.5 first:pt-0 last:pb-0 text-[14.5px] leading-snug"
                      >
                        <span
                          className={`inline-block mr-2 px-2 py-0.5 rounded-md text-[12px] font-bold align-middle ${
                            isBad
                              ? 'bg-[#FCEAEA] text-[#B83A3A]'
                              : 'bg-[#DDF4ED] text-[#146548]'
                          }`}
                        >
                          {task.findIncorrect
                            ? o.isCorrect
                              ? 'Ошибка'
                              : 'Верная строка'
                            : o.isCorrect
                            ? 'Верно'
                            : 'Не подходит'}
                        </span>
                        <span
                          className={`font-bold text-[#1D2A35] ${
                            task.isCodeOptions ? 'font-mono text-[15px]' : ''
                          }`}
                        >
                          {o.label}
                        </span>
                        <span className="text-[#455A69]"> — {o.reason}</span>
                      </li>
                    );
                  })}
                </ul>
              </details>
            )}
          </div>
        )}

        {hintOpen && (
          <div className="mb-5 p-4 rounded-2xl bg-[#F4F8FB] border border-[#CFE0E8] text-[#2A3C49] text-[15.5px] leading-relaxed whitespace-pre-wrap">
            <strong className="text-[#1D2A35]">Подсказка: </strong>
            {task.hint}
          </div>
        )}

        <div className="pt-5 border-t border-[#DCE6EE] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              const nextOpen = !hintOpen;
              setHintOpen(nextOpen);
              if (nextOpen && !hintLoggedForStepRef.current.has(task.id)) {
                hintLoggedForStepRef.current.add(task.id);
                onHintOpen?.(task.id);
              }
            }}
            className="inline-flex items-center gap-1.5 text-[15.5px] font-semibold text-[#3F5361] hover:text-[#1D2A35] cursor-pointer whitespace-nowrap"
          >
            <HelpCircle size={18} />
            <span>{hintOpen ? 'Скрыть подсказку' : 'Показать подсказку'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            {!canAdvance && (
              <span className="text-[14px] font-medium text-[#566875]">
                До 2 попыток — затем откроется разбор
              </span>
            )}
            {canAdvance ? (
              <button
                type="button"
                onClick={handleNext}
                className="frost-btn frost-btn-accent h-12 px-7 rounded-xl text-white font-semibold text-[16.5px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <span>{safeStepIndex === visibleTasks.length - 1 ? 'Готово!' : 'Дальше'}</span>
                  <ArrowRight size={18} />
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="h-12 px-7 rounded-xl bg-[#DCE6EE] text-[#6B7E8C] font-semibold text-[16.5px] inline-flex items-center gap-1.5 cursor-not-allowed whitespace-nowrap"
              >
                <span>{safeStepIndex === visibleTasks.length - 1 ? 'Готово!' : 'Дальше'}</span>
                <ArrowRight size={18} />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  const showCombinedView = Boolean(task?.compactSingleScreen);

  return (
    <div className="relative z-10 max-w-[920px] mx-auto px-6 py-7 md:py-9 animate-card-enter">
      {/* Top calm navigation + Role switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-[16px] font-semibold text-[#3F5361] hover:text-[#1D2A35] cursor-pointer"
        >
          <ArrowLeft size={19} />
          <span>На карту</span>
        </button>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex p-1 rounded-xl bg-white/85 border border-[#CFE0E8] shadow-xs">
            <button
              type="button"
              onClick={() => handleRoleSwitch('coding')}
              className={`h-8 px-3 rounded-lg text-[13.5px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                roleMode === 'coding'
                  ? 'bg-[#04898E] text-white'
                  : 'text-[#4C5F6E] hover:text-[#1D2A35]'
              }`}
            >
              Разработчик (5)
            </button>
            <button
              type="button"
              onClick={() => handleRoleSwitch('design')}
              className={`h-8 px-3 rounded-lg text-[13.5px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                roleMode === 'design'
                  ? 'bg-[#04898E] text-white'
                  : 'text-[#4C5F6E] hover:text-[#1D2A35]'
              }`}
            >
              Дизайнер (7)
            </button>
          </div>

          <div className="text-[14.5px] font-medium text-[#3F5361] tabular-nums whitespace-nowrap">
            <span className="font-bold text-[#026468]">Заряди движок</span>{' '}
            <span aria-hidden="true">·</span> Шаг {safeStepIndex + 1} из {visibleTasks.length}{' '}
            <span aria-hidden="true">·</span> Без оценок
          </div>
        </div>
      </div>

      {/* Interactive garland progress bar */}
      <div className="mb-6 bg-white/85 backdrop-blur-md rounded-2xl border border-white px-5 py-3.5 shadow-[0_6px_24px_rgba(32,62,84,0.06)]">
        <div className="relative flex items-center justify-between gap-1.5 overflow-x-auto pb-1">
          <div
            aria-hidden="true"
            className="hidden sm:block absolute left-6 right-6 top-[18px] h-[2px] bg-[#B8CBD7]"
          />
          {visibleTasks.map((t, i) => {
            const isCurrent = i === safeStepIndex;
            const isPassed =
              chargedIds.includes(t.id) || Boolean(progress.diagnosticAnswers[t.id]?.correct);
            const hasStar = firstTryStarIds.includes(t.id);
            const allPrevPassed = visibleTasks.slice(0, i).every(
              (prev) =>
                chargedIds.includes(prev.id) ||
                Boolean(progress.diagnosticAnswers[prev.id]?.correct)
            );
            const isUnlocked =
              progress.diagnosticCompleted ||
              i <= safeStepIndex ||
              visited.includes(t.id) ||
              allPrevPassed;

            return (
              <button
                key={t.id}
                type="button"
                disabled={!isUnlocked}
                onClick={() => {
                  if (isUnlocked) moveTo(i);
                }}
                aria-label={`Лампочка ${i + 1}: ${t.title}`}
                className={`relative z-10 flex flex-col items-center gap-1 px-2 py-1 rounded-xl transition-transform shrink-0 ${
                  isCurrent
                    ? 'scale-105 bg-[#E9F6F7] cursor-pointer'
                    : isUnlocked
                    ? 'hover:bg-[#F4F8FB] cursor-pointer'
                    : 'opacity-55 cursor-not-allowed'
                }`}
              >
                <div className="relative">
                  <GarlandBulbIcon lit={isPassed} current={isCurrent} />
                  {hasStar && (
                    <Star
                      size={13}
                      className="absolute -top-0.5 -right-1.5 fill-[#F4C914] text-[#B47D00]"
                    />
                  )}
                </div>
                <span
                  className={`text-[11.5px] font-semibold leading-none whitespace-nowrap ${
                    isCurrent
                      ? 'text-[#026468]'
                      : isPassed
                      ? 'text-[#8C6500]'
                      : 'text-[#566875]'
                  }`}
                >
                  {i + 1}. {t.topic.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-2 pt-2 border-t border-[#E6EEF3] flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#566875] tabular-nums">
          <span>
            Лампочек заряжено:{' '}
            <strong className="text-[#1D2A35]">
              {visibleTasks.filter((t) => chargedIds.includes(t.id)).length}
            </strong>{' '}
            из {visibleTasks.length}
          </span>
          {firstTryStarIds.length > 0 && (
            <span className="inline-flex items-center gap-1 text-[#7A5900] font-medium">
              <Star size={12} className="fill-[#F4C914] text-[#B47D00]" />
              <span>С 1-й попытки: {firstTryStarIds.length} (престиж без оценок)</span>
            </span>
          )}
        </div>
      </div>

      {/* Main workspace */}
      <div>
        {showCombinedView ? (
          /* Single combined screen for print() */
          <div
            key={`combined-${task.id}`}
            className="bg-white/95 backdrop-blur-xl rounded-[26px] border border-white p-6 md:p-8 shadow-[0_16px_44px_rgba(32,62,84,0.10)] animate-card-enter space-y-5"
          >
            <div>
              <div className="text-[14.5px] font-semibold text-[#027377] mb-1">
                Быстрый старт <span aria-hidden="true">·</span> {task.topic}
              </div>
              <h1 className="text-[28px] md:text-[34px] font-bold text-[#1D2A35] leading-tight">
                {renderHighlightedTitle(task.title)}
              </h1>
            </div>

            {activeLesson && (
              <p className="text-[18px] leading-[1.6] text-[#1D2A35] font-medium">
                {renderHighlightedText(activeLesson, new Set<string>())}
              </p>
            )}

            <div className="rounded-2xl bg-[#E5F6F7] border border-[#9CD8DB] p-4 md:p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-[14px] font-bold text-[#026468]">{task.keyRule}</div>
                {activeTranslation && (
                  <div className="text-[17px] font-bold text-[#123336]">{activeTranslation}</div>
                )}
              </div>
              <pre className="px-4 py-2.5 rounded-xl bg-white border border-[#BFE6E8] font-mono text-[18px] font-bold text-[#026468]">
                <code>{task.keyCode}</code>
              </pre>
            </div>

            <div className="rounded-2xl border border-[#78C7CB] bg-[#EEF9F9] p-4 md:p-5">
              <div className="text-[15px] font-bold text-[#14373A] mb-3">
                Попробуй запустить <span className="font-mono">print()</span> — результат появится ниже:
              </div>
              {renderSandbox()}
            </div>

              {renderQuestionSection(true)}
            </div>
          ) : phase === 'study' ? (
            /* Phase 1: Concise rule (1 metaphor + visual sticker + Читаем) + Sandbox */
            <div
              key={`study-${task.id}`}
              className="bg-white/95 backdrop-blur-xl rounded-[26px] border border-white p-6 md:p-9 shadow-[0_16px_44px_rgba(32,62,84,0.10)] animate-card-enter"
            >
              <div className="mb-5">
                <div className="text-[15px] font-semibold text-[#027377] mb-1">
                  1. Сначала разберёмся <span aria-hidden="true">·</span> {task.topic}
                </div>
                <h1 className="text-[28px] md:text-[36px] font-bold text-[#1D2A35] leading-tight">
                  {renderHighlightedTitle(task.title)}
                </h1>
              </div>

              <div className="space-y-5">
                {activeLesson && (
                  <p className="text-[18.5px] leading-[1.6] text-[#1D2A35] font-medium">
                    {renderHighlightedText(activeLesson, new Set<string>())}
                  </p>
                )}

                <div className="rounded-2xl bg-[#E5F6F7] border border-[#9CD8DB] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                  <div className="space-y-2.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-[14.5px] font-bold text-[#026468]">
                      <BookmarkCheck size={18} />
                      <span>{task.keyRule || 'Главное правило'}</span>
                    </div>
                    {task.keyCode && (
                      <pre className="inline-block max-w-full overflow-x-auto px-4 py-2.5 rounded-xl bg-white border border-[#BFE6E8] font-mono text-[18px] md:text-[20px] font-bold text-[#026468] leading-snug">
                        <code>{task.keyCode}</code>
                      </pre>
                    )}
                    {activeTranslation && (
                      <div className="text-[17.5px] font-bold text-[#123336] leading-snug">
                        {activeTranslation}
                      </div>
                    )}
                  </div>

                  <RuleVisualSticker task={task} />
                </div>

                <div
                  className={`rounded-2xl border p-5 transition-all duration-200 ${
                    hasTriedCurrentDemo
                      ? 'bg-[#F8FBFD] border-[#CFE0E8]'
                      : 'bg-[#EEF9F9] border-[#78C7CB] shadow-[0_0_0_4px_rgba(6,184,190,0.08)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                    <div className="text-[15.5px] font-bold text-[#14373A]">
                      {hasTriedCurrentDemo
                        ? 'Интерактивный пример'
                        : 'Попробуй пример, чтобы лучше запомнить'}
                    </div>
                    {hasTriedCurrentDemo && (
                      <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#167353]">
                        <CheckCircle2 size={16} />
                        <span>Отлично, ты попробовал!</span>
                      </span>
                    )}
                  </div>
                  {renderSandbox()}
                </div>

                <div className="pt-4 border-t border-[#DCE6EE] flex flex-wrap items-center justify-between gap-3">
                  {safeStepIndex > 0 ? (
                    <button
                      type="button"
                      onClick={() => moveTo(safeStepIndex - 1)}
                      className="h-12 px-5 rounded-xl bg-[#E6EEF3] hover:bg-[#D5E2EA] text-[#1D2A35] font-semibold text-[15.5px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <ArrowLeft size={17} />
                      <span>Предыдущий шаг</span>
                    </button>
                  ) : (
                    <div className="text-[14.5px] text-[#4C5F6E]">
                      Когда прочитаешь — жми к вопросу
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setPhase('quiz')}
                    className="frost-btn frost-btn-accent h-12 px-7 rounded-2xl text-white font-semibold text-[16.5px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <span className="relative z-10 inline-flex items-center gap-2">
                      <span>Всё понятно, к вопросу</span>
                      <ArrowRight size={19} />
                    </span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Phase 2: Quiz */
            <div
              key={`quiz-${task.id}`}
              className={`bg-white/95 backdrop-blur-xl rounded-[26px] border p-6 md:p-9 shadow-[0_16px_44px_rgba(32,62,84,0.10)] animate-card-enter ${
                task.findIncorrect ? 'border-[#E66C6C]/55' : 'border-white'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-[#DCE6EE]">
                <button
                  type="button"
                  onClick={() => setPhase('study')}
                  className="h-10 px-4 rounded-xl bg-[#E5F6F7] hover:bg-[#D3EEF0] border border-[#A5DBDE] text-[#026468] font-semibold text-[15px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <BookOpen size={17} />
                  <span>Вернуться к правилу</span>
                </button>

                <div className="text-[15px] font-semibold text-[#027377]">
                  2. Лёгкая проверка <span aria-hidden="true">·</span> {task.topic}
                </div>
              </div>

              {renderQuestionSection(false)}
            </div>
          )}
      </div>
    </div>
  );
};
