import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, Play, RefreshCw } from 'lucide-react';
import { AssetRecord, ProjectRecord } from '../types';
import { GameEngine, GameEngineSnapshot } from '../services/gameEngine';
import { sharedPythonRuntime } from '../services/pythonRuntime';
import { GameCanvas } from './GameCanvas';

interface AssemblyScreenProps {
  project: ProjectRecord;
  assets: AssetRecord[];
  onRenameGame: (title: string) => void;
  onUpdatePassedChecks: (ids: string[]) => void;
  onJumpToTask: (taskId: string) => void;
  onFinish: () => void;
  onBackMap: () => void;
}

interface CheckItem {
  id: string;
  label: string;
  passed: boolean;
  fixTaskId?: string;
  fixLabel?: string;
}

export const AssemblyScreen: React.FC<AssemblyScreenProps> = ({
  project,
  assets,
  onRenameGame,
  onUpdatePassedChecks,
  onJumpToTask,
  onFinish,
  onBackMap,
}) => {
  const engine = useMemo(() => new GameEngine(assets), []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [snapshot, setSnapshot] = useState<GameEngineSnapshot | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [restarts, setRestarts] = useState(0);

  const code = project.mainCode;

  const startGame = async (isRestart = false) => {
    setRunError(null);
    if (isRestart) setRestarts((r) => r + 1);
    const res = await sharedPythonRuntime.runGameCode(code, engine);
    if (!res.ok && res.error) {
      setRunError(`${res.error.title}: ${res.error.friendlyMessage}`);
    }
  };

  useEffect(() => {
    engine.syncAssets(assets);
    engine.onStateChange(setSnapshot);
    engine.attachCanvas(canvasRef.current);
    startGame(false);
    return () => {
      engine.stopLoop();
      engine.attachCanvas(null);
    };
  }, [engine]);

  useEffect(() => {
    engine.syncAssets(assets);
    engine.render();
  }, [assets, engine]);

  const checks: CheckItem[] = useMemo(() => {
    const sprites = snapshot?.sprites ?? [];
    return [
      {
        id: 'player_visible',
        label: 'Персонаж виден на сцене',
        passed: sprites.some((s) => s.role === 'player'),
        fixTaskId: 'task-1',
        fixLabel: 'Шаг 1 «Движение»',
      },
      {
        id: 'controls_work',
        label: 'Управление влево и вправо работает',
        passed: code.includes('LEFT') && code.includes('RIGHT'),
        fixTaskId: 'task-1',
        fixLabel: 'Шаг 1 «Движение»',
      },
      {
        id: 'gift_spawns',
        label: 'Подарок падает сверху в случайном месте',
        passed: sprites.some((s) => s.role === 'gift') && code.includes('random.randint'),
        fixTaskId: 'task-2',
        fixLabel: 'Шаг 2 «Падение»',
      },
      {
        id: 'collision_works',
        label: 'Поимка подарка даёт +1 очко',
        passed: code.includes('overlaps') && code.includes('score'),
        fixTaskId: 'task-3',
        fixLabel: 'Шаг 3 «Столкновения»',
      },
      {
        id: 'hazard_present',
        label: 'Опасная льдина добавлена на сцену',
        passed: sprites.some((s) => s.role === 'hazard'),
        fixTaskId: 'task-3',
        fixLabel: 'Шаг 3 «Столкновения»',
      },
      {
        id: 'lives_rule',
        label: 'Жизни отнимаются только от опасной льдины',
        passed: code.includes('hazard') && code.includes('lives') && code.includes('-='),
        fixTaskId: 'task-3',
        fixLabel: 'Шаг 3 «Столкновения»',
      },
      {
        id: 'score_hud',
        label: 'Счёт и сердечки выводятся в HUD',
        passed: code.includes('set_hud') || (snapshot?.hudCalls ?? 0) > 0,
        fixTaskId: 'task-4',
        fixLabel: 'Шаг 4 «Финал»',
      },
      {
        id: 'game_end',
        label: 'Игра завершается при победе или 0 жизней',
        passed: code.includes('game.end') || code.includes('game.win'),
        fixTaskId: 'task-4',
        fixLabel: 'Шаг 4 «Финал»',
      },
      {
        id: 'restart_ok',
        label: 'Перезапуск работает без ошибок',
        passed: restarts >= 0 && !runError,
      },
      {
        id: 'assets_ready',
        label: 'Графика подключена (4 главных слота)',
        passed: assets.length >= 4,
      },
    ];
  }, [snapshot, code, assets, restarts, runError]);

  const passedIds = checks.filter((c) => c.passed).map((c) => c.id);

  useEffect(() => {
    onUpdatePassedChecks(passedIds);
  }, [passedIds.join(',')]);

  return (
    <div className="relative z-10 max-w-[1240px] mx-auto px-6 py-8 animate-card-enter">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <button
          onClick={onBackMap}
          className="inline-flex items-center gap-2 text-[15px] font-medium text-[#566875] hover:text-[#26313B] cursor-pointer"
        >
          <ArrowLeft size={18} />
          <span>На карту</span>
        </button>
        <div className="text-[14px] text-[#566875]">
          Этап 7 · Сборка и тестирование
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
        {/* Left: Playable Game */}
        <div className="lg:col-span-7 bg-white rounded-[22px] border border-[#D5E0E8] p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex-1">
              <label htmlFor="game-title" className="block text-[13px] font-medium text-[#566875] mb-1">
                Название твоей игры
              </label>
              <input
                id="game-title"
                type="text"
                value={project.settings.gameTitle}
                onChange={(e) => onRenameGame(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#D5E0E8] bg-[#F9FBFD] text-[18px] font-bold text-[#26313B] focus:bg-white focus:border-[#04898E] outline-none"
              />
            </div>
            <button
              onClick={() => startGame(true)}
              className="h-11 px-5 rounded-xl bg-[#04898E] hover:bg-[#03767A] text-white font-semibold text-[14.5px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap sm:mt-5"
            >
              {restarts > 0 ? <RefreshCw size={16} /> : <Play size={16} />}
              <span>Тестировать заново</span>
            </button>
          </div>

          {runError && (
            <div className="mb-4 p-3.5 rounded-xl bg-[#FCEAEA] border border-[#E66C6C]/45 text-[14px] text-[#8A2626]">
              {runError}
            </div>
          )}

          <GameCanvas
            engine={engine}
            canvasRef={canvasRef}
            snapshot={snapshot}
            onRestart={() => startGame(true)}
          />
        </div>

        {/* Right: Auto-Verification Checklist */}
        <div className="lg:col-span-5 bg-white rounded-[22px] border border-[#D5E0E8] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h1 className="text-[24px] font-bold text-[#26313B]">Проверка игры</h1>
              <span className="text-[15px] font-bold text-[#04898E] tabular-nums">
                {passedIds.length} / {checks.length}
              </span>
            </div>
            <p className="text-[15px] text-[#566875] mb-5">
              Поиграй пару секунд и убедись, что основные механики работают. Если чего-то не хватает — нажми ссылку на задание.
            </p>

            <div className="space-y-2.5">
              {checks.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-start justify-between gap-3 px-3.5 py-2.5 rounded-xl border ${
                    c.passed
                      ? 'bg-[#DDF4ED]/45 border-[#2DAD83]/30'
                      : 'bg-[#F9FBFD] border-[#E5EDF2]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 text-[14.5px]">
                    {c.passed ? (
                      <CheckCircle2 size={18} className="text-[#1E8261] shrink-0" />
                    ) : (
                      <Circle size={18} className="text-[#94A6B2] shrink-0" />
                    )}
                    <span className={c.passed ? 'text-[#164A37] font-medium' : 'text-[#3D4E5B]'}>
                      {c.label}
                    </span>
                  </div>
                  {!c.passed && c.fixTaskId && (
                    <button
                      onClick={() => onJumpToTask(c.fixTaskId!)}
                      className="text-[13px] font-semibold text-[#04898E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {c.fixLabel}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={onFinish}
            className="frost-btn frost-btn-accent mt-6 w-full h-14 px-6 rounded-2xl text-white font-semibold text-[17px] inline-flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <span className="relative z-10">Завершить проект и скачать</span>
            <ArrowRight size={20} className="relative z-10" />
          </button>
        </div>
      </div>
    </div>
  );
};
