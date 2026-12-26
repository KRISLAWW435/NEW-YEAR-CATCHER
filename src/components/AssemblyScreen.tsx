import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Circle,
  FileArchive,
  Figma,
  Gift,
  Image as ImageIcon,
  Play,
  RefreshCw,
  Snowflake,
  Upload,
  UserRound,
} from 'lucide-react';
import { ASSET_TEMPLATES } from '../data/curriculum';
import { AssetRecord, AssetSlotId, ProjectRecord } from '../types';
import { GameEngine, GameEngineSnapshot } from '../services/gameEngine';
import { sharedPythonRuntime } from '../services/pythonRuntime';
import { normalizeImageToTargetSize } from '../services/imageNormalizeService';
import { importAssetsZip } from '../services/exportService';
import { soundEffects } from '../services/soundEffects';
import { GameCanvas } from './GameCanvas';

interface AssemblyScreenProps {
  project: ProjectRecord;
  assets: AssetRecord[];
  onUpdateAsset?: (asset: AssetRecord) => Promise<void>;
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
  softNote?: string;
  fixTaskId?: string;
  fixLabel?: string;
}

function stripPythonComments(code: string): string {
  return code
    .split('\n')
    .map((line) => {
      let quote: string | null = null;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (quote) {
          if (ch === '\\') i++;
          else if (ch === quote) quote = null;
        } else {
          if (ch === '"' || ch === "'") quote = ch;
          else if (ch === '#') return line.slice(0, i);
        }
      }
      return line;
    })
    .join('\n');
}

const CORE_SLOTS: {
  slotId: AssetSlotId;
  label: string;
  icon: React.ReactNode;
}[] = [
  { slotId: 'background', label: 'Фон', icon: <ImageIcon size={28} /> },
  { slotId: 'player', label: 'Герой', icon: <UserRound size={28} /> },
  { slotId: 'gift', label: 'Подарок', icon: <Gift size={28} /> },
  { slotId: 'hazard', label: 'Льдина', icon: <Snowflake size={28} /> },
];

const FIGMA_EXPORT_SCREENSHOT = 'assets/aistudio/________-20261227-005827_2b30f15a.jpg';
const ACCEPTED_MIME = ['image/png', 'image/webp', 'image/jpeg'];

