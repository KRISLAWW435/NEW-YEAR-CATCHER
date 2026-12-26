import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Code2,
  Download,
  Eye,
  FileArchive,
  Play,
  RefreshCw,
  Ruler,
  Sparkles,
  TriangleAlert,
  Upload,
} from 'lucide-react';
import { ASSET_TEMPLATES, DEFAULT_MAIN_CODE } from '../data/curriculum';
import { AssetRecord, AssetSlotId, ProjectRecord } from '../types';
import { exportAssetsZip, exportSingleAssetPng } from '../services/exportService';
import { normalizeImageToTargetSize } from '../services/imageNormalizeService';
import { GameEngine, GameEngineSnapshot } from '../services/gameEngine';
import { sharedPythonRuntime } from '../services/pythonRuntime';
import { soundEffects } from '../services/soundEffects';
import { GameCanvas } from './GameCanvas';
import { AnimatedGreenCheck, SuccessCheckBurst } from './SuccessCheckBurst';

interface AssetStudioProps {
  assets: AssetRecord[];
  project?: ProjectRecord;
  onUpdateAsset: (asset: AssetRecord) => Promise<void>;
  onMarkStageDone: () => void;
  onBackMap: () => void;
  onOpenLab: () => void;
  onGoAssembly?: () => void;
}

const ACCEPTED_MIME = ['image/png', 'image/webp', 'image/jpeg'];
const MAX_BYTES = 8 * 1024 * 1024; // 8 MB raw input before client-side resize

interface ReadyLibraryItem {
  id: string;
  slotId: AssetSlotId;
  label: string;
  fileName: string;
  src: string;
  removeWhiteBg: boolean;
}

const READY_ASSET_LIBRARY: ReadyLibraryItem[] = [
  {
    id: 'lib-bg-forest',
    slotId: 'background',
    label: 'Зимний лес',
    fileName: 'winter_forest_bg.png',
    src: '/src/assets/images/fallback_winter_bg_1798315143020.jpg',
    removeWhiteBg: false,
  },
  {
    id: 'lib-hero-snowman',
    slotId: 'player',
    label: 'Снеговик',
    fileName: 'hero_snowman.png',
    src: '/src/assets/images/fallback_hero_snowman_1798315143623.jpg',
    removeWhiteBg: true,
  },
  {
    id: 'lib-hero-penguin',
    slotId: 'player',
    label: 'Пингвин',
    fileName: 'hero_penguin.png',
    src: '/src/assets/images/fallback_hero_penguin_1798315144336.jpg',
    removeWhiteBg: true,
  },
  {
    id: 'lib-gift-box',
    slotId: 'gift',
    label: 'Коробка с бантом',
    fileName: 'gift_box.png',
    src: '/src/assets/images/fallback_gift_box_1798315146516.jpg',
    removeWhiteBg: true,
  },
  {
    id: 'lib-gift-bag',
    slotId: 'gift',
    label: 'Мешочек',
    fileName: 'gift_bag.png',
    src: '/src/assets/images/fallback_gift_bag_1798315144496.jpg',
    removeWhiteBg: true,
  },
  {
    id: 'lib-hazard-ice',
    slotId: 'hazard',
    label: 'Ледяная глыба',
    fileName: 'hazard_icicle.png',
    src: '/src/assets/images/fallback_ice_hazard_1798315144842.jpg',
    removeWhiteBg: true,
  },
];

