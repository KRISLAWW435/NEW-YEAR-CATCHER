import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BookmarkCheck,
  CheckCircle2,
  ChevronRight,
  Code2,
  Gamepad2,
  HelpCircle,
  Lock,
  Palette,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  Terminal,
  TriangleAlert,
  Wand2,
} from 'lucide-react';
import { LAB_TASKS } from '../data/curriculum';
import {
  AssetRecord,
  FriendlyPythonError,
  ProgressRecord,
  ProjectRecord,
  SaveStatus,
} from '../types';
import { GameEngine, GameEngineSnapshot } from '../services/gameEngine';
import { sharedPythonRuntime } from '../services/pythonRuntime';
import { translatePythonError } from '../services/pythonErrors';
import { autoFixIndentation, lintPythonBeforeRun } from '../services/pythonLint';
import { soundEffects } from '../services/soundEffects';
import { CodeEditor } from './CodeEditor';
import { AnnotatedCodeBlock } from './AnnotatedCodeBlock';
import { GameCanvas } from './GameCanvas';
import { LabStepInteractiveDemo } from './LabStepInteractiveDemo';
import { AnimatedGreenCheck, SuccessCheckBurst } from './SuccessCheckBurst';

interface GameLabProps {
  project: ProjectRecord;
  progress: ProgressRecord;
  assets: AssetRecord[];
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
  onHintOpened: (taskId: string) => void;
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

export const GameLab: React.FC<GameLabProps> = ({
  project,
  progress,
  assets,
  initialTaskId,
  saveStatus,
  onCodeChange,
  onCodeRun,
  onHintOpened,
  onGoAssets,
  onGoAssembly,
  onBackMap,
}) => {
  const initialId = initialTaskId || progress.currentTaskId || LAB_TASKS[0].id;
  const [taskId, setTaskId] = useState(initialId);
  const [labPhase, setLabPhase] = useState<'explain' | 'code'>(() =>
    progress.completedTasks.includes(initialId) ? 'code' : 'explain'
  );
  const [hintOpen, setHintOpen] = useState(false);
  const [exampleInserted, setExampleInserted] = useState(false);
  const [stdout, setStdout] = useState<string[]>([]);
  const [error, setError] = useState<FriendlyPythonError | null>(null);
  const [hadErrorBefore, setHadErrorBefore] = useState(false);
  const [taskFeedback, setTaskFeedback] = useState<{ passed: boolean; text: string } | null>(null);
  const [verifiedForTest, setVerifiedForTest] = useState<boolean>(() =>
    progress.completedTasks.includes(initialId)
  );
  const [rightView, setRightView] = useState<'code' | 'game'>('code');
  const [running, setRunning] = useState(false);
  const [snapshot, setSnapshot] = useState<GameEngineSnapshot | null>(null);
  const [triedDemoMap, setTriedDemoMap] = useState<Record<string, boolean>>({});
  const taskStartedAtRef = useRef<number>(Date.now());

  const engine = useMemo(() => new GameEngine(), []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const taskIndex = Math.max(0, LAB_TASKS.findIndex((t) => t.id === taskId));
  const task = LAB_TASKS[taskIndex];
  const savedTaskCode = project.taskCode[task.id];
  const isUneditedLegacyStarter = Boolean(
    savedTaskCode &&
      savedTaskCode !== task.starterCode &&
      stripPythonComments(savedTaskCode) === stripPythonComments(task.starterCode)
  );
  const currentCode =
    !savedTaskCode || isUneditedLegacyStarter ? task.starterCode : savedTaskCode;
  const isCompleted = progress.completedTasks.includes(task.id);
  const canTestGame = verifiedForTest;

  const coreTasks = useMemo(() => LAB_TASKS.filter((t) => !t.isOptional), []);
  const proTasks = useMemo(() => LAB_TASKS.filter((t) => t.isOptional), []);

  // Quiet live pre-run warning check
  const preWarnings = useMemo(() => lintPythonBeforeRun(currentCode), [currentCode]);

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

  const prevInitialTaskRef = useRef(initialTaskId);
  useEffect(() => {
    if (
      initialTaskId &&
      initialTaskId !== prevInitialTaskRef.current &&
      LAB_TASKS.some((t) => t.id === initialTaskId)
    ) {
      prevInitialTaskRef.current = initialTaskId;
      setTaskId(initialTaskId);
      setLabPhase(progress.completedTasks.includes(initialTaskId) ? 'code' : 'explain');
      setHintOpen(false);
      setExampleInserted(false);
      setError(null);
      setTaskFeedback(null);
      setHadErrorBefore(false);
      setStdout([]);
      setRightView('code');
      setVerifiedForTest(progress.completedTasks.includes(initialTaskId));
      taskStartedAtRef.current = Date.now();
      engine.stopLoop();
      engine.resetWorld();
    }
  }, [initialTaskId, progress.completedTasks, engine]);

  const switchTask = (nextId: string) => {
    soundEffects.stopFeedback();
    setTaskId(nextId);
    setLabPhase(progress.completedTasks.includes(nextId) ? 'code' : 'explain');
    setHintOpen(false);
    setExampleInserted(false);
    setError(null);
    setTaskFeedback(null);
    setHadErrorBefore(false);
    setStdout([]);
    setRightView('code');
    setVerifiedForTest(progress.completedTasks.includes(nextId));
    taskStartedAtRef.current = Date.now();
    engine.stopLoop();
    engine.resetWorld();
  };

  const handleToggleHint = () => {
    if (!hintOpen) onHintOpened(task.id);
    setHintOpen((prev) => !prev);
  };

  const handleInsertExample = () => {
    onHintOpened(task.id);
    onCodeChange(task.id, task.solutionCode);
    setExampleInserted(true);
    setError(null);
    setVerifiedForTest(false);
    setTaskFeedback({
      passed: false,
      text: 'Пример кода подставлен. Прочитай новые строки, чтобы запомнить их, и нажми «Проверить код».',
    });
  };

  const handleAutoIndent = () => {
    const fixed = autoFixIndentation(currentCode);
    onCodeChange(task.id, fixed);
  };

  const handleCodeEdit = (val: string) => {
    onCodeChange(task.id, val);
    setVerifiedForTest(false);
    setTaskFeedback(null);
    setError(null);
  };

  const handleRun = async () => {
    setRunning(true);
    setError(null);
    setTaskFeedback(null);
    const durationSec = Math.max(1, Math.round((Date.now() - taskStartedAtRef.current) / 1000));

    try {
      const res = await sharedPythonRuntime.runGameCode(currentCode, engine);
      setStdout(res.stdout);

      if (!res.ok && res.error) {
        soundEffects.playFeedback('error');
        setError(res.error);
        setHadErrorBefore(true);
        setVerifiedForTest(false);
        setTaskFeedback({ passed: false, text: res.error.friendlyMessage });
        onCodeRun({
          taskId: task.id,
          code: currentCode,
          ok: false,
          passedTask: false,
          errorType: res.error.type,
          errorMessage: res.error.rawMessage,
          fixedAfterError: false,
          hintUsed: hintOpen,
          durationSec,
        });
        return;
      }

      const snap = engine.getSnapshot();
      const validation = task.validate(currentCode, {
        stdout: res.stdout,
        sprites: snap.sprites,
        hasUpdate: res.hasUpdate,
        hudCalls: snap.hudCalls,
        overlapsChecked: snap.overlapsChecked,
        endCalled: snap.ended,
        keysChecked: snap.keysChecked,
        randomUsed: res.randomUsed,
        errorCount: 0,
      });

      setTaskFeedback({ passed: validation.passed, text: validation.feedback });
      if (validation.passed) {
        soundEffects.playFeedback('success');
        setVerifiedForTest(true);
        setHadErrorBefore(false);
      } else {
        soundEffects.playFeedback('error');
        setVerifiedForTest(false);
      }

      onCodeRun({
        taskId: task.id,
        code: currentCode,
        ok: true,
        passedTask: validation.passed,
        fixedAfterError: hadErrorBefore && validation.passed,
        hintUsed: hintOpen,
        durationSec,
      });
    } finally {
      setRunning(false);
    }
  };

  const handleOpenGameTest = async () => {
    if (!canTestGame) return;
    setRightView('game');
    // Re-run cleanly from start right as the canvas mounts
    setTimeout(() => {
      if (canvasRef.current) {
        engine.attachCanvas(canvasRef.current);
      }
      sharedPythonRuntime.runGameCode(currentCode, engine);
    }, 30);
  };

  const handleReset = () => {
    onCodeChange(task.id, task.starterCode);
    setError(null);
    setTaskFeedback(null);
    setHintOpen(false);
    setExampleInserted(false);
    setVerifiedForTest(false);
    setRightView('code');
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
            <span>1. Сначала разберёмся</span>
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
            <span>2. Пишем код</span>
          </button>
        </div>

        <span className="text-[13.5px] text-[#566875]">
          {labPhase === 'explain'
            ? 'Посмотри правило и попробуй на примере'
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
            <div className="text-[15px] font-semibold text-[#027377] mb-1.5">
              {task.isOptional
                ? '1. Сначала разберёмся · PRO-шаг'
                : `1. Сначала разберёмся · Шаг ${task.index} из ${coreTasks.length}`}
            </div>
            <h1 className="text-[30px] md:text-[38px] font-bold text-[#1D2A35] leading-tight">
              {task.title}
            </h1>
          </div>

          <p className="text-[18.5px] md:text-[19.5px] leading-[1.6] text-[#1D2A35] font-medium">
            {task.explainIntro || task.goal}
          </p>

          {/* Highlighted "Запомни" block with word-by-word labels ABOVE every code token */}
          {(task.rememberRule || task.rememberCode || task.rememberAnnotatedLines) && (
            <div className="rounded-2xl bg-[#E5F6F7] border border-[#9CD8DB] p-5 md:p-6 space-y-4">
              <div className="flex items-center gap-2 text-[15px] font-bold text-[#026468]">
                <BookmarkCheck size={20} />
                <span>Запомни</span>
              </div>

              {task.rememberRule && (
                <div className="text-[19px] md:text-[21px] font-bold text-[#123336] leading-snug">
                  {task.rememberRule}
                </div>
              )}

              {task.rememberAnnotatedLines && task.rememberAnnotatedLines.length > 0 ? (
                <AnnotatedCodeBlock lines={task.rememberAnnotatedLines} />
              ) : (
                task.rememberCode && (
                  <pre className="inline-block max-w-full overflow-x-auto px-4 py-3 rounded-xl bg-white border border-[#BFE6E8] font-mono text-[17.5px] md:text-[19px] font-bold text-[#026468] leading-snug">
                    <code>{task.rememberCode}</code>
                  </pre>
                )
              )}

              {task.rememberDetails && task.rememberDetails.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  <div className="text-[14.5px] font-bold text-[#026468]">
                    Разжуём подробно:
                  </div>
                  <div className="grid grid-cols-1 gap-2.5">
                    {task.rememberDetails.map((item) => (
                      <div
                        key={item.token}
                        className="rounded-xl bg-white/95 border border-[#BCE4E6] px-4 py-3 space-y-1"
                      >
                        <div className="font-mono text-[15px] font-bold text-[#026468]">
                          {item.token}
                        </div>
                        <p className="text-[15.5px] leading-relaxed text-[#1D3E42]">
                          {item.text}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {task.rememberTranslation && (
                <div className="pt-2.5 border-t border-[#BCE4E6] text-[17px] md:text-[18px] font-bold text-[#123336] leading-snug">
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

          {/* 1. Large plain-Russian Goal & Purpose */}
          <div className="space-y-2">
            <div className="text-[13.5px] font-bold uppercase tracking-wide text-[#566875]">
              Задача
            </div>
            <p className="text-[17px] leading-[1.55] font-medium text-[#1D2A35]">{task.goal}</p>
            <p className="text-[15px] leading-relaxed text-[#455A69]">
              <strong className="text-[#1D2A35]">Для чего это игре:</strong> {task.why}
            </p>
          </div>

          {/* 2. Step-by-step numbered checklist on what & where to write */}
          {task.writeSteps && task.writeSteps.length > 0 ? (() => {
            const doneCount = task.writeSteps.filter((st) => st.check(currentCode, canTestGame)).length;
            const totalCount = task.writeSteps.length;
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

                {task.whereToWrite && (
                  <div className="text-[14px] leading-snug text-[#153E42] bg-white/75 border border-[#BDE4E7] rounded-xl px-3 py-2">
                    {task.whereToWrite}
                  </div>
                )}

                <ol className="space-y-2">
                  {task.writeSteps.map((step, idx) => {
                    const stepDone = step.check(currentCode, canTestGame);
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

                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="text-[14.5px] font-medium leading-snug">
                            {step.text}
                          </div>
                          {step.codeSnippet && (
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

          {/* 3. Memorize every word with interlinear glosses right beside the editor */}
          <div className="p-4 rounded-2xl bg-[#F4F8FB] border border-[#DCE6EE] space-y-3">
            <div className="text-[14.5px] font-bold text-[#1D2A35]">
              Шпаргалка — что значит каждое слово:
            </div>
            {task.rememberAnnotatedLines && task.rememberAnnotatedLines.length > 0 && (
              <AnnotatedCodeBlock lines={task.rememberAnnotatedLines} compact />
            )}
            <div className="space-y-2">
              {task.commandBreakdown.map((part) => (
                <div
                  key={part.token}
                  className="p-3 rounded-xl bg-white border border-[#E5EDF2] space-y-0.5"
                >
                  <div className="font-mono text-[14.5px] font-bold text-[#026468] break-all">
                    {part.token}
                  </div>
                  <div className="text-[14px] text-[#3D4E5B] leading-snug">{part.meaning}</div>
                </div>
              ))}
            </div>
          </div>

          {/* 4. Helpful beginner hint toggle + optional insert */}
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleToggleHint}
              className="w-full h-11 px-4 rounded-xl bg-[#FEF6D4] hover:bg-[#F8EAA9] border border-[#E8C55A] text-[#5C4400] font-semibold text-[15px] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <HelpCircle size={17} />
              <span>{hintOpen ? 'Скрыть подсказку с кодом' : 'Показать подсказку с кодом'}</span>
            </button>

            {hintOpen && (
              <div className="p-4 rounded-2xl bg-[#FEF9E3] border border-[#E8C55A] text-[#4C3800] space-y-3 animate-pop-subtle">
                <p className="text-[15px] leading-relaxed">{task.hintIdea}</p>

                <div>
                  <div className="text-[13.5px] font-bold mb-1.5">Образец (перепиши сам в редактор):</div>
                  <pre className="whitespace-pre-wrap font-mono text-[14.5px] leading-relaxed bg-white p-3.5 rounded-xl border border-[#E8D284] text-[#1D2A35]">
                    {task.hint}
                  </pre>
                </div>

                <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13.5px] text-[#6B5300]">
                    Лучше напечатать руками — так быстрее запомнишь.
                  </span>
                  {!exampleInserted && (
                    <button
                      type="button"
                      onClick={handleInsertExample}
                      className="h-9 px-3.5 rounded-lg bg-white hover:bg-[#FFFDF5] border border-[#D8B85B] text-[#5C4400] text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Wand2 size={14} />
                      <span>Подставить в редактор</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 5. Bottom next-step button */}
          <div className="pt-3 border-t border-[#E5EDF2] flex items-center justify-between gap-3">
            <span className="text-[13.5px] text-[#566875]">
              {canTestGame
                ? 'Можно проверить игру и идти дальше'
                : 'Сначала напиши и проверь код справа'}
            </span>
            <button
              type="button"
              onClick={handleNext}
              className={`h-11 px-5 rounded-xl font-semibold text-[15px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                isCompleted || verifiedForTest
                  ? 'bg-[#04898E] hover:bg-[#03767A] text-white'
                  : 'bg-[#E5EDF2] hover:bg-[#D7E3EB] text-[#26313B]'
              }`}
            >
              <span>
                {taskIndex === coreTasks.length - 1
                  ? 'Дальше (PRO / сборка)'
                  : taskIndex < LAB_TASKS.length - 1
                  ? 'Следующий шаг'
                  : 'К финалу игры'}
              </span>
              <ChevronRight size={17} />
            </button>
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
                type="button"
                onClick={handleOpenGameTest}
                disabled={!canTestGame}
                title={
                  canTestGame
                    ? 'Запустить игру и проверить изменения'
                    : 'Кнопка откроется после успешной проверки кода'
                }
                className={`h-10 px-4 rounded-lg text-[14.5px] font-semibold inline-flex items-center gap-2 transition-colors ${
                  !canTestGame
                    ? 'text-[#8B9BA8] cursor-not-allowed'
                    : rightView === 'game'
                    ? 'bg-[#04898E] text-white shadow-sm cursor-pointer'
                    : 'bg-[#DDF4ED] text-[#134734] hover:bg-[#CBECE2] cursor-pointer'
                }`}
              >
                {canTestGame ? <Gamepad2 size={16} /> : <Lock size={15} />}
                <span>2. Тест в игре</span>
              </button>
            </div>

            {rightView === 'code' ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoIndent}
                  title="Выровнять отступы в 4 пробела"
                  className="h-10 px-3.5 rounded-xl bg-[#F4F8FB] hover:bg-[#E5EDF2] text-[#26313B] font-semibold text-[13.5px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <AlignLeft size={15} />
                  <span>Отступы</span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  title="Вернуть начальный код шага"
                  className="h-10 px-3.5 rounded-xl bg-[#F4F8FB] hover:bg-[#E5EDF2] text-[#26313B] font-semibold text-[13.5px] inline-flex items-center gap-1.5 cursor-pointer"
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
                className="h-10 px-4 rounded-xl bg-[#F4F8FB] hover:bg-[#E5EDF2] text-[#26313B] font-semibold text-[14px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft size={15} />
                <span>Вернуться к коду</span>
              </button>
            )}
          </div>

          {rightView === 'code' ? (
            <>
              {/* Clean roomy Python editor */}
              <div className="min-h-[400px]">
                <CodeEditor
                  value={currentCode}
                  onChange={handleCodeEdit}
                  errorLine={error?.line ?? preWarnings[0]?.line ?? null}
                  ghostHint={!verifiedForTest ? (task.ghostHint ?? null) : null}
                  ghostIdleMs={10000}
                  writeSlot={
                    !verifiedForTest && task.writeSlotPrompt
                      ? {
                          marker: '# ТВОЙ ШАГ',
                          prompt: task.writeSlotPrompt,
                          fallbackAfter: task.writeSlotFallbackAfter,
                          defaultIndent:
                            task.id === 'task-3' ||
                            task.id === 'task-4' ||
                            task.id === 'task-pro-bonus'
                              ? '        '
                              : '    ',
                        }
                      : null
                  }
                  minHeight="400px"
                />
              </div>

              {!verifiedForTest && task.ghostHint && (
                <div className="text-[13.5px] text-[#566875]">
                  Место для ввода подсвечено бирюзой. Поставь курсор туда и пиши!
                </div>
              )}

              {/* Live pre-run warning guard */}
              {preWarnings.length > 0 && !error && !taskFeedback && (
                <div className="rounded-2xl bg-[#FEF6D4] border border-[#E8C55A] px-4 py-3 text-[14.5px] text-[#5C4400]">
                  <div className="font-bold flex items-center gap-2 mb-0.5">
                    <TriangleAlert size={16} />
                    <span>{preWarnings[0].title}</span>
                  </div>
                  <div className="leading-snug">{preWarnings[0].tip}</div>
                </div>
              )}

              {/* Validation / Error / Success Banner */}
              {taskFeedback && (
                <div
                  className={`relative p-4 md:p-5 rounded-2xl border animate-pop-subtle ${
                    taskFeedback.passed
                      ? 'bg-[#DDF4ED] border-[#25A177]/50 text-[#134734]'
                      : 'bg-[#FCEAEA] border-[#E66C6C]/50 text-[#8A2626]'
                  }`}
                >
                  {taskFeedback.passed && <SuccessCheckBurst triggerKey={`${task.id}-${taskFeedback.text}`} />}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1 flex-1 min-w-[220px]">
                      <div className="font-bold text-[17px] flex items-center gap-2.5">
                        {taskFeedback.passed ? (
                          <AnimatedGreenCheck size={24} />
                        ) : (
                          <TriangleAlert size={19} />
                        )}
                        <span>
                          {taskFeedback.passed
                            ? 'Код сработал отлично!'
                            : 'Нужно немного поправить'}
                        </span>
                      </div>
                      <p className="text-[15.5px] leading-snug">{taskFeedback.text}</p>
                    </div>

                    {taskFeedback.passed && (
                      <button
                        type="button"
                        onClick={handleOpenGameTest}
                        className="frost-btn frost-btn-accent h-12 px-6 rounded-xl text-white font-semibold text-[15.5px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Gamepad2 size={18} className="relative z-10" />
                        <span className="relative z-10">Тест в игре</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Console output / detailed Python error ONLY when present */}
              {(error || stdout.length > 0) && (
                <div className="rounded-2xl bg-[#F4F8FB] border border-[#DCE6EE] p-4 max-h-[160px] overflow-y-auto">
                  <div className="flex items-center justify-between text-[13px] font-semibold text-[#566875] mb-1.5">
                    <span className="inline-flex items-center gap-1.5">
                      <Terminal size={14} />
                      <span>Консоль Python</span>
                    </span>
                    {error?.line && (
                      <span className="text-[#B83A3A] font-bold tabular-nums">
                        Строка {error.line}
                      </span>
                    )}
                  </div>

                  {error ? (
                    <div className="text-[14.5px] space-y-1">
                      <div className="font-bold text-[#B83A3A]">{error.title}</div>
                      <div className="text-[#26313B]">{error.friendlyMessage}</div>
                      <div className="text-[#566875]">{error.tip}</div>
                    </div>
                  ) : (
                    <pre className="font-mono text-[14px] text-[#1E8261] whitespace-pre-wrap leading-relaxed">
                      {stdout.join('\n')}
                    </pre>
                  )}
                </div>
              )}
            </>
          ) : (
            /* Step 2: Spacious Live Game Test View */
            <div className="space-y-4 animate-pop-subtle">
              <div className="p-3.5 rounded-xl bg-[#E9F6F7] border border-[#BDE4E7] flex flex-wrap items-center justify-between gap-2 text-[14.5px] text-[#153E42]">
                <span>
                  Проверь свои изменения в игре: используй стрелки <strong>← →</strong> или кнопки под сценой.
                </span>
                <span className="font-bold tabular-nums">
                  Очки: {snapshot?.score ?? 0} · Жизни: {snapshot?.lives ?? 3}
                </span>
              </div>

              <GameCanvas
                engine={engine}
                canvasRef={canvasRef}
                snapshot={snapshot}
                onRestart={handleOpenGameTest}
              />

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setRightView('code')}
                  className="h-11 px-5 rounded-xl bg-[#F4F8FB] hover:bg-[#E5EDF2] border border-[#D5E0E8] text-[#26313B] font-semibold text-[14.5px] inline-flex items-center gap-2 cursor-pointer"
                >
                  <Code2 size={16} />
                  <span>Доработать код</span>
                </button>

                {taskIndex >= coreTasks.length - 1 ? (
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