export const AssemblyScreen: React.FC<AssemblyScreenProps> = ({
  project,
  assets,
  onUpdateAsset,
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
  const [dragSlot, setDragSlot] = useState<AssetSlotId | 'zip' | null>(null);
  const [uploadStatus, setUploadStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [showQuietMenu, setShowQuietMenu] = useState(false);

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

  const applySingleFile = async (slotId: AssetSlotId, file: File) => {
    if (!onUpdateAsset) return;
    if (file.name.toLowerCase().endsWith('.zip')) {
      await applyZipPack(file);
      return;
    }
    if (!ACCEPTED_MIME.includes(file.type)) {
      soundEffects.playFeedback('error');
      setUploadStatus({ ok: false, text: 'Нужен файл PNG, JPG или WebP (или ZIP от дизайнера).' });
      return;
    }
    const slotTpl = ASSET_TEMPLATES.find((t) => t.slotId === slotId);
    if (!slotTpl) return;

    setBusySlot(slotId);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('read_failed'));
        reader.readAsDataURL(file);
      });
      const normalized = await normalizeImageToTargetSize(
        dataUrl,
        slotTpl.targetWidth,
        slotTpl.targetHeight,
        slotTpl.fitMode,
        1,
        0
      );
      const existing = assets.find((a) => a.slotId === slotId);
      await onUpdateAsset({
        id: existing?.id ?? `${slotId}_custom`,
        participantId: existing?.participantId ?? 'local',
        slotId,
        name: slotTpl.title,
        fileName: file.name.replace(/\.[^.]+$/, '') + '.png',
        mimeType: 'image/png',
        dataUrl: normalized.dataUrl,
        isCustom: true,
        origin: 'upload',
        sizeBytes: normalized.sizeBytes,
        width: normalized.width,
        height: normalized.height,
        scale: 1,
        offsetY: 0,
        status: 'in_use',
        warnings: [],
        updatedAt: new Date().toISOString(),
      });
      soundEffects.playFeedback('success');
      setUploadStatus({ ok: true, text: `«${slotTpl.shortTitle || slotTpl.title}» добавлен прямо в игру!` });
    } catch {
      soundEffects.playFeedback('error');
      setUploadStatus({ ok: false, text: 'Не удалось прочитать картинку. Попробуй другой файл.' });
    } finally {
      setBusySlot(null);
    }
  };

  const applyZipPack = async (file: File) => {
    if (!onUpdateAsset) return;
    setBusySlot('zip');
    try {
      const items = await importAssetsZip(file);
      if (items.length === 0) {
        soundEffects.playFeedback('error');
        setUploadStatus({
          ok: false,
          text: 'В архиве не нашлись картинки background, player, gift или hazard.',
        });
        return;
      }
      for (const item of items) {
        const slotTpl = ASSET_TEMPLATES.find((t) => t.slotId === item.slotId);
        if (!slotTpl) continue;
        const normalized = await normalizeImageToTargetSize(
          item.dataUrl,
          slotTpl.targetWidth,
          slotTpl.targetHeight,
          slotTpl.fitMode,
          1,
          0
        );
        const existing = assets.find((a) => a.slotId === item.slotId);
        await onUpdateAsset({
          id: existing?.id ?? `${item.slotId}_custom`,
          participantId: existing?.participantId ?? 'local',
          slotId: item.slotId,
          name: slotTpl.title,
          fileName: item.fileName,
          mimeType: 'image/png',
          dataUrl: normalized.dataUrl,
          isCustom: true,
          origin: 'upload',
          sizeBytes: normalized.sizeBytes,
          width: normalized.width,
          height: normalized.height,
          scale: 1,
          offsetY: 0,
          status: 'in_use',
          warnings: [],
          updatedAt: new Date().toISOString(),
        });
      }
      soundEffects.playFeedback('success');
      setUploadStatus({
        ok: true,
        text: `Готово! Загружено картинок из пакета: ${items.length}. Играй!`,
      });
    } catch {
      soundEffects.playFeedback('error');
      setUploadStatus({ ok: false, text: 'Не удалось открыть ZIP-пакет.' });
    } finally {
      setBusySlot(null);
    }
  };

  const handleUseStandardAssets = async () => {
    if (!onUpdateAsset) return;
    for (const slot of CORE_SLOTS) {
      const slotTpl = ASSET_TEMPLATES.find((t) => t.slotId === slot.slotId);
      if (!slotTpl) continue;
      const existing = assets.find((a) => a.slotId === slot.slotId);
      await onUpdateAsset({
        id: existing?.id ?? `${slot.slotId}_default`,
        participantId: existing?.participantId ?? 'local',
        slotId: slot.slotId,
        name: slotTpl.title,
        fileName: `${slot.slotId}.jpg`,
        mimeType: 'image/jpeg',
        dataUrl: slotTpl.defaultImage,
        isCustom: false,
        origin: 'default',
        sizeBytes: 0,
        width: slotTpl.targetWidth,
        height: slotTpl.targetHeight,
        scale: 1,
        offsetY: 0,
        status: 'default',
        warnings: [],
        updatedAt: new Date().toISOString(),
      });
    }
    setUploadStatus({ ok: true, text: 'Подключены стандартные зимние картинки — можно играть!' });
  };

  const probes = useMemo(() => {
    const cleanCode = stripPythonComments(code);
    const movement = sharedPythonRuntime.probeMovementControls(code);
    const giftRespawn = sharedPythonRuntime.probeGiftRespawns(code, 10);
    const giftOverlap = sharedPythonRuntime.probeGiftOverlapEffects(code);
    const hazard = sharedPythonRuntime.probeHazardCollision(code);
    const uniqueRespawnXs = new Set(giftRespawn.respawnXs);
    return {
      cleanCode,
      movement,
      giftRespawn,
      giftOverlap,
      hazard,
      giftMovesRandomly: giftRespawn.sampled && giftRespawn.didReset && uniqueRespawnXs.size >= 2,
    };
  }, [code]);

  const checks: CheckItem[] = useMemo(() => {
    const sprites = snapshot?.sprites ?? [];
    const { cleanCode, movement, giftOverlap, hazard, giftMovesRandomly } = probes;
    return [
      {
        id: 'player_visible',
        label: 'Персонаж виден на сцене',
        passed: movement.hasPlayer || sprites.some((s) => s.role === 'player'),
        fixTaskId: 'task-1',
        fixLabel: 'Шаг 1 «Движение»',
      },
      {
        id: 'controls_work',
        label: 'Управление влево и вправо двигает героя',
        passed: movement.sampled && movement.movesLeft && movement.movesRight,
        fixTaskId: 'task-1',
        fixLabel: 'Шаг 1 «Движение»',
      },
      {
        id: 'gift_spawns',
        label: 'Подарок падает сверху в случайном месте',
        passed: giftMovesRandomly,
        fixTaskId: 'task-2',
        fixLabel: 'Шаг 2 «Падение»',
      },
      {
        id: 'collision_works',
        label: 'Поимка подарка начисляет очки',
        passed: giftOverlap.sampled && giftOverlap.scoreGrew,
        fixTaskId: 'task-3',
        fixLabel: 'Шаг 3 «Столкновения»',
      },
      {
        id: 'hazard_present',
        label: 'Опасная льдина добавлена на сцену',
        passed: hazard.hasHazard || sprites.some((s) => s.role === 'hazard'),
        fixTaskId: 'task-3',
        fixLabel: 'Шаг 3 «Столкновения»',
      },
      {
        id: 'lives_rule',
        label: 'Жизни отнимаются только от опасной льдины',
        passed: hazard.sampled && hazard.livesDropped && !giftOverlap.livesDropped,
        fixTaskId: 'task-3',
        fixLabel: 'Шаг 3 «Столкновения»',
      },
      {
        id: 'score_hud',
        label: 'Счёт и сердечки выводятся в HUD',
        passed: hazard.hudCalled || (snapshot?.hudCalls ?? 0) > 0 || cleanCode.includes('game.set_hud('),
        fixTaskId: 'task-4',
        fixLabel: 'Шаг 4 «Финал»',
      },
      {
        id: 'game_end',
        label: 'Игра завершается при победе или 0 жизней',
        passed: hazard.syntaxOk && (cleanCode.includes('game.end(') || cleanCode.includes('game.win(')),
        fixTaskId: 'task-4',
        fixLabel: 'Шаг 4 «Финал»',
      },
      {
        id: 'restart_ok',
        label:
          restarts > 0
            ? runError
              ? 'Перезапуск прошёл с ошибкой'
              : 'Перезапуск работает без ошибок'
            : 'Перезапуск ещё не проверялся',
        softNote: restarts === 0 ? 'Нажми «Играть заново» (необязательно)' : undefined,
        passed: restarts > 0 && !runError,
      },
      {
        id: 'assets_ready',
        label: 'Графика подключена (4 главных слота)',
        passed: assets.length >= 4,
      },
    ];
  }, [snapshot, probes, assets, restarts, runError]);

  const passedIds = checks.filter((c) => c.passed).map((c) => c.id);
  const customCoreCount = CORE_SLOTS.filter((s) =>
    assets.find((a) => a.slotId === s.slotId && a.isCustom)
  ).length;
  const allCustomReady = customCoreCount === CORE_SLOTS.length;

  useEffect(() => {
    onUpdatePassedChecks(passedIds);
  }, [passedIds.join(',')]);

  return (
    <div className="relative z-10 max-w-[1240px] mx-auto px-4 md:px-6 py-6 md:py-8 animate-card-enter">
      {/* Top navigation row */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <button
          onClick={onBackMap}
          className="inline-flex items-center gap-2 text-[15px] font-medium text-[#566875] hover:text-[#26313B] cursor-pointer"
        >
          <ArrowLeft size={18} />
          <span>На карту</span>
        </button>
        <div className="text-[14px] font-semibold text-[#566875]">
          Сборка игры
        </div>
      </div>

      {/* Main Single-Action Card: Insert 4 images from designer */}
      <section className="bg-white rounded-[24px] border border-[#D5E0E8] p-6 md:p-7 mb-6 shadow-[0_10px_28px_rgba(38,49,59,0.05)]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h1 className="text-[24px] md:text-[28px] font-bold text-[#1D2A35] leading-tight">
            Вставь 4 картинки, которые тебе передал дизайнер
          </h1>

          <div className="flex flex-wrap items-center gap-2.5">
            {allCustomReady && (
              <span className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-[#DDF4ED] border border-[#2DAD83]/40 text-[#144735] font-bold text-[14px]">
                <CheckCircle2 size={16} />
                <span>Готово, играй!</span>
              </span>
            )}
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragSlot('zip');
              }}
              onDragLeave={() => setDragSlot(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragSlot(null);
                const f = e.dataTransfer.files?.[0];
                if (f) applyZipPack(f);
              }}
              className={`h-9 px-3.5 rounded-xl border text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                dragSlot === 'zip'
                  ? 'bg-[#E5F6F7] border-[#04898E] text-[#026468]'
                  : 'bg-[#F4F8FB] hover:bg-[#E5EDF2] border-[#D5E0E8] text-[#26313B]'
              }`}
            >
              <FileArchive size={15} />
              <span>{busySlot === 'zip' ? 'Открываем пакет…' : 'Или загрузить ZIP-пакет'}</span>
              <input
                type="file"
                accept=".zip"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) applyZipPack(f);
                  e.currentTarget.value = '';
                }}
              />
            </label>
          </div>
        </div>

        {/* 4 big empty/filled drag-drop slots */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {CORE_SLOTS.map((slot) => {
            const current = assets.find((a) => a.slotId === slot.slotId);
            const hasCustom = Boolean(current?.isCustom);
            const isDragging = dragSlot === slot.slotId;
            const isBusy = busySlot === slot.slotId;

            return (
              <label
                key={slot.slotId}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragSlot(slot.slotId);
                }}
                onDragLeave={() => setDragSlot(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragSlot(null);
                  const f = e.dataTransfer.files?.[0];
                  if (f) applySingleFile(slot.slotId, f);
                }}
                className={`relative rounded-[20px] border-2 border-dashed p-5 flex flex-col items-center justify-center text-center gap-3 min-h-[205px] cursor-pointer transition-all ${
                  isDragging
                    ? 'border-[#04898E] bg-[#E5F6F7] scale-[1.01]'
                    : hasCustom
                    ? 'border-[#2DAD83] bg-[#F2FBF7]'
                    : 'border-[#C1D2DF] bg-[#F8FBFD] hover:border-[#04898E] hover:bg-[#F2F9FA]'
                }`}
              >
                {hasCustom && (
                  <div className="absolute top-3 right-3 text-[#1E8261]">
                    <CheckCircle2 size={22} />
                  </div>
                )}

                {hasCustom && current ? (
                  <div className="w-24 h-24 rounded-2xl bg-white border border-[#DCE6EE] overflow-hidden flex items-center justify-center p-1 shadow-xs">
                    <img
                      src={current.dataUrl}
                      alt={slot.label}
                      className={
                        slot.slotId === 'background'
                          ? 'w-full h-full object-cover rounded-xl'
                          : 'w-full h-full object-contain'
                      }
                    />
                  </div>
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-white border border-[#DCE6EE] text-[#6B8090] flex items-center justify-center">
                    {slot.icon}
                  </div>
                )}

                <div>
                  <div className="text-[20px] font-bold text-[#1D2A35]">{slot.label}</div>
                  <div className="text-[13px] font-semibold text-[#04898E] mt-1 inline-flex items-center gap-1">
                    <Upload size={14} />
                    <span>
                      {isBusy
                        ? 'Вставляем…'
                        : hasCustom
                        ? 'Заменить файл'
                        : 'Выбрать файл или перетащить'}
                    </span>
                  </div>
                </div>

                <input
                  type="file"
                  accept="image/png,image/webp,image/jpeg,.zip"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) applySingleFile(slot.slotId, f);
                    e.currentTarget.value = '';
                  }}
                />
              </label>
            );
          })}
        </div>

        {uploadStatus && (
          <div
            className={`mt-4 px-4 py-3 rounded-xl border text-[14px] font-semibold ${
              uploadStatus.ok
                ? 'bg-[#DDF4ED]/80 border-[#2DAD83]/40 text-[#144735]'
                : 'bg-[#FCEAEA] border-[#E66C6C]/45 text-[#8A2626]'
            }`}
          >
            {uploadStatus.text}
          </div>
        )}
      </section>

      {/* Live Game + Visual Figma Export Guide */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch mb-6">
        {/* Left: Playable Game */}
        <div className="lg:col-span-7 bg-white rounded-[22px] border border-[#D5E0E8] p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-[22px] font-bold text-[#1D2A35]">
                {allCustomReady ? 'Готово, играй!' : 'Твоя игра в действии'}
              </h2>
              <button
                onClick={() => startGame(true)}
                className="h-10 px-4 rounded-xl bg-[#04898E] hover:bg-[#03767A] text-white font-semibold text-[14px] inline-flex items-center gap-2 cursor-pointer"
              >
                {restarts > 0 ? <RefreshCw size={15} /> : <Play size={15} />}
                <span>Играть заново</span>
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

          <button
            onClick={onFinish}
            className="frost-btn frost-btn-accent w-full h-13 px-6 rounded-2xl text-white font-semibold text-[16.5px] inline-flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <span className="relative z-10">Завершить проект и скачать</span>
            <ArrowRight size={20} className="relative z-10" />
          </button>
        </div>

        {/* Right: Screenshot Guide — How to Export PNG from Figma */}
        <div className="lg:col-span-5 bg-white rounded-[22px] border border-[#D5E0E8] p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[18px] font-bold text-[#1D2A35] mb-1.5">
              <Figma size={19} className="text-[#04898E]" />
              <span>Как выгрузить картинки из Figma</span>
            </div>
            <p className="text-[14px] text-[#566875] mb-4">
              Если дизайнер прислал ссылку на Figma — выгрузи каждую из 4 картинок как на скриншоте:
            </p>

            <div className="rounded-2xl overflow-hidden border border-[#D5E0E8] bg-[#F4F8FB] mb-4 shadow-xs">
              <img
                src={FIGMA_EXPORT_SCREENSHOT}
                alt="Как выгрузить PNG из Figma: правая панель Export, выбрать 1x и PNG и нажать кнопку Export"
                className="w-full h-auto object-contain"
              />
            </div>

            <ol className="space-y-2 text-[14px] text-[#26313B] list-decimal list-inside">
              <li>Нажми на нужную картинку (слой) в Figma.</li>
              <li>Справа внизу открой блок <strong>Export</strong> (красная рамка на скрине).</li>
              <li>Выбери масштаб <strong>1x</strong> и формат <strong>PNG</strong>.</li>
              <li>Нажми <strong>Export …</strong> и перетащи файл в слот сверху.</li>
            </ol>
          </div>
        </div>
      </div>

      {/* Quiet backup menu (collapsed by default — no clutter on main screen) */}
      <div className="text-center">
        <button
          type="button"
          onClick={() => setShowQuietMenu((v) => !v)}
          className="text-[13.5px] font-semibold text-[#566875] hover:text-[#1D2A35] inline-flex items-center gap-1.5 cursor-pointer py-2"
        >
          <span>Меню и страховка (нет дизайнера · название · проверки {passedIds.length}/{checks.length})</span>
          <ChevronDown
            size={14}
            className={`transition-transform ${showQuietMenu ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {showQuietMenu && (
        <section className="mt-2 bg-white rounded-[22px] border border-[#D5E0E8] p-6 space-y-5 animate-pop-subtle">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex-1">
              <label htmlFor="game-title" className="block text-[13px] font-semibold text-[#566875] mb-1">
                Название игры
              </label>
              <input
                id="game-title"
                type="text"
                value={project.settings.gameTitle}
                onChange={(e) => onRenameGame(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#D5E0E8] bg-[#F9FBFD] text-[16px] font-bold text-[#26313B] focus:bg-white focus:border-[#04898E] outline-none"
              />
            </div>

            {onUpdateAsset && (
              <button
                type="button"
                onClick={handleUseStandardAssets}
                className="h-11 px-4 rounded-xl bg-[#F4F8FB] hover:bg-[#E5EDF2] border border-[#D5E0E8] text-[#26313B] text-[14px] font-semibold cursor-pointer whitespace-nowrap"
              >
                Нет дизайнера? Вернуть стандартные картинки
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-2 border-t border-[#E5EDF2]">
            {checks.map((c) => (
              <div
                key={c.id}
                className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border ${
                  c.passed
                    ? 'bg-[#DDF4ED]/45 border-[#2DAD83]/30'
                    : 'bg-[#F9FBFD] border-[#E5EDF2]'
                }`}
              >
                <div className="flex items-start gap-2.5 text-[14px]">
                  {c.passed ? (
                    <CheckCircle2 size={17} className="text-[#1E8261] shrink-0 mt-0.5" />
                  ) : (
                    <Circle size={17} className="text-[#94A6B2] shrink-0 mt-0.5" />
                  )}
                  <div className="flex flex-col">
                    <span className={c.passed ? 'text-[#164A37] font-medium' : 'text-[#3D4E5B]'}>
                      {c.label}
                    </span>
                    {c.softNote && (
                      <span className="text-[12px] text-[#6B8090] mt-0.5">
                        {c.softNote}
                      </span>
                    )}
                  </div>
                </div>
                {!c.passed && c.fixTaskId && (
                  <button
                    onClick={() => onJumpToTask(c.fixTaskId!)}
                    className="text-[12.5px] font-semibold text-[#04898E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {c.fixLabel}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