export const AssetStudio: React.FC<AssetStudioProps> = ({
  assets,
  project,
  onUpdateAsset,
  onMarkStageDone,
  onBackMap,
  onOpenLab,
  onGoAssembly,
}) => {
  const [activeSlotId, setActiveSlotId] = useState<AssetSlotId>('player');
  const [previewTab, setPreviewTab] = useState<'artboard' | 'game'>('artboard');
  const [message, setMessage] = useState<{ kind: 'ok' | 'warn'; text: string } | null>(null);
  const [exportingZip, setExportingZip] = useState(false);
  const [downloadingSlot, setDownloadingSlot] = useState<AssetSlotId | null>(null);
  const [processingUpload, setProcessingUpload] = useState(false);
  const [rawDimensions, setRawDimensions] = useState<Record<string, { w: number; h: number }>>({});
  const rawSourcesRef = useRef<Record<string, string>>({});

  // Live game preview engine inside Designer Studio
  const engine = useMemo(() => new GameEngine(assets), []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [snapshot, setSnapshot] = useState<GameEngineSnapshot | null>(null);

  const coreTemplates = useMemo(() => ASSET_TEMPLATES.filter((t) => t.required), []);
  const proTemplates = useMemo(() => ASSET_TEMPLATES.filter((t) => !t.required), []);

  const tplIndex = Math.max(0, ASSET_TEMPLATES.findIndex((t) => t.slotId === activeSlotId));
  const tpl = ASSET_TEMPLATES[tplIndex];
  const asset = assets.find((a) => a.slotId === tpl.slotId);
  const imgSrc = asset?.dataUrl || tpl.defaultImage;

  useEffect(() => {
    engine.syncAssets(assets);
    engine.render();
  }, [assets, engine]);

  useEffect(() => {
    if (previewTab !== 'game') {
      engine.stopLoop();
      return;
    }
    engine.onStateChange(setSnapshot);
    engine.attachCanvas(canvasRef.current);
    const codeToRun = project?.mainCode || DEFAULT_MAIN_CODE;
    sharedPythonRuntime.runGameCode(codeToRun, engine);
    return () => {
      engine.stopLoop();
    };
  }, [previewTab, engine, project?.mainCode]);

  const restartLivePreview = async () => {
    engine.attachCanvas(canvasRef.current);
    await sharedPythonRuntime.runGameCode(project?.mainCode || DEFAULT_MAIN_CODE, engine);
  };

  const applyNormalizedUpload = async (
    slotId: AssetSlotId,
    rawSource: string,
    fileName: string,
    origW: number,
    origH: number,
    scale: number,
    warnings: string[]
  ) => {
    const slotTpl = ASSET_TEMPLATES.find((t) => t.slotId === slotId)!;
    const normalized = await normalizeImageToTargetSize(
      rawSource,
      slotTpl.targetWidth,
      slotTpl.targetHeight,
      slotTpl.fitMode,
      scale,
      0
    );

    const existing = assets.find((a) => a.slotId === slotId);
    const updated: AssetRecord = {
      id: existing?.id ?? `${slotId}_custom`,
      participantId: existing?.participantId ?? 'local',
      slotId,
      name: slotTpl.title,
      fileName: fileName.replace(/\.[^.]+$/, '') + '.png',
      mimeType: 'image/png',
      dataUrl: normalized.dataUrl,
      isCustom: true,
      sizeBytes: normalized.sizeBytes,
      width: normalized.width,
      height: normalized.height,
      scale,
      offsetY: 0,
      status: 'in_use',
      warnings,
      updatedAt: new Date().toISOString(),
    };

    await onUpdateAsset(updated);
    onMarkStageDone();
    setMessage({
      kind: warnings.length > 0 ? 'warn' : 'ok',
      text:
        origW !== slotTpl.targetWidth || origH !== slotTpl.targetHeight
          ? `«${slotTpl.title}» подогнан из ${origW}×${origH} px в точный формат ${slotTpl.targetWidth}×${slotTpl.targetHeight} px и подключён к игре!`
          : `«${slotTpl.title}» (${slotTpl.targetWidth}×${slotTpl.targetHeight} px) подключён к игре!`,
    });
  };

  const handleFileChange = async (slotId: AssetSlotId, file: File | undefined) => {
    if (!file) return;
    if (!ACCEPTED_MIME.includes(file.type)) {
      soundEffects.playFeedback('error');
      setMessage({
        kind: 'warn',
        text: 'Поддерживаются только PNG, WebP и JPG изображения.',
      });
      return;
    }

    setProcessingUpload(true);
    const warnings: string[] = [];
    if (file.size > MAX_BYTES) {
      warnings.push('Исходник большой — мы автоматически сжали его под размер игры.');
    }
    if (slotId !== 'background' && file.type === 'image/jpeg') {
      warnings.push('Загружен JPG (без прозрачности) — для чистого силуэта лучше PNG с прозрачным фоном.');
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const img = new Image();
      img.onload = async () => {
        try {
          rawSourcesRef.current[slotId] = dataUrl;
          setRawDimensions((prev) => ({
            ...prev,
            [slotId]: { w: img.naturalWidth, h: img.naturalHeight },
          }));
          await applyNormalizedUpload(
            slotId,
            dataUrl,
            file.name,
            img.naturalWidth,
            img.naturalHeight,
            1,
            warnings
          );
          soundEffects.playFeedback('success');
        } catch {
          soundEffects.playFeedback('error');
          setMessage({ kind: 'warn', text: 'Не удалось обработать изображение.' });
        } finally {
          setProcessingUpload(false);
        }
      };
      img.onerror = () => {
        soundEffects.playFeedback('error');
        setProcessingUpload(false);
        setMessage({ kind: 'warn', text: 'Не удалось прочитать изображение. Попробуй другой файл.' });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleRestoreDefault = async (slotId: AssetSlotId) => {
    const existing = assets.find((a) => a.slotId === slotId);
    const slotTpl = ASSET_TEMPLATES.find((t) => t.slotId === slotId)!;
    delete rawSourcesRef.current[slotId];
    await onUpdateAsset({
      id: existing?.id ?? `${slotId}_default`,
      participantId: existing?.participantId ?? 'local',
      slotId,
      name: slotTpl.title,
      fileName: `${slotId}.jpg`,
      mimeType: 'image/jpeg',
      dataUrl: slotTpl.defaultImage,
      isCustom: false,
      sizeBytes: 0,
      width: slotTpl.targetWidth,
      height: slotTpl.targetHeight,
      scale: 1,
      offsetY: 0,
      status: slotTpl.required ? 'default' : 'not_created',
      warnings: [],
      updatedAt: new Date().toISOString(),
    });
    setMessage({ kind: 'ok', text: `Возвращена стандартная графика для «${slotTpl.title}».` });
  };

  const handleScaleChange = async (slotId: AssetSlotId, nextScale: number) => {
    const existing = assets.find((a) => a.slotId === slotId);
    if (!existing) return;
    const raw = rawSourcesRef.current[slotId];
    if (raw && existing.isCustom) {
      const dims = rawDimensions[slotId] || { w: existing.width, h: existing.height };
      await applyNormalizedUpload(
        slotId,
        raw,
        existing.fileName,
        dims.w,
        dims.h,
        nextScale,
        existing.warnings
      );
      return;
    }
    await onUpdateAsset({ ...existing, scale: nextScale, updatedAt: new Date().toISOString() });
  };

  const handleDownloadSingle = async (slotTpl: typeof tpl) => {
    setDownloadingSlot(slotTpl.slotId);
    try {
      const targetAsset = assets.find((a) => a.slotId === slotTpl.slotId);
      await exportSingleAssetPng(targetAsset, slotTpl);
    } finally {
      setDownloadingSlot(null);
    }
  };

  const handleDownloadAll = async () => {
    setExportingZip(true);
    try {
      await exportAssetsZip(assets);
    } finally {
      setExportingZip(false);
    }
  };

  const [applyingLibId, setApplyingLibId] = useState<string | null>(null);

  const handleApplyLibraryAsset = async (item: ReadyLibraryItem) => {
    const slotTpl = ASSET_TEMPLATES.find((t) => t.slotId === item.slotId);
    if (!slotTpl) return;
    setApplyingLibId(item.id);
    try {
      const normalized = await normalizeImageToTargetSize(
        item.src,
        slotTpl.targetWidth,
        slotTpl.targetHeight,
        slotTpl.fitMode,
        1,
        0,
        item.removeWhiteBg
      );
      rawSourcesRef.current[item.slotId] = item.src;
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
        sizeBytes: normalized.sizeBytes,
        width: normalized.width,
        height: normalized.height,
        scale: 1,
        offsetY: 0,
        status: 'in_use',
        warnings: [],
        updatedAt: new Date().toISOString(),
      });
      setActiveSlotId(item.slotId);
      onMarkStageDone();
      soundEffects.playFeedback('success');
      setMessage({
        kind: 'ok',
        text: `Готовый PNG «${item.label}» подключён к слоту «${slotTpl.title}» (${slotTpl.targetWidth}×${slotTpl.targetHeight} px)!`,
      });
    } catch {
      soundEffects.playFeedback('error');
      setMessage({ kind: 'warn', text: 'Не удалось применить готовый файл.' });
    } finally {
      setApplyingLibId(null);
    }
  };

  const handleDownloadLibraryPng = async (item: ReadyLibraryItem) => {
    const slotTpl = ASSET_TEMPLATES.find((t) => t.slotId === item.slotId);
    if (!slotTpl) return;
    setApplyingLibId(`dl-${item.id}`);
    try {
      const normalized = await normalizeImageToTargetSize(
        item.src,
        slotTpl.targetWidth,
        slotTpl.targetHeight,
        slotTpl.fitMode,
        1,
        0,
        item.removeWhiteBg
      );
      const a = document.createElement('a');
      a.href = normalized.dataUrl;
      a.download = item.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } finally {
      setApplyingLibId(null);
    }
  };

  const rawDims = rawDimensions[tpl.slotId];

  return (
    <div className="relative z-10 max-w-[1380px] mx-auto px-4 md:px-6 py-5 md:py-6 animate-card-enter">
      {/* Top workspace toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={onBackMap}
            className="h-10 px-3 rounded-xl bg-white border border-[#D5E0E8] hover:bg-[#E5EDF2] text-[#26313B] font-semibold text-[14px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft size={16} />
            <span>Карта</span>
          </button>
          <div className="text-[14px] text-[#566875] flex items-center gap-2">
            <span className="font-semibold text-[#26313B]">Редактор дизайнера</span>
            <span aria-hidden="true">·</span>
            <span>Пошаговая графика и автоподгонка размеров</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={onOpenLab}
            className="h-10 px-3.5 rounded-xl bg-white border border-[#D5E0E8] hover:bg-[#E5EDF2] text-[#26313B] font-semibold text-[13.5px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Code2 size={15} className="text-[#04898E]" />
            <span>К коду игры →</span>
          </button>
          {onGoAssembly && (
            <button
              onClick={onGoAssembly}
              className="h-10 px-3.5 rounded-xl bg-[#FEF6D4] hover:bg-[#F7E9A6] text-[#5C4800] font-semibold text-[13.5px] cursor-pointer whitespace-nowrap"
            >
              Сборка и финал
            </button>
          )}
          <button
            onClick={handleDownloadAll}
            disabled={exportingZip}
            className="frost-btn frost-btn-accent h-10 px-4 rounded-xl font-semibold text-[13.5px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <FileArchive size={16} className="relative z-10" />
            <span className="relative z-10">
              {exportingZip ? 'Собираем ZIP…' : 'Скачать всё (ZIP)'}
            </span>
          </button>
        </div>
      </div>

      {/* Step-by-step Designer Stepper */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-4">
        <span className="text-[12px] font-semibold text-[#566875] pr-1.5 whitespace-nowrap">
          Главные слоты (12 мин):
        </span>
        {coreTemplates.map((t) => {
          const itemAsset = assets.find((a) => a.slotId === t.slotId);
          const done = Boolean(itemAsset?.isCustom);
          const active = t.slotId === activeSlotId;
          return (
            <button
              key={t.slotId}
              type="button"
              onClick={() => {
                setActiveSlotId(t.slotId);
                setMessage(null);
              }}
              className={`h-9 px-3.5 rounded-xl text-[13.5px] font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#04898E] border-[#04898E] text-white'
                  : done
                  ? 'bg-[#DDF4ED] border-[#2DAD83]/40 text-[#164A37]'
                  : 'bg-white border-[#D5E0E8] text-[#3D4E5B] hover:border-[#04898E]'
              }`}
            >
              {done && !active && <CheckCircle2 size={14} />}
              <span className="tabular-nums">{t.stepIndex}.</span>
              <span>{t.title}</span>
            </button>
          );
        })}

        <span className="text-[12px] font-semibold text-[#9E7B00] pl-3 pr-1 whitespace-nowrap">
          PRO:
        </span>
        {proTemplates.map((t) => {
          const itemAsset = assets.find((a) => a.slotId === t.slotId);
          const done = Boolean(itemAsset?.isCustom);
          const active = t.slotId === activeSlotId;
          return (
            <button
              key={t.slotId}
              type="button"
              onClick={() => {
                setActiveSlotId(t.slotId);
                setMessage(null);
              }}
              className={`h-9 px-3 rounded-xl text-[13.5px] font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#26313B] border-[#26313B] text-white'
                  : done
                  ? 'bg-[#FEF6D4] border-[#F4C914]/60 text-[#5C4800]'
                  : 'bg-white/85 border-[#D5E0E8] text-[#566875] hover:border-[#04898E]'
              }`}
            >
              {done && !active && <CheckCircle2 size={13} />}
              <span>{t.title}</span>
            </button>
          );
        })}
      </div>

      {message && (
        <div
          className={`relative mb-4 p-4 rounded-2xl border flex items-center gap-3 text-[15px] font-medium animate-pop-subtle ${
            message.kind === 'ok'
              ? 'bg-[#DDF4ED]/85 border-[#2DAD83]/45 text-[#144735]'
              : 'bg-[#FEF6D4]/90 border-[#F4C914]/60 text-[#5C4800]'
          }`}
        >
          {message.kind === 'ok' && <SuccessCheckBurst triggerKey={`${tpl.slotId}-${message.text}`} />}
          {message.kind === 'ok' ? <AnimatedGreenCheck size={24} /> : <TriangleAlert size={20} />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Two-zone studio layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch mb-6">
        {/* Left: Step-by-step Educational Guide + Upload & Auto-Fit Controls */}
        <section className="lg:col-span-5 bg-white rounded-[22px] border border-[#D5E0E8] p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="text-[13px] font-medium text-[#566875] mb-1">
              {tpl.required
                ? `Шаг ${tpl.stepIndex} из ${coreTemplates.length} · ${tpl.durationLabel}`
                : `${tpl.durationLabel}`}
              <span aria-hidden="true"> · </span>
              <span className="font-mono text-[#026468]">
                {tpl.targetWidth}×{tpl.targetHeight} px
              </span>
            </div>

            <h1 className="text-[26px] font-bold text-[#1D2A35] leading-tight mb-2">
              {tpl.title}
            </h1>
            <p className="text-[15.5px] leading-relaxed text-[#3F5361] mb-4">{tpl.stepGoal}</p>

            {/* Step-by-step creation checklist */}
            <div className="p-4 rounded-2xl bg-[#EEF8F9] border border-[#BDE4E7] mb-4 space-y-2">
              <div className="text-[14px] font-bold text-[#026468]">
                Как создать по шагам:
              </div>
              <ol className="space-y-1.5 text-[14.5px] leading-snug text-[#183B3F] list-decimal list-inside">
                {tpl.stepHowTo.map((line, idx) => (
                  <li key={idx}>{line}</li>
                ))}
              </ol>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F4F8FB] border border-[#E5EDF2] text-[13.5px] text-[#3F5361] space-y-1 mb-4">
              <div>
                <strong className="text-[#1D2A35]">Силуэт:</strong> {tpl.balanceTip}
              </div>
              <div>
                <strong className="text-[#1D2A35]">Контраст:</strong> {tpl.contrastTip}
              </div>
            </div>

            {/* Scale fine-tuning */}
            {asset && (
              <div className="mb-4">
                <div className="flex items-center justify-between text-[13.5px] text-[#455A69] mb-1.5">
                  <span>Размер внутри рамки {tpl.targetWidth}×{tpl.targetHeight}</span>
                  <span className="tabular-nums font-mono font-bold text-[#1D2A35]">
                    {Math.round((asset.scale || 1) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={1.4}
                  step={0.05}
                  value={asset.scale || 1}
                  onChange={(e) => handleScaleChange(tpl.slotId, Number(e.target.value))}
                  className="w-full accent-[#04898E]"
                />
              </div>
            )}

            {asset?.warnings && asset.warnings.length > 0 && (
              <div className="p-3 rounded-xl bg-[#FEF6D4]/80 text-[13.5px] text-[#5C4800] mb-3">
                {asset.warnings[0]}
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-4 border-t border-[#E5EDF2]">
            <div className="flex items-center gap-2">
              <label className="flex-1 h-12 px-4 rounded-xl bg-[#04898E] hover:bg-[#03767A] text-white font-semibold text-[15px] inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap">
                <Upload size={17} />
                <span>
                  {processingUpload
                    ? 'Подгоняем размер…'
                    : asset?.isCustom
                    ? 'Заменить и подогнать'
                    : 'Загрузить (автоподгонка)'}
                </span>
                <input
                  type="file"
                  accept="image/png,image/webp,image/jpeg"
                  className="hidden"
                  onChange={(e) => {
                    handleFileChange(tpl.slotId, e.target.files?.[0]);
                    e.currentTarget.value = '';
                  }}
                />
              </label>

              {asset?.isCustom && (
                <button
                  type="button"
                  onClick={() => handleRestoreDefault(tpl.slotId)}
                  title="Вернуть стандартное изображение"
                  aria-label="Вернуть стандартное изображение"
                  className="h-12 w-12 rounded-xl bg-[#E6EEF3] hover:bg-[#D5E2EA] text-[#1D2A35] flex items-center justify-center cursor-pointer"
                >
                  <RefreshCw size={17} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleDownloadSingle(tpl)}
                disabled={downloadingSlot === tpl.slotId}
                className="flex-1 h-11 px-4 rounded-xl bg-[#E5F6F7] hover:bg-[#D2EFF1] border border-[#9CD8DB] text-[#026468] font-semibold text-[14px] inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Download size={16} />
                <span>
                  {downloadingSlot === tpl.slotId
                    ? 'Готовим PNG…'
                    : `Скачать PNG (${tpl.targetWidth}×${tpl.targetHeight})`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = ASSET_TEMPLATES[(tplIndex + 1) % ASSET_TEMPLATES.length];
                  setActiveSlotId(next.slotId);
                  setMessage(null);
                }}
                className="h-11 px-4 rounded-xl bg-[#F4F8FB] hover:bg-[#E5EDF2] text-[#1D2A35] font-semibold text-[14px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span>Следующий шаг</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </section>

        {/* Right: Artboard Inspector & Live Game Preview */}
        <section className="lg:col-span-7 bg-white rounded-[22px] border border-[#D5E0E8] p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F4F8FB] border border-[#E5EDF2]">
                <button
                  type="button"
                  onClick={() => setPreviewTab('artboard')}
                  className={`h-9 px-3.5 rounded-lg text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    previewTab === 'artboard'
                      ? 'bg-white text-[#1D2A35] shadow-sm'
                      : 'text-[#566875] hover:text-[#1D2A35]'
                  }`}
                >
                  <Ruler size={15} />
                  <span>Холст и размер ({tpl.targetWidth}×{tpl.targetHeight})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab('game')}
                  className={`h-9 px-3.5 rounded-lg text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    previewTab === 'game'
                      ? 'bg-white text-[#1D2A35] shadow-sm'
                      : 'text-[#566875] hover:text-[#1D2A35]'
                  }`}
                >
                  <Eye size={15} />
                  <span>Проверить в игре</span>
                </button>
              </div>

              {previewTab === 'game' && (
                <button
                  type="button"
                  onClick={restartLivePreview}
                  className="h-9 px-3.5 rounded-xl bg-[#E5F6F7] hover:bg-[#D2EFF1] text-[#026468] text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Play size={14} />
                  <span>Перезапустить сцену</span>
                </button>
              )}
            </div>

            {previewTab === 'artboard' ? (
              <div className="space-y-4">
                <div
                  className="relative h-[340px] rounded-2xl border border-dashed border-[#A6BECB] flex items-center justify-center p-6 overflow-hidden"
                  style={{
                    backgroundImage:
                      'linear-gradient(45deg, #F0F5F9 25%, transparent 25%), linear-gradient(-45deg, #F0F5F9 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #F0F5F9 75%), linear-gradient(-45deg, transparent 75%, #F0F5F9 75%)',
                    backgroundSize: '24px 24px',
                    backgroundPosition: '0 0, 0 12px, 12px -12px, -12px 0px',
                    backgroundColor: '#FFFFFF',
                  }}
                >
                  <div
                    className={`relative flex items-center justify-center rounded-xl border-2 border-[#04898E]/60 bg-white/30 shadow-sm overflow-hidden ${
                      tpl.fitMode === 'cover' ? 'w-full max-w-[440px] aspect-[4/3]' : 'w-60 h-60'
                    }`}
                  >
                    <img
                      src={imgSrc}
                      alt={tpl.title}
                      referrerPolicy="no-referrer"
                      className={
                        tpl.fitMode === 'cover'
                          ? 'w-full h-full object-cover'
                          : 'w-full h-full object-contain'
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[13.5px]">
                  <div className="p-3.5 rounded-xl bg-[#F4F8FB] border border-[#E5EDF2]">
                    <div className="text-[#566875] mb-0.5">Нужный размер</div>
                    <div className="font-mono font-bold text-[#1D2A35] tabular-nums">
                      {tpl.targetWidth} × {tpl.targetHeight} px
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F4F8FB] border border-[#E5EDF2]">
                    <div className="text-[#566875] mb-0.5">
                      {rawDims ? 'Было загружено' : 'Текущий размер файла'}
                    </div>
                    <div className="font-mono font-bold text-[#1D2A35] tabular-nums">
                      {rawDims
                        ? `${rawDims.w} × ${rawDims.h} px`
                        : `${asset?.width || tpl.targetWidth} × ${asset?.height || tpl.targetHeight} px`}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#E5F6F7] border border-[#BCE4E6]">
                    <div className="text-[#026468] mb-0.5">Статус</div>
                    <div className="font-semibold text-[#123336]">
                      {asset?.isCustom ? 'Готово к игре и Figma' : 'Стандартный образец'}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <GameCanvas
                  engine={engine}
                  canvasRef={canvasRef}
                  snapshot={snapshot}
                  onRestart={restartLivePreview}
                />
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Ready-made Fallback PNG Library (works offline without AI/Photoroom) */}
      <section className="bg-white rounded-[22px] border border-[#D5E0E8] p-6 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-[20px] font-bold text-[#1D2A35] inline-flex items-center gap-2">
              <Sparkles size={19} className="text-[#04898E]" />
              <span>Готовая библиотека PNG (резерв без ИИ)</span>
            </h2>
            <p className="text-[14.5px] text-[#566875]">
              Если генерация или удаление фона недоступны — выбери готовый фон, героя, подарок или льдину в один клик. Белый фон у спрайтов удаляется автоматически.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {READY_ASSET_LIBRARY.map((item) => {
            const slotTpl = ASSET_TEMPLATES.find((t) => t.slotId === item.slotId)!;
            const currentAsset = assets.find((a) => a.slotId === item.slotId);
            const isSelected = currentAsset?.fileName === item.fileName && currentAsset?.isCustom;
            const isBusy = applyingLibId === item.id;
            const isDownloading = applyingLibId === `dl-${item.id}`;

            return (
              <div
                key={item.id}
                className={`p-3 rounded-2xl border flex flex-col justify-between gap-2.5 transition-colors ${
                  isSelected
                    ? 'border-[#25A177] bg-[#EFFAF5]'
                    : item.slotId === activeSlotId
                    ? 'border-[#04898E]/70 bg-[#F4FBFB]'
                    : 'border-[#E5EDF2] bg-[#F8FBFD]'
                }`}
              >
                <div>
                  <div className="h-24 rounded-xl bg-white border border-[#E5EDF2] flex items-center justify-center p-2 mb-2 overflow-hidden">
                    <img
                      src={item.src}
                      alt={item.label}
                      referrerPolicy="no-referrer"
                      className={
                        slotTpl.fitMode === 'cover'
                          ? 'w-full h-full object-cover rounded-lg'
                          : 'max-h-full max-w-full object-contain'
                      }
                    />
                  </div>
                  <div className="text-[13.5px] font-bold text-[#1D2A35] truncate">{item.label}</div>
                  <div className="text-[11.5px] text-[#566875] flex items-center justify-between gap-1">
                    <span className="truncate">{slotTpl.title}</span>
                    <span className="font-mono tabular-nums shrink-0">
                      {slotTpl.targetWidth}×{slotTpl.targetHeight}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleApplyLibraryAsset(item)}
                    className={`flex-1 h-8 px-2.5 rounded-lg text-[12.5px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                      isSelected
                        ? 'bg-[#DDF4ED] text-[#134734] border border-[#25A177]/45'
                        : 'bg-[#04898E] hover:bg-[#03767A] text-white'
                    }`}
                  >
                    {isSelected && <CheckCircle2 size={13} />}
                    <span>{isBusy ? '…' : isSelected ? 'В игре' : 'Выбрать'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isDownloading}
                    onClick={() => handleDownloadLibraryPng(item)}
                    title={`Скачать ${item.fileName}`}
                    aria-label={`Скачать ${item.fileName}`}
                    className="h-8 w-8 rounded-lg bg-white hover:bg-[#E5F6F7] border border-[#CFE0E8] text-[#026468] inline-flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Download size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Individual PNG Downloads for Figma Import */}
      <section className="bg-white rounded-[22px] border border-[#D5E0E8] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-[20px] font-bold text-[#1D2A35]">
              Файлы для скачивания по одному (для Figma)
            </h2>
            <p className="text-[14.5px] text-[#566875]">
              Каждый файл выгружается в формате PNG уже с точными игровыми размерами — просто перетащи их в проект Figma.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadAll}
            disabled={exportingZip}
            className="h-10 px-4 rounded-xl bg-[#F4F8FB] hover:bg-[#E5EDF2] border border-[#D5E0E8] text-[#1D2A35] font-semibold text-[14px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <FileArchive size={16} />
            <span>Скачать все вместе (ZIP)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {ASSET_TEMPLATES.map((itemTpl) => {
            const itemAsset = assets.find((a) => a.slotId === itemTpl.slotId);
            const thumb = itemAsset?.dataUrl || itemTpl.defaultImage;
            const isBusy = downloadingSlot === itemTpl.slotId;

            return (
              <div
                key={itemTpl.slotId}
                className={`p-3.5 rounded-2xl border flex flex-col justify-between gap-3 ${
                  itemTpl.slotId === activeSlotId
                    ? 'border-[#04898E] bg-[#F5FBFB]'
                    : 'border-[#E5EDF2] bg-[#F8FBFD]'
                }`}
              >
                <div>
                  <div
                    onClick={() => setActiveSlotId(itemTpl.slotId)}
                    className="h-24 rounded-xl bg-white border border-[#E5EDF2] flex items-center justify-center p-2 mb-2.5 cursor-pointer overflow-hidden"
                  >
                    <img
                      src={thumb}
                      alt={itemTpl.title}
                      referrerPolicy="no-referrer"
                      className={
                        itemTpl.fitMode === 'cover'
                          ? 'w-full h-full object-cover rounded-lg'
                          : 'max-h-full max-w-full object-contain'
                      }
                    />
                  </div>
                  <div className="text-[14px] font-bold text-[#1D2A35] truncate">
                    {itemTpl.title}
                  </div>
                  <div className="text-[12.5px] font-mono text-[#566875] tabular-nums">
                    {itemTpl.targetWidth}×{itemTpl.targetHeight} px
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDownloadSingle(itemTpl)}
                  disabled={isBusy}
                  className="w-full h-9 px-3 rounded-xl bg-white hover:bg-[#E5F6F7] border border-[#CFE0E8] text-[#026468] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download size={14} />
                  <span>{isBusy ? 'Скачиваем…' : 'Скачать PNG'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
