import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  BookOpen,
  Check,
  CheckCircle2,
  Gift,
  Heart,
  HelpCircle,
  Play,
  RotateCcw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { DIAGNOSTIC_TASKS } from '../data/curriculum';
import { DiagnosticAnswer, FriendlyPythonError, ProgressRecord } from '../types';
import { sharedPythonRuntime } from '../services/pythonRuntime';
import { soundEffects } from '../services/soundEffects';
import { CodeEditor } from './CodeEditor';
import { AnnotatedCodeBlock } from './AnnotatedCodeBlock';
import { AnimatedGreenCheck, SuccessCheckBurst } from './SuccessCheckBurst';

interface DiagnosticScreenProps {
  progress: ProgressRecord;
  onAnswer: (answer: DiagnosticAnswer) => void;
  onComplete: () => void;
  onBack: () => void;
}

type StepPhase = 'study' | 'quiz';

const KEY_TOKEN_REGEX =
  /(print\(\)|\+=|-=|(?<![+-])=(?![=])|Переменная|4 пробела|Tab|score|lives|\bif\b|«:»|(?<=\s):(?=\s|$))/g;

function renderHighlightedText(text: string, seen?: Set<string>): React.ReactNode {
  const parts = text.split(KEY_TOKEN_REGEX);
  const isKeyWord = (p: string) =>
    p === 'Переменная' ||
    p === '=' ||
    p === '+=' ||
    p === '-=' ||
    p === 'if' ||
    p === ':' ||
    p === '«:»';
  const isCodeTerm = (p: string) =>
    p === 'print()' || p === 'score' || p === 'lives' || p === '4 пробела' || p === 'Tab';

  return parts.map((part, idx) => {
    if (!part) return null;

    if (isKeyWord(part)) {
      const normalized = part === '«:»' ? ':' : part;
      const isFirst = Boolean(seen && !seen.has(normalized));
      if (isFirst && seen) seen.add(normalized);

      const isMono = part !== 'Переменная';
      if (isFirst) {
        // First mention only: gentle calm color tint + slightly larger
        return (
          <span
            key={idx}
            className={`inline-block px-1.5 py-0.5 mx-0.5 rounded-md bg-[#E1F3F4] text-[#025D61] font-bold text-[1.1em] leading-snug align-baseline ${
              isMono ? 'font-mono' : ''
            }`}
          >
            {part}
          </span>
        );
      }

      // Subsequent mentions: no color box, just slightly larger and bolder
      return (
        <span
          key={idx}
          className={`font-bold text-[1.12em] text-[#142F38] ${isMono ? 'font-mono' : ''}`}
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
        <span key={idx} className="font-mono font-bold text-[1.06em] text-[#1D2A35]">
          {part}
        </span>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderHighlightedTitle(title: string): React.ReactNode {
  const parts = title.split(/(Переменная|\+=|-=|\bif\b)/g);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part === '+=' || part === '-=' || part === 'if') {
      return (
        <span
          key={idx}
          className="font-mono font-extrabold text-[1.08em] text-[#026468] mx-0.5"
        >
          {part}
        </span>
      );
    }
    if (part === 'Переменная') {
      return (
        <span key={idx} className="text-[#026468]">
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const LOCKED_CODE_LINES = ['score = 1', 'if score > 0:', '    # пиши тут:'] as const;
const LOCKED_CODE_PREFIX = `${LOCKED_CODE_LINES.join('\n')}\n`;

export const DiagnosticScreen: React.FC<DiagnosticScreenProps> = ({
  progress,
  onAnswer,
  onComplete,
  onBack,
}) => {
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

  // Interactive mini-sandbox states
  const [printText, setPrintText] = useState('С Новым годом!');
  const [printLogs, setPrintLogs] = useState<string[]>(['С Новым годом!']);
  const [boxScore, setBoxScore] = useState(0);
  const [demoScore, setDemoScore] = useState(0);
  const [demoLives, setDemoLives] = useState(3);
  const [lastOp, setLastOp] = useState<string>('score = 0\nlives = 3');
  const [giftPos, setGiftPos] = useState(28);
  const [indentOn, setIndentOn] = useState(true);
  const [indentTestScore, setIndentTestScore] = useState(1);

  const task = DIAGNOSTIC_TASKS[stepIndex];
  const overlapping = giftPos >= 58 && giftPos <= 86;
  const hasTriedCurrentDemo = Boolean(task && demoTried.includes(task.id));
  const canAdvance = Boolean(feedback?.ok);

  // Always bring the student back to the top of the task when changing step, phase, or summary
  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
  }, [stepIndex, phase, showSummary]);

  const markDemoTried = () => {
    if (!task) return;
    setDemoTried((prev) => (prev.includes(task.id) ? prev : [...prev, task.id]));
  };

  const moveTo = (idx: number) => {
    const target = DIAGNOSTIC_TASKS[idx];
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

    // Silently saved for Mentor Desk & ZIP report (no grades shown to the child)
    onAnswer({
      taskId: task.id,
      selectedOption: optId,
      correct: opt.isCorrect,
      attempts: nextAttempts,
      hintUsed: hintOpen,
      answeredAt: new Date().toISOString(),
      topic: task.topic,
    });

    if (opt.isCorrect) {
      soundEffects.playFeedback('success');
      setCheckedWrongIds([]);
      setFeedback({ ok: true, text: task.explanation, output: task.successOutput });
    } else {
      soundEffects.playFeedback('error');
      setCheckedWrongIds([optId]);
      setFeedback({
        ok: false,
        text:
          opt.reason ||
          'Почти! Можно вернуться к правилу и заглянуть в блок «Запомни» — это совсем не страшно.',
      });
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
        text: 'Сначала отметь хотя бы один вариант, который подходит под вопрос.',
      });
      return;
    }

    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    const correctIds = task.options.filter((o) => o.isCorrect).map((o) => o.id);
    const wrongPicked = task.options.filter(
      (o) => selectedOptions.includes(o.id) && !o.isCorrect
    );
    const missedCount = correctIds.filter((id) => !selectedOptions.includes(id)).length;
    const isExact = wrongPicked.length === 0 && missedCount === 0;

    // Silently saved for Mentor Desk & ZIP report (no grades shown to the child)
    onAnswer({
      taskId: task.id,
      selectedOption: selectedOptions.join(','),
      correct: isExact,
      attempts: nextAttempts,
      hintUsed: hintOpen,
      answeredAt: new Date().toISOString(),
      topic: task.topic,
    });

    if (isExact) {
      soundEffects.playFeedback('success');
      setCheckedWrongIds([]);
      setFeedback({ ok: true, text: task.explanation, output: task.successOutput });
    } else if (wrongPicked.length > 0) {
      soundEffects.playFeedback('error');
      setCheckedWrongIds(wrongPicked.map((w) => w.id));
      const firstWrong = wrongPicked[0];
      const extraNote = missedCount > 0 ? ' И проверь остальные пункты — кое-что ещё пропущено.' : '';
      setFeedback({
        ok: false,
        text: `${firstWrong.reason || 'Один из отмеченных вариантов сюда не подходит.'}${extraNote}`,
      });
    } else {
      soundEffects.playFeedback('error');
      setCheckedWrongIds([]);
      setFeedback({
        ok: false,
        text: 'Хорошее начало! Всё, что ты отметил — верно, но есть ещё подходящие варианты. Перечитай остальные строки внимательно.',
      });
    }
  };

  const handleCodeRun = async () => {
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    setCodeError(null);

    const normalizedCode = code.replace(/\t/g, '    ');
    const fullCode = `${LOCKED_CODE_PREFIX}${normalizedCode}`;
    const res = await sharedPythonRuntime.runSnippet(fullCode);

    if (!res.ok && res.error) {
      soundEffects.playFeedback('error');
      const nextErrors = codeErrorsCount + 1;
      setCodeErrorsCount(nextErrors);
      const localLine =
        typeof res.error.line === 'number'
          ? Math.max(1, res.error.line - LOCKED_CODE_LINES.length)
          : undefined;
      setCodeError({ ...res.error, line: localLine });
      setFeedback({
        ok: false,
        text:
          nextErrors >= 5
            ? `${res.error.friendlyMessage} Теперь можно нажать «Подставить шаблон» или вернуться к правилу.`
            : `${res.error.friendlyMessage} Попробуй исправить код и запустить снова.`,
      });
      onAnswer({
        taskId: task.id,
        codeInput: fullCode,
        correct: false,
        attempts: nextAttempts,
        hintUsed: hintOpen,
        answeredAt: new Date().toISOString(),
        topic: task.topic,
      });
      return;
    }

    const printed = res.stdout.join('\n').trim();
    const lines = normalizedCode.split('\n');
    const printLine = lines.find((l) => /^\s*print\(/.test(l));
    const leadingSpaces = printLine ? (printLine.match(/^ */)?.[0].length ?? 0) : 0;
    const hasExactFourSpaces = Boolean(printLine && /^ {4}print\(/.test(printLine));
    const passed = printed.length > 0 && hasExactFourSpaces;

    onAnswer({
      taskId: task.id,
      codeInput: fullCode,
      correct: passed,
      attempts: nextAttempts,
      hintUsed: hintOpen,
      answeredAt: new Date().toISOString(),
      topic: task.topic,
    });

    if (passed) {
      soundEffects.playFeedback('success');
      setFeedback({ ok: true, text: task.explanation, output: printed });
    } else {
      soundEffects.playFeedback('error');
      const nextErrors = codeErrorsCount + 1;
      setCodeErrorsCount(nextErrors);
      const templateHint =
        nextErrors >= 5 ? ' Можешь нажать «Подставить шаблон».' : '';

      if (!printLine) {
        setFeedback({
          ok: false,
          text: `Напиши строку print("Ура!") с 4 пробелами в начале под «# пиши тут:».${templateHint}`,
        });
      } else if (leadingSpaces === 0) {
        setFeedback({
          ok: false,
          text: `Ты забыл отступ! Поставь ровно 4 пробела (или нажми Tab) перед print.${templateHint}`,
          output: printed,
        });
      } else if (leadingSpaces !== 4) {
        setFeedback({
          ok: false,
          text: `Сейчас перед print стоит ${leadingSpaces} пробел(а), а нужно ровно 4 пробела (или клавиша Tab).${templateHint}`,
          output: printed,
        });
      } else {
        setFeedback({
          ok: false,
          text: `Напиши внутри print("Ура!") текст, чтобы он появился на экране.${templateHint}`,
        });
      }
    }
  };

  const handleApplyTemplate = () => {
    setCode(task.templateLine || '    print("Ура!")');
    setCodeError(null);
    setFeedback(null);
    setHintOpen(true);
  };

  const handleNext = () => {
    if (!canAdvance) return;
    if (stepIndex < DIAGNOSTIC_TASKS.length - 1) {
      moveTo(stepIndex + 1);
    } else {
      setShowSummary(true);
    }
  };

  // Warm, crisp, zero-grade completion screen
  if (showSummary) {
    return (
      <div className="relative z-10 max-w-[760px] mx-auto px-6 py-12 animate-card-enter">
        <div className="bg-white/95 backdrop-blur-xl rounded-[26px] border border-white p-8 md:p-11 text-center shadow-[0_16px_44px_rgba(32,62,84,0.10)]">
          <div className="w-18 h-18 rounded-2xl bg-[#DDF4ED] text-[#187456] flex items-center justify-center mx-auto mb-5">
            <Sparkles size={36} />
          </div>
          <h1 className="text-[34px] md:text-[40px] font-bold text-[#1D2A35] leading-tight mb-4 text-balance">
            Молодец! Ты прошёл разогрев
          </h1>
          <p className="text-[18.5px] leading-relaxed text-[#384A58] max-w-xl mx-auto mb-7">
            Теперь ты знаком со всеми 5 кирпичиками кода, из которых мы соберём новогоднюю игру. В лаборатории всегда есть шпаргалка и подсказки.
          </p>

          <div className="bg-[#E5F6F7] border border-[#9CD8DB] rounded-2xl p-6 mb-8 text-left">
            <div className="text-[15px] font-bold text-[#026468] mb-3 inline-flex items-center gap-2">
              <BookmarkCheck size={19} />
              <span>Шпаргалка, которую ты теперь знаешь</span>
            </div>
            <ul className="space-y-2 text-[17px] text-[#163437] font-medium">
              <li>
                <span className="font-mono font-bold text-[#026468]">print("текст")</span> — печатает сообщение на экране
              </li>
              <li>
                <span className="font-mono font-bold text-[#026468]">score = 0</span> — кладёт значение в коробочку
              </li>
              <li>
                <span className="font-mono font-bold text-[#026468]">+= 1</span> и{' '}
                <span className="font-mono font-bold text-[#026468]">-= 1</span> — прибавляет и отнимает
              </li>
              <li>
                <span className="font-mono font-bold text-[#026468]">if условие:</span> — всегда заканчивается двоеточием
              </li>
              <li>
                <span className="font-mono font-bold text-[#026468]">4 пробела (Tab)</span> — ставит команду внутрь if
              </li>
            </ul>
          </div>

          <button
            onClick={onComplete}
            className="frost-btn frost-btn-accent h-14 px-9 rounded-2xl text-white font-semibold text-[18px] inline-flex items-center gap-2.5 cursor-pointer"
          >
            <span className="relative z-10">Выбрать роль: код или дизайн</span>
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
          <div className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <input
                type="text"
                value={printText}
                onChange={(e) => {
                  setPrintText(e.target.value);
                  markDemoTried();
                }}
                maxLength={36}
                placeholder="Напиши фразу…"
                className="flex-1 min-w-[200px] h-12 px-4 rounded-xl bg-white border border-[#C6D5E0] text-[16.5px] font-medium text-[#1D2A35] outline-none focus:border-[#04898E]"
              />
              <button
                type="button"
                onClick={() => {
                  const phrase = printText.trim() || 'Привет!';
                  setPrintLogs((prev) => [...prev.slice(-2), phrase]);
                  markDemoTried();
                }}
                className="h-12 px-5 rounded-xl bg-[#04898E] hover:bg-[#03767A] text-white font-semibold text-[15.5px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Play size={16} />
                <span>Запустить print()</span>
              </button>
            </div>

            <pre className="p-4 rounded-xl bg-white border border-[#CFE0E8] font-mono text-[17px] leading-relaxed text-[#1D2A35] overflow-x-auto">
              <code>
                <span className="font-bold text-[#1D2A35]">print(</span>
                <span className="px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#7A4F00] font-bold">
                  &quot;{printText.trim() || 'Привет!'}&quot;
                </span>
                <span className="font-bold text-[#1D2A35]">)</span>
              </code>
            </pre>

            <div className="text-[17px] font-medium text-[#2A3C49]">
              Читаем: «Напечатай <span className="font-bold text-[#1D2A35]">«{printText.trim() || 'Привет!'}»</span>».
            </div>

            <div className="p-4 rounded-xl bg-[#1F2E3A] text-[#ECF6F8] font-mono text-[16px] space-y-1">
              <div className="text-[13px] text-[#9BB0C0] font-sans mb-1">
                Экран вывода (консоль)
              </div>
              {printLogs.map((line, i) => (
                <div key={i} className="leading-snug font-medium">
                  {line}
                </div>
              ))}
            </div>
          </div>
        );

      case 'variable':
        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-2xl bg-white border border-[#CFE0E8]">
              <div>
                <div className="text-[14.5px] text-[#4C5F6E] mb-0.5">Коробочка с наклейкой</div>
                <div className="font-mono text-[20px] font-bold text-[#1D2A35]">score</div>
              </div>
              <div className="text-[42px] font-extrabold font-mono text-[#027377] tabular-nums leading-none">
                {boxScore}
              </div>
              <div className="flex flex-wrap gap-2">
                {[0, 10, 50].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setBoxScore(val);
                      markDemoTried();
                    }}
                    className={`h-11 px-4 rounded-xl font-mono text-[16px] font-bold cursor-pointer transition-colors ${
                      boxScore === val
                        ? 'bg-[#1D2A35] text-white'
                        : 'bg-[#F4F8FB] border border-[#C6D5E0] text-[#1D2A35] hover:border-[#04898E]'
                    }`}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>

            <pre className="p-4 rounded-xl bg-white border border-[#CFE0E8] font-mono text-[17px] leading-relaxed text-[#1D2A35]">
              <code>
                <span className="px-1.5 py-0.5 rounded bg-[#E1F4F5] text-[#026468] font-bold">
                  score
                </span>{' '}
                = <span className="font-bold text-[#7A4F00]">{boxScore}</span>
              </code>
            </pre>
            <div className="text-[17px] font-medium text-[#2A3C49]">
              Читаем: «В <span className="font-mono font-bold text-[#1D2A35]">score</span> положили <span className="font-mono font-bold text-[#1D2A35]">{boxScore}</span>».
            </div>
          </div>
        );

      case 'plusminus':
        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-2xl bg-white border border-[#CFE0E8]">
              <div className="flex items-center gap-7">
                <div>
                  <div className="text-[14px] text-[#4C5F6E]">Очки (score)</div>
                  <div className="text-[34px] font-extrabold font-mono text-[#027377] tabular-nums leading-tight">
                    {demoScore}
                  </div>
                </div>
                <div>
                  <div className="text-[14px] text-[#4C5F6E]">Жизни (lives)</div>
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
                    setDemoScore((s) => s + 1);
                    setLastOp('score += 1   # прибавили 1 очко');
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
                    setDemoLives((l) => Math.max(0, l - 1));
                    setLastOp('lives -= 1   # отняли 1 жизнь');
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
                    setLastOp('score = 0\nlives = 3');
                    markDemoTried();
                  }}
                  aria-label="Сбросить пример"
                  className="h-11 w-11 rounded-xl bg-[#F4F8FB] border border-[#C6D5E0] hover:bg-[#E6EEF3] text-[#3F5361] flex items-center justify-center cursor-pointer"
                >
                  <RotateCcw size={16} />
                </button>
              </div>
            </div>

            <pre className="p-4 rounded-xl bg-white border border-[#CFE0E8] font-mono text-[17px] leading-relaxed text-[#1D2A35]">
              <code className="font-semibold">{lastOp}</code>
            </pre>
            <div className="text-[17px] font-medium text-[#2A3C49]">
              Читаем:{' '}
              {lastOp.startsWith('score +=')
                ? '«Прибавь 1 к score».'
                : lastOp.startsWith('lives -=')
                ? '«Отними 1 от lives».'
                : '«В score положи 0, а в lives — 3».'}
            </div>
          </div>
        );

      case 'if_colon':
        return (
          <div className="space-y-4">
            <div className="p-5 rounded-2xl bg-white border border-[#CFE0E8]">
              <div className="relative h-32 rounded-xl bg-[#F4F8FB] border border-[#CFE0E8] overflow-hidden mb-4">
                <div
                  className="w-12 h-12 rounded-xl bg-[#04989E] text-white flex items-center justify-center font-bold text-[13.5px] absolute left-1/2 -translate-x-1/2 transition-all duration-150"
                  style={{ top: `${giftPos}%` }}
                >
                  gift
                </div>
                <div className="w-28 h-8 rounded-lg bg-[#1D2A35] text-white text-[13.5px] font-semibold flex items-center justify-center absolute left-1/2 -translate-x-1/2 bottom-2">
                  player
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label
                  htmlFor="warmup-gift-slider"
                  className="text-[15.5px] font-semibold text-[#2A3C49] whitespace-nowrap"
                >
                  Подвинь подарок: {giftPos}%
                </label>
                <input
                  id="warmup-gift-slider"
                  type="range"
                  min={8}
                  max={86}
                  value={giftPos}
                  onChange={(e) => {
                    setGiftPos(Number(e.target.value));
                    markDemoTried();
                  }}
                  className="flex-1 min-w-[130px] accent-[#04898E]"
                />
                <span
                  className={`text-[15px] font-bold whitespace-nowrap ${
                    overlapping ? 'text-[#167353]' : 'text-[#4C5F6E]'
                  }`}
                >
                  {overlapping ? '✓ Коснулись!' : 'Ещё летит'}
                </span>
              </div>
            </div>

            <pre className="p-4 rounded-xl bg-white border border-[#CFE0E8] font-mono text-[18px] leading-relaxed text-[#1D2A35]">
              <code>
                <span className="font-extrabold text-[1.12em] text-[#026468]">if</span>{' '}
                game.overlaps(player, gift)
                <span className="font-extrabold text-[1.22em] text-[#026468] ml-0.5">:</span>
                {'\n'}
                {'    '}
                <span className={overlapping ? 'text-[#167353] font-bold' : 'text-[#4C5F6E]'}>
                  score += 1   {overlapping ? '# выполнилось!' : '# ждёт касания'}
                </span>
              </code>
            </pre>
            <div className="text-[17px] font-medium text-[#2A3C49]">
              Читаем: «Если герой (<span className="font-mono font-bold text-[#1D2A35]">player</span>) коснулся подарка (<span className="font-mono font-bold text-[#1D2A35]">gift</span>) — прибавляем <span className="font-mono font-bold text-[1.06em] text-[#1D2A35]">+1</span> очко».
            </div>
          </div>
        );

      case 'indent_code': {
        const isError = !indentOn;
        const willPrint = indentOn && indentTestScore > 0;
        return (
          <div className="space-y-4">
            {/* Two clear, simple controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <div className="text-[15.5px] font-semibold text-[#2A3C49]">
                  1. Сколько очков (<span className="font-mono">score</span>)?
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
                      className={`h-11 rounded-lg text-[16px] font-semibold cursor-pointer transition-colors ${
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
                <div className="text-[15.5px] font-semibold text-[#2A3C49]">
                  2. Отступ перед <span className="font-mono">print</span>:
                </div>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#E6EEF3]">
                  <button
                    type="button"
                    onClick={() => {
                      setIndentOn(true);
                      markDemoTried();
                    }}
                    className={`h-11 rounded-lg text-[16px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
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
                    className={`h-11 rounded-lg text-[16px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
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

            {/* Single unified panel: big code + short plain-Russian meaning side-by-side */}
            <div className="p-5 rounded-2xl bg-white border border-[#CFE0E8] space-y-3 overflow-x-auto">
              <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] items-baseline gap-x-5 gap-y-0.5">
                <div className="font-mono text-[20px] font-semibold text-[#1D2A35]">
                  score = <span className="font-extrabold text-[#026468]">{indentTestScore}</span>
                </div>
                <div className="text-[17px] text-[#3F5361]">
                  ← в очках сейчас <span className="font-bold text-[#1D2A35]">{indentTestScore}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] items-baseline gap-x-5 gap-y-0.5">
                <div className="font-mono text-[20px] font-semibold text-[#1D2A35]">
                  <span className="font-extrabold text-[#026468]">if</span> score &gt; 0
                  <span className="font-extrabold text-[#026468]">:</span>
                </div>
                <div
                  className={`text-[17px] font-semibold ${
                    indentTestScore > 0 ? 'text-[#146548]' : 'text-[#566875]'
                  }`}
                >
                  ← {indentTestScore > 0 ? 'если больше 0 — правда!' : 'если больше 0 — ложь'}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] items-center gap-x-5 gap-y-1">
                {indentOn ? (
                  <>
                    <div className="flex items-center font-mono text-[20px]">
                      <span className="inline-block px-2.5 py-0.5 mr-2.5 rounded-lg bg-[#DDF4ED] text-[#146548] text-[14.5px] font-sans font-bold whitespace-nowrap">
                        4 пробела →
                      </span>
                      <span className="font-semibold text-[#1D2A35]">print(&quot;Ура!&quot;)</span>
                    </div>
                    <div className="text-[17px] font-medium text-[#146548]">
                      ← внутри <span className="font-mono font-bold">if</span>:{' '}
                      {willPrint ? 'напечатает «Ура!»' : 'пропустит'}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="font-mono text-[20px] font-semibold text-[#8A5A00]">
                      print(&quot;Ура!&quot;)
                    </div>
                    <div className="text-[17px] font-semibold text-[#8A5A00]">
                      ← нет отступа — Python запутается
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Big, clean console result */}
            <div className="p-5 rounded-2xl bg-[#1F2E3A] text-[#ECF6F8] space-y-1">
              <div className="text-[14.5px] text-[#9BB0C0]">На экране</div>
              {isError ? (
                <>
                  <div className="font-mono text-[20px] font-bold text-[#FCD34D]">
                    Ошибка отступа
                  </div>
                  <div className="text-[16.5px] text-[#DCE8EF]">
                    Нужны 4 пробела после <span className="font-mono font-semibold">if</span>.
                  </div>
                </>
              ) : willPrint ? (
                <>
                  <div className="font-mono text-[24px] font-bold text-[#6EE7B7]">Ура!</div>
                  <div className="text-[16.5px] text-[#DCE8EF]">
                    Условие правда — строка сработала.
                  </div>
                </>
              ) : (
                <>
                  <div className="font-mono text-[20px] italic text-[#A9BCC8]">(пусто)</div>
                  <div className="text-[16.5px] text-[#DCE8EF]">
                    Условие ложно — строка пропустилась.
                  </div>
                </>
              )}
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

  return (
    <div className="relative z-10 max-w-[880px] mx-auto px-6 py-7 md:py-9 animate-card-enter">
      {/* Top calm navigation */}
      <div className="flex items-center justify-between gap-4 mb-5">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-[16px] font-semibold text-[#3F5361] hover:text-[#1D2A35] cursor-pointer"
        >
          <ArrowLeft size={19} />
          <span>На карту</span>
        </button>
        <div className="text-[15px] font-medium text-[#3F5361] tabular-nums">
          Шаг {task.index} из {DIAGNOSTIC_TASKS.length} <span aria-hidden="true">·</span>{' '}
          {phase === 'study' ? 'Разбираем тему' : 'Отвечаем на вопрос'}{' '}
          <span aria-hidden="true">·</span> Без оценок
        </div>
      </div>

      {/* Dynamic neutral progress bar (no grading colors) */}
      <div
        className="grid gap-2.5 mb-6"
        style={{ gridTemplateColumns: `repeat(${DIAGNOSTIC_TASKS.length}, minmax(0, 1fr))` }}
      >
        {DIAGNOSTIC_TASKS.map((t, i) => {
          const isCurrent = i === stepIndex;
          const isPassed = isCurrent ? canAdvance : Boolean(progress.diagnosticAnswers[t.id]?.correct);
          const allPrevPassed = DIAGNOSTIC_TASKS.slice(0, i).every((prev) =>
            prev.id === task.id ? canAdvance : Boolean(progress.diagnosticAnswers[prev.id]?.correct)
          );
          const isUnlocked = progress.diagnosticCompleted || i <= stepIndex || allPrevPassed;
          return (
            <button
              key={t.id}
              type="button"
              disabled={!isUnlocked}
              onClick={() => {
                if (isUnlocked) moveTo(i);
              }}
              aria-label={`Шаг ${t.index}: ${t.title}`}
              className={`h-3 rounded-full transition-colors ${
                isCurrent
                  ? 'bg-[#04898E] cursor-pointer'
                  : isPassed
                  ? 'bg-[#8FD2CE] cursor-pointer'
                  : visited.includes(t.id)
                  ? 'bg-[#B9E2DF] cursor-pointer'
                  : isUnlocked
                  ? 'bg-white/90 border border-[#9CD8DB] cursor-pointer'
                  : 'bg-white/60 border border-[#DCE6EE] cursor-not-allowed opacity-70'
              }`}
            />
          );
        })}
      </div>

      {/* Single-focus Two-Phase Card: study first -> question only after clicking "Всё понятно" */}
      {phase === 'study' ? (
        <div
          key={`study-${task.id}`}
          className="bg-white/95 backdrop-blur-xl rounded-[26px] border border-white p-6 md:p-9 shadow-[0_16px_44px_rgba(32,62,84,0.10)] animate-card-enter"
        >
          <div className="mb-6">
            <div className="text-[15px] font-semibold text-[#027377] mb-1.5">
              1. Сначала разберёмся <span aria-hidden="true">·</span> {task.topic}
            </div>
            <h1 className="text-[32px] md:text-[40px] font-bold text-[#1D2A35] leading-tight">
              {renderHighlightedTitle(task.title)}
            </h1>
          </div>

          <div className="space-y-6">
            {(() => {
              const seenTokens = new Set<string>();
              return (
                <>
                  {task.lesson && (
                    <p className="text-[19px] md:text-[20px] leading-[1.65] text-[#1D2A35] font-medium">
                      {renderHighlightedText(task.lesson, seenTokens)}
                    </p>
                  )}

                  {/* Prominent Highlighted Takeaway Block */}
                  {(task.keyRule || task.keyCode) && (
                    <div className="rounded-2xl bg-[#E5F6F7] border border-[#9CD8DB] p-5 md:p-6 space-y-3.5">
                      <div className="flex items-center gap-2 text-[15px] font-bold text-[#026468]">
                        <BookmarkCheck size={20} />
                        <span>Запомни</span>
                      </div>
                      {task.keyRule && (
                        <div className="text-[20px] md:text-[22px] font-bold text-[#123336] leading-snug">
                          {renderHighlightedText(task.keyRule)}
                        </div>
                      )}
                      {task.keyCodeAnnotatedLines && task.keyCodeAnnotatedLines.length > 0 ? (
                        <AnnotatedCodeBlock lines={task.keyCodeAnnotatedLines} />
                      ) : (
                        task.keyCode && (
                          <pre className="inline-block max-w-full overflow-x-auto px-4 py-3 rounded-xl bg-white border border-[#BFE6E8] font-mono text-[19px] md:text-[21px] font-bold text-[#026468] leading-snug">
                            <code>{task.keyCode}</code>
                          </pre>
                        )
                      )}
                      {task.keyCodeTranslation && (
                        <div className="pt-3 border-t border-[#BCE4E6] space-y-3">
                          <div className="text-[19px] md:text-[20px] font-bold text-[#123336] leading-snug">
                            {task.keyCodeTranslation}
                          </div>
                          {task.keyCodeParts && task.keyCodeParts.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-[17px] leading-snug text-[#1F4447]">
                              {task.keyCodeParts.map((part) => (
                                <div key={part.token} className="flex items-baseline gap-2">
                                  <span className="font-mono font-bold text-[1.06em] text-[#026468] whitespace-nowrap">
                                    {part.token}
                                  </span>
                                  <span>— {part.meaning}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {task.analogy && (
                    <p className="text-[17.5px] leading-[1.6] text-[#455A69]">
                      {renderHighlightedText(task.analogy)}
                    </p>
                  )}
                </>
              );
            })()}

            {/* Softly highlighted interactive sandbox (encourages clicking, never blocks) */}
            <div
              className={`rounded-2xl border p-5 transition-all duration-200 ${
                hasTriedCurrentDemo
                  ? 'bg-[#F8FBFD] border-[#CFE0E8]'
                  : 'bg-[#EEF9F9] border-[#78C7CB] shadow-[0_0_0_4px_rgba(6,184,190,0.09)]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                <div className="text-[15.5px] font-bold text-[#14373A]">
                  {hasTriedCurrentDemo
                    ? 'Интерактивный пример'
                    : 'Попробуй пример, чтобы лучше запомнить'}
                </div>
                {hasTriedCurrentDemo && (
                  <span className="inline-flex items-center gap-1.5 text-[14.5px] font-semibold text-[#167353]">
                    <CheckCircle2 size={16} />
                    <span>Отлично, ты попробовал!</span>
                  </span>
                )}
              </div>
              {renderSandbox()}
            </div>

            <div className="pt-5 border-t border-[#DCE6EE] flex flex-wrap items-center justify-between gap-3">
              {stepIndex > 0 ? (
                <button
                  type="button"
                  onClick={() => moveTo(stepIndex - 1)}
                  className="h-12 px-5 rounded-xl bg-[#E6EEF3] hover:bg-[#D5E2EA] text-[#1D2A35] font-semibold text-[15.5px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft size={17} />
                  <span>Предыдущий шаг</span>
                </button>
              ) : (
                <div className="text-[14.5px] text-[#4C5F6E]">
                  Когда прочитаешь — нажми кнопку справа
                </div>
              )}

              <button
                type="button"
                onClick={() => setPhase('quiz')}
                className="frost-btn frost-btn-accent h-13 px-7 rounded-2xl text-white font-semibold text-[17px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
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
        <div
          key={`quiz-${task.id}`}
          className="bg-white/95 backdrop-blur-xl rounded-[26px] border border-white p-6 md:p-9 shadow-[0_16px_44px_rgba(32,62,84,0.10)] animate-card-enter"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-4 border-b border-[#DCE6EE]">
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

          <div className="text-[14.5px] font-semibold text-[#3F5361] mb-1.5">
            {task.modeLabel || (task.kind === 'code' ? 'Напиши 1 строку кода' : 'Выбери верный ответ')}
          </div>
          <h1 className="text-[25px] md:text-[29px] font-bold leading-snug text-[#1D2A35] mb-6">
            {task.question}
          </h1>

          {task.kind === 'choice' ? (
            <div className="space-y-3 mb-6">
              {task.options?.map((opt) => {
                const isMulti = task.selectionMode === 'multi';
                const isSelected = selectedOptions.includes(opt.id);
                const isWrongMarked = checkedWrongIds.includes(opt.id);
                const isAnsweredOk = Boolean(feedback?.ok);

                let style =
                  'border-[#C6D5E0] bg-white hover:border-[#04898E] hover:bg-[#F5FBFB] text-[#1D2A35]';
                if (isAnsweredOk && opt.isCorrect) {
                  style = 'border-[#25A177] bg-[#DDF4ED] text-[#124533]';
                } else if (isWrongMarked) {
                  style = 'border-[#E0B74F] bg-[#FEF6D4] text-[#5C4400]';
                } else if (isSelected) {
                  style = isMulti
                    ? 'border-[#04898E] bg-[#E5F6F7] text-[#0D383B]'
                    : opt.isCorrect
                    ? 'border-[#25A177] bg-[#DDF4ED] text-[#124533]'
                    : 'border-[#E0B74F] bg-[#FEF6D4] text-[#5C4400]';
                } else if (isAnsweredOk && !opt.isCorrect) {
                  style = 'border-[#DCE6EE] bg-[#F6F9FB] text-[#526573]';
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      isMulti ? handleToggleMulti(opt.id) : handleSingleSelect(opt.id)
                    }
                    className={`w-full text-left px-5 py-4 rounded-2xl border transition-colors cursor-pointer flex items-center gap-3.5 ${style}`}
                  >
                    <span
                      className={`shrink-0 w-6 h-6 flex items-center justify-center border-2 transition-colors ${
                        isMulti ? 'rounded-md' : 'rounded-full'
                      } ${
                        isAnsweredOk && opt.isCorrect
                          ? 'bg-[#25A177] border-[#25A177] text-white'
                          : isWrongMarked
                          ? 'bg-[#E0B74F] border-[#E0B74F] text-white'
                          : isSelected
                          ? 'bg-[#04898E] border-[#04898E] text-white'
                          : 'bg-white border-[#B5C6D4]'
                      }`}
                    >
                      {(isSelected || (isAnsweredOk && opt.isCorrect)) && (
                        isMulti ? <Check size={14} strokeWidth={3} /> : <span className="w-2.5 h-2.5 rounded-full bg-white" />
                      )}
                    </span>
                    <span
                      className={`text-[17.5px] font-semibold leading-snug ${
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
            <div className="space-y-4 mb-6">
              <div className="overflow-hidden rounded-xl border border-[#D5E0E8] bg-white">
                {/* Locked read-only top code (cannot be edited or deleted) */}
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
                      <div className="text-[#7D909D] italic">{'    '}# пиши тут:</div>
                    </div>
                  </div>
                </div>

                {/* Student editable area starting at line 4 with 0 pre-filled spaces */}
                <div className="h-[115px]">
                  <CodeEditor
                    value={code}
                    onChange={(nextCode) => {
                      setCode(nextCode);
                      setFeedback(null);
                    }}
                    errorLine={codeError?.line ?? null}
                    lineNumberOffset={LOCKED_CODE_LINES.length}
                    borderless
                    minHeight="115px"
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
                {codeErrorsCount >= 5 && !feedback?.ok && (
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
                <span>{feedback.ok ? 'Отлично!' : 'Попробуем ещё раз'}</span>
              </div>
              <p className="text-[16.5px] leading-relaxed">{feedback.text}</p>
              {feedback.output !== undefined && feedback.output !== '' && (
                <div className="mt-3 px-4 py-2.5 rounded-xl bg-white/90 font-mono text-[15.5px] font-semibold text-[#1D2A35]">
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
                  <button
                    type="button"
                    onClick={() => setPhase('study')}
                    className="h-10 px-4 rounded-xl bg-white/90 hover:bg-white border border-[#D8B85B] text-[#5C4400] font-semibold text-[14.5px] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <BookOpen size={15} />
                    <span>Посмотреть правило ещё раз</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Post-success calm breakdown of ALL options (both chosen & remaining) */}
          {feedback?.ok &&
            task.kind === 'choice' &&
            task.options?.some((o) => Boolean(o.reason)) && (() => {
              const chosenGroup = task.options!.filter((o) => o.isCorrect && o.reason);
              const otherGroup = task.options!.filter((o) => !o.isCorrect && o.reason);
              return (
                <div className="mb-5 p-5 rounded-2xl bg-[#F4F8FB] border border-[#CFE0E8] space-y-4">
                  {chosenGroup.length > 0 && (
                    <div>
                      <div className="text-[15px] font-bold text-[#1D2A35] mb-2.5">
                        {task.findIncorrect
                          ? 'В чём ошибка в отмеченных вариантах:'
                          : 'Почему верные варианты подходят:'}
                      </div>
                      <ul className="divide-y divide-[#DCE6EE]">
                        {chosenGroup.map((o) => (
                          <li key={o.id} className="py-2.5 first:pt-0 last:pb-0 text-[15px] leading-snug">
                            <span
                              className={`inline-block mr-2 px-2 py-0.5 rounded-md text-[12px] font-bold align-middle ${
                                task.findIncorrect
                                  ? 'bg-[#FCEAEA] text-[#B83A3A]'
                                  : 'bg-[#DDF4ED] text-[#146548]'
                              }`}
                            >
                              {task.findIncorrect ? 'Ошибка' : 'Верно'}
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
                        ))}
                      </ul>
                    </div>
                  )}

                  {otherGroup.length > 0 && (
                    <div className={chosenGroup.length > 0 ? 'pt-3.5 border-t border-[#DCE6EE]' : ''}>
                      <div className="text-[15px] font-bold text-[#1D2A35] mb-2.5">
                        {task.findIncorrect
                          ? 'Почему остальные варианты не нужно было отмечать:'
                          : 'Почему не подходят остальные варианты:'}
                      </div>
                      <ul className="divide-y divide-[#DCE6EE]">
                        {otherGroup.map((o) => (
                          <li key={o.id} className="py-2.5 first:pt-0 last:pb-0 text-[15px] leading-snug">
                            <span
                              className={`inline-block mr-2 px-2 py-0.5 rounded-md text-[12px] font-bold align-middle ${
                                task.findIncorrect
                                  ? 'bg-[#DDF4ED] text-[#146548]'
                                  : 'bg-[#FCEAEA] text-[#B83A3A]'
                              }`}
                            >
                              {task.findIncorrect ? 'Верно' : 'Ошибка'}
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
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })()}

          {hintOpen && (
            <div className="mb-5 p-4 rounded-2xl bg-[#F4F8FB] border border-[#CFE0E8] text-[#2A3C49] text-[16px] leading-relaxed whitespace-pre-wrap">
              <strong className="text-[#1D2A35]">Подсказка: </strong>
              {task.hint}
            </div>
          )}

          <div className="pt-5 border-t border-[#DCE6EE] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setHintOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 text-[15.5px] font-semibold text-[#3F5361] hover:text-[#1D2A35] cursor-pointer whitespace-nowrap"
            >
              <HelpCircle size={18} />
              <span>{hintOpen ? 'Скрыть подсказку' : 'Показать подсказку'}</span>
            </button>

            <div className="flex flex-wrap items-center gap-3">
              {!canAdvance && (
                <span className="text-[14px] font-medium text-[#566875]">
                  Сначала проверь верный ответ
                </span>
              )}
              {canAdvance ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="frost-btn frost-btn-accent h-12 px-7 rounded-xl text-white font-semibold text-[16.5px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <span>{stepIndex === DIAGNOSTIC_TASKS.length - 1 ? 'Готово!' : 'Дальше'}</span>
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
                  <span>{stepIndex === DIAGNOSTIC_TASKS.length - 1 ? 'Готово!' : 'Дальше'}</span>
                  <ArrowRight size={18} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
