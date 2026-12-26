import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileArchive,
  Figma,
  Gift,
  Lock,
  Palette,
  Play,
  RefreshCw,
  Sparkles,
  TriangleAlert,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  ASSET_CONCEPT_GROUPS,
  ASSET_MINI_CHECKS,
  ASSET_SLOT_GRAMMAR,
  ASSET_TEMPLATES,
  DEFAULT_MAIN_CODE,
  DESIGN_IMPLICIT_CHECKS,
  STYLE_ART_MODES,
  STYLE_MOODS,
  STYLE_PALETTES,
} from '../data/curriculum';
import {
  AssetRecord,
  AssetSlotId,
  GameStyleConfig,
  ImplicitCheckDef,
  ImplicitCheckOption,
  LearningEvent,
  ProjectRecord,
} from '../types';
import { exportAssetsZip, exportSingleAssetPng } from '../services/exportService';
import { normalizeImageToTargetSize } from '../services/imageNormalizeService';
import { analyzeSpriteContrast, ContrastCheckResult } from '../services/contrastService';
import { GameEngine, GameEngineSnapshot } from '../services/gameEngine';
import { sharedPythonRuntime } from '../services/pythonRuntime';
import { soundEffects } from '../services/soundEffects';
import { GameCanvas } from './GameCanvas';
import { AnimatedGreenCheck, SuccessCheckBurst } from './SuccessCheckBurst';
import { StoryChoiceCard } from './StoryChoiceCard';

interface AssetStudioProps {
  assets: AssetRecord[];
  project?: ProjectRecord;
  events?: LearningEvent[];
  onUpdateAsset: (asset: AssetRecord) => Promise<void>;
  onUpdateStyle?: (style: GameStyleConfig) => void;
  onSoloContinueWithFullCode?: () => void;
  onMarkStageDone: () => void;
  onLogEvent?: (
    type: LearningEvent['type'],
    taskId?: string,
    payload?: Record<string, string | number | boolean | null>
  ) => void;
  onBackMap: () => void;
  onOpenLab: () => void;
  onGoAssembly?: () => void;
}

type DesignerStepId = 'style' | AssetSlotId;

const ACCEPTED_MIME = ['image/png', 'image/webp', 'image/jpeg'];
const MAX_BYTES = 8 * 1024 * 1024;
const GOOGLE_FLOW_URL = 'https://labs.google/fx/tools/flow';
const PHOTOROOM_URL = 'https://www.photoroom.com/tools/background-remover';
const FIGMA_URL = 'https://www.figma.com/';
const SPRITE_TECH_SUFFIX = 'plain white background, single object, centered, crisp clean edges, no text';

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
    src: 'src/assets/images/fallback_winter_bg_1798315143020.jpg',
    removeWhiteBg: false,
  },
  {
    id: 'lib-hero-snowman',
    slotId: 'player',
    label: 'Снеговик',
    fileName: 'hero_snowman.png',
    src: 'src/assets/images/fallback_hero_snowman_1798315143623.jpg',
    removeWhiteBg: true,
  },
  {
    id: 'lib-hero-penguin',
    slotId: 'player',
    label: 'Пингвин',
    fileName: 'hero_penguin.png',
    src: 'src/assets/images/fallback_hero_penguin_1798315144336.jpg',
    removeWhiteBg: true,
  },
  {
    id: 'lib-gift-box',
    slotId: 'gift',
    label: 'Коробка с бантом',
    fileName: 'gift_box.png',
    src: 'src/assets/images/fallback_gift_box_1798315146516.jpg',
    removeWhiteBg: true,
  },
  {
    id: 'lib-gift-bag',
    slotId: 'gift',
    label: 'Мешочек',
    fileName: 'gift_bag.png',
    src: 'src/assets/images/fallback_gift_bag_1798315144496.jpg',
    removeWhiteBg: true,
  },
  {
    id: 'lib-hazard-ice',
    slotId: 'hazard',
    label: 'Ледяная глыба',
    fileName: 'hazard_icicle.png',
    src: 'src/assets/images/fallback_ice_hazard_1798315144842.jpg',
    removeWhiteBg: true,
  },
];

const DEFAULT_STYLE_CONFIG: GameStyleConfig = {
  moodId: 'forest',
  moodCustom: '',
  paletteId: 'warm',
  paletteCustom: '',
  artStyleId: 'cartoon',
  artStyleCustom: '',
  styleCode: 'NYL: лес · тёплый · мультяшный',
  locked: false,
};

function isUserUploadedAsset(asset?: AssetRecord): boolean {
  if (!asset || !asset.isCustom) return false;
  if (asset.origin) return asset.origin === 'upload';
  // Legacy records before `origin` existed: check known backup library filenames
  return !READY_ASSET_LIBRARY.some((item) => item.fileName === asset.fileName);
}

function isLibraryAsset(asset?: AssetRecord): boolean {
  if (!asset || !asset.isCustom) return false;
  if (asset.origin) return asset.origin === 'library';
  return READY_ASSET_LIBRARY.some((item) => item.fileName === asset.fileName);
}

function buildInitialConceptSelections(): Record<string, Record<string, string | null>> {
  const initial: Record<string, Record<string, string | null>> = {};
  for (const [slotId, groups] of Object.entries(ASSET_CONCEPT_GROUPS)) {
    initial[slotId] = {};
    for (const g of groups) {
      initial[slotId][g.id] = g.options[0]?.id ?? null;
    }
  }
  return initial;
}

function computeStyleCode(cfg: Omit<GameStyleConfig, 'styleCode'>): string {
  const moodPart = cfg.moodCustom.trim()
    ? cfg.moodCustom.trim().slice(0, 14)
    : STYLE_MOODS.find((m) => m.id === cfg.moodId)?.shortCode || 'лес';
  const palettePart = cfg.paletteCustom.trim()
    ? cfg.paletteCustom.trim().slice(0, 14)
    : STYLE_PALETTES.find((p) => p.id === cfg.paletteId)?.shortCode || 'тёплый';
  const artPart = cfg.artStyleCustom.trim()
    ? cfg.artStyleCustom.trim().slice(0, 14)
    : STYLE_ART_MODES.find((a) => a.id === cfg.artStyleId)?.shortCode || 'мультяшный';
  return `NYL: ${moodPart} · ${palettePart} · ${artPart}`;
}

export const AssetStudio: React.FC<AssetStudioProps> = ({
  assets,
  project,
  events = [],
  onUpdateAsset,
  onUpdateStyle,
  onSoloContinueWithFullCode,
  onMarkStageDone,
  onLogEvent,
  onBackMap,
  onOpenLab,
  onGoAssembly,
}) => {
  const lastLoggedContrastRef = useRef<string>('');
  const [activeStep, setActiveStep] = useState<DesignerStepId>(
    project?.settings.gameStyle?.locked ? 'background' : 'style'
  );
  const [styleConfig, setStyleConfig] = useState<GameStyleConfig>(
    project?.settings.gameStyle ?? DEFAULT_STYLE_CONFIG
  );

  // Multi-row concept builder selections + per-row custom text inputs
  const [conceptSelections, setConceptSelections] = useState<
    Record<string, Record<string, string | null>>
  >(() => buildInitialConceptSelections());
  const [groupCustomTexts, setGroupCustomTexts] = useState<
    Record<string, Record<string, string>>
  >({});
  const [slotCustomTexts, setSlotCustomTexts] = useState<Record<string, string>>({});

  // Designer self-check state per slot
  const [miniChecks, setMiniChecks] = useState<Record<string, Record<string, boolean>>>({});

  // Collapsed prompt toggle per requirement
  const [showPromptDetails, setShowPromptDetails] = useState(false);

  const [previewTab, setPreviewTab] = useState<'artboard' | 'game'>('artboard');
  const [message, setMessage] = useState<{ kind: 'ok' | 'warn'; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [exportingZip, setExportingZip] = useState(false);
  const [downloadingSlot, setDownloadingSlot] = useState<AssetSlotId | null>(null);
  const [processingUpload, setProcessingUpload] = useState(false);
  const [draggingOver, setDraggingOver] = useState(false);
  const [rawDimensions, setRawDimensions] = useState<Record<string, { w: number; h: number }>>({});
  const [contrastInfo, setContrastInfo] = useState<ContrastCheckResult | null>(null);
  const [applyingLibId, setApplyingLibId] = useState<string | null>(null);
  const [showBackupLib, setShowBackupLib] = useState(false);
  const [showFigmaGuide, setShowFigmaGuide] = useState(false);
  const rawSourcesRef = useRef<Record<string, string>>({});
  const backupLibRef = useRef<HTMLDivElement | null>(null);

  // Live game preview engine inside Designer Studio
  const engine = useMemo(() => new GameEngine(assets), []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [snapshot, setSnapshot] = useState<GameEngineSnapshot | null>(null);

  const coreTemplates = useMemo(() => ASSET_TEMPLATES.filter((t) => t.required), []);
  const proTemplates = useMemo(() => ASSET_TEMPLATES.filter((t) => !t.required), []);
  const allSteps: DesignerStepId[] = useMemo(
    () => ['style', ...ASSET_TEMPLATES.map((t) => t.slotId)],
    []
  );

  const isStyleStep = activeStep === 'style';
  const tpl = !isStyleStep
    ? ASSET_TEMPLATES.find((t) => t.slotId === activeStep) ?? ASSET_TEMPLATES[0]
    : ASSET_TEMPLATES[0];
  const asset = !isStyleStep ? assets.find((a) => a.slotId === tpl.slotId) : undefined;
  const grammar = ASSET_SLOT_GRAMMAR[tpl.slotId] ?? ASSET_SLOT_GRAMMAR.background;
  const conceptGroups = ASSET_CONCEPT_GROUPS[tpl.slotId] ?? [];
  const checkItems =
    tpl.slotId === 'background' ? ASSET_MINI_CHECKS.background : ASSET_MINI_CHECKS.sprite;

  const bgAsset = assets.find((a) => a.slotId === 'background');
  const bgTpl = ASSET_TEMPLATES.find((t) => t.slotId === 'background')!;
  const currentBgSrc = bgAsset?.dataUrl || bgTpl.defaultImage;
  const imgSrc = asset?.dataUrl || tpl.defaultImage;

  const uploadedCoreCount = useMemo(
    () =>
      coreTemplates.filter((t) => isUserUploadedAsset(assets.find((a) => a.slotId === t.slotId)))
        .length,
    [coreTemplates, assets]
  );
  const figmaUnlocked = uploadedCoreCount === coreTemplates.length;

  const selectedMood = STYLE_MOODS.find((m) => m.id === styleConfig.moodId) ?? STYLE_MOODS[0];
  const selectedPalette =
    STYLE_PALETTES.find((p) => p.id === styleConfig.paletteId) ?? STYLE_PALETTES[0];
  const selectedArt =
    STYLE_ART_MODES.find((a) => a.id === styleConfig.artStyleId) ?? STYLE_ART_MODES[0];

  const stylePromptBase = useMemo(() => {
    const moodText = styleConfig.moodCustom.trim() || selectedMood.promptEn;
    const paletteText = styleConfig.paletteCustom.trim() || selectedPalette.promptEn;
    const artText = styleConfig.artStyleCustom.trim() || selectedArt.promptEn;
    return `${artText}, ${paletteText}, ${moodText}`;
  }, [styleConfig, selectedMood, selectedPalette, selectedArt]);

  const styleOnlyPrompt = useMemo(
    () =>
      `[${styleConfig.styleCode}] New Year arcade game visual style guide: ${stylePromptBase}, cozy holiday atmosphere, high readability for 2D game sprites`,
    [styleConfig.styleCode, stylePromptBase]
  );

  // Human-readable summary of all selected concept rows + custom inputs
  const conceptSummaryRu = useMemo(() => {
    if (isStyleStep) return '';
    const slotSel = conceptSelections[tpl.slotId] ?? {};
    const slotGroupCustoms = groupCustomTexts[tpl.slotId] ?? {};
    const labels: string[] = [];
    for (const g of conceptGroups) {
      const customVal = (slotGroupCustoms[g.id] || '').trim();
      if (customVal) {
        labels.push(customVal);
      } else {
        const picked = g.options.find((o) => o.id === slotSel[g.id]);
        if (picked) labels.push(picked.label);
      }
    }
    const extraCustom = (slotCustomTexts[tpl.slotId] || '').trim();
    if (extraCustom) labels.push(extraCustom);
    return labels.join(' · ');
  }, [isStyleStep, tpl.slotId, conceptGroups, conceptSelections, groupCustomTexts, slotCustomTexts]);

  // Assembled Flow prompt from all concept rows + per-row custom texts + extra note + Step 1 style
  const currentSlotPrompt = useMemo(() => {
    if (isStyleStep) return styleOnlyPrompt;
    const slotSel = conceptSelections[tpl.slotId] ?? {};
    const slotGroupCustoms = groupCustomTexts[tpl.slotId] ?? {};
    const partsEn: string[] = [];
    for (const g of conceptGroups) {
      const customVal = (slotGroupCustoms[g.id] || '').trim();
      if (customVal) {
        partsEn.push(customVal);
      } else {
        const picked = g.options.find((o) => o.id === slotSel[g.id]);
        if (picked) partsEn.push(picked.promptEn);
      }
    }
    const extraCustom = (slotCustomTexts[tpl.slotId] || '').trim();
    if (extraCustom) partsEn.push(extraCustom);
    const conceptText = partsEn.join(', ') || tpl.title;

    if (tpl.slotId === 'background') {
      return `[${styleConfig.styleCode}] ${stylePromptBase}, ${conceptText}, horizontal 4:3 landscape composition, no characters, no text, calm open bottom area`;
    }
    const artText = styleConfig.artStyleCustom.trim() || selectedArt.promptEn;
    const paletteText = styleConfig.paletteCustom.trim() || selectedPalette.promptEn;
    return `[${styleConfig.styleCode}] ${artText}, ${paletteText}, ${conceptText}, ${SPRITE_TECH_SUFFIX}`;
  }, [
    isStyleStep,
    styleOnlyPrompt,
    tpl.slotId,
    tpl.title,
    conceptGroups,
    conceptSelections,
    groupCustomTexts,
    slotCustomTexts,
    styleConfig,
    stylePromptBase,
    selectedArt,
    selectedPalette,
  ]);

  const styleHintText = useMemo(() => {
    if (styleConfig.paletteId && selectedPalette.mentorTip) return selectedPalette.mentorTip;
    return (
      selectedMood.mentorTip ||
      selectedArt.mentorTip ||
      'Единый стиль сделает все 4 картинки похожими на одну настоящую игру.'
    );
  }, [styleConfig.paletteId, selectedPalette, selectedMood, selectedArt]);

  useEffect(() => {
    engine.syncAssets(assets);
    engine.render();
  }, [assets, engine]);

  useEffect(() => {
    if (previewTab !== 'game' || isStyleStep) {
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
  }, [previewTab, isStyleStep, engine, project?.mainCode]);

  // Run contrast analysis whenever a sprite or the Step 2 background changes
  useEffect(() => {
    if (isStyleStep || tpl.slotId === 'background') {
      setContrastInfo(null);
      return;
    }
    let alive = true;
    analyzeSpriteContrast(imgSrc, currentBgSrc, tpl.slotId).then((res) => {
      if (!alive) return;
      setContrastInfo(res);
      if (res) {
        const key = `${tpl.slotId}:${res.level}:${res.ratio}`;
        if (lastLoggedContrastRef.current !== key) {
          lastLoggedContrastRef.current = key;
          onLogEvent?.('design_contrast_checked', tpl.slotId, {
            slotId: tpl.slotId,
            contrastRatio: res.ratio,
            rating: res.level === 'good' ? 'great' : res.level === 'low' ? 'low' : 'ok',
          });
        }
      }
    });
    return () => {
      alive = false;
    };
  }, [isStyleStep, tpl.slotId, imgSrc, currentBgSrc, onLogEvent]);

  const persistStyle = (next: GameStyleConfig) => {
    const withCode = { ...next, styleCode: computeStyleCode(next) };
    setStyleConfig(withCode);
    onUpdateStyle?.(withCode);
  };

  const handleLockStyle = () => {
    const locked = { ...styleConfig, locked: true, styleCode: computeStyleCode(styleConfig) };
    setStyleConfig(locked);
    onUpdateStyle?.(locked);
    const customFieldsCount = [
      locked.moodCustom.trim(),
      locked.paletteCustom.trim(),
      locked.artStyleCustom.trim(),
    ].filter(Boolean).length;
    onLogEvent?.('style_locked', 'style', {
      styleCode: locked.styleCode,
      customFieldsCount,
    });
    soundEffects.playFeedback('success');
    setActiveStep('background');
    setPreviewTab('artboard');
    setShowPromptDetails(false);
    setMessage({
      kind: 'ok',
      text: `Стиль зафиксирован (${locked.styleCode}) — теперь он автоматически подставляется во все картинки.`,
    });
  };

  const handleSelectConceptChip = (slotId: AssetSlotId, groupId: string, optionId: string) => {
    setConceptSelections((prev) => ({
      ...prev,
      [slotId]: {
        ...(prev[slotId] ?? {}),
        [groupId]: optionId,
      },
    }));
    setGroupCustomTexts((prev) => ({
      ...prev,
      [slotId]: {
        ...(prev[slotId] ?? {}),
        [groupId]: '',
      },
    }));
  };

  const handleGroupCustomChange = (slotId: AssetSlotId, groupId: string, value: string) => {
    setGroupCustomTexts((prev) => ({
      ...prev,
      [slotId]: {
        ...(prev[slotId] ?? {}),
        [groupId]: value,
      },
    }));
    if (value.trim()) {
      setConceptSelections((prev) => ({
        ...prev,
        [slotId]: {
          ...(prev[slotId] ?? {}),
          [groupId]: null,
        },
      }));
    } else {
      const defaultOpt = ASSET_CONCEPT_GROUPS[slotId]?.find((g) => g.id === groupId)?.options[0]?.id ?? null;
      setConceptSelections((prev) => ({
        ...prev,
        [slotId]: {
          ...(prev[slotId] ?? {}),
          [groupId]: defaultOpt,
        },
      }));
    }
  };

  const handleCopyPrompt = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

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
    const slotGrammar = ASSET_SLOT_GRAMMAR[slotId];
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
      origin: 'upload',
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
      text: `${slotGrammar?.possessive ?? slotTpl.title} готов и подключён к игре${
        origW !== slotTpl.targetWidth || origH !== slotTpl.targetHeight
          ? ` (подогнан из ${origW}×${origH} px)`
          : ''
      }! Можно переходить на следующий шаг.`,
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
      warnings.push('Файл большой — мы автоматически оптимизировали его под игру.');
    }
    if (slotId !== 'background' && file.type === 'image/jpeg') {
      warnings.push('Загружен JPG без прозрачного фона — лучше пропустить его через Photoroom.');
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
      origin: 'default',
      sizeBytes: 0,
      width: slotTpl.targetWidth,
      height: slotTpl.targetHeight,
      scale: 1,
      offsetY: 0,
      status: slotTpl.required ? 'default' : 'not_created',
      warnings: [],
      updatedAt: new Date().toISOString(),
    });
    setMessage({ kind: 'ok', text: `Возвращён образец студии для «${slotTpl.title}».` });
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
        id: existing?.id ?? `${item.slotId}_lib`,
        participantId: existing?.participantId ?? 'local',
        slotId: item.slotId,
        name: slotTpl.title,
        fileName: item.fileName,
        mimeType: 'image/png',
        dataUrl: normalized.dataUrl,
        isCustom: true,
        origin: 'library',
        sizeBytes: normalized.sizeBytes,
        width: normalized.width,
        height: normalized.height,
        scale: 1,
        offsetY: 0,
        status: 'in_use',
        warnings: [],
        updatedAt: new Date().toISOString(),
      });
      setActiveStep(item.slotId);
      onLogEvent?.('asset_library_picked', item.slotId, { slotId: item.slotId, itemId: item.id });
      soundEffects.playFeedback('success');
      setMessage({
        kind: 'ok',
        text: `Взят готовый файл «${item.label}» из библиотеки. Для Figma позже можно загрузить свою картинку.`,
      });
    } catch {
      soundEffects.playFeedback('error');
      setMessage({ kind: 'warn', text: 'Не удалось применить готовый файл.' });
    } finally {
      setApplyingLibId(null);
    }
  };

  const handleOpenLibraryForCurrentSlot = () => {
    const match = READY_ASSET_LIBRARY.filter((item) => item.slotId === tpl.slotId);
    if (match.length === 1) {
      handleApplyLibraryAsset(match[0]);
      return;
    }
    setShowBackupLib(true);
    window.setTimeout(() => {
      backupLibRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleToggleMiniCheck = (slotId: string, checkId: string) => {
    const nextChecked = !miniChecks[slotId]?.[checkId];
    setMiniChecks((prev) => ({
      ...prev,
      [slotId]: {
        ...(prev[slotId] ?? {}),
        [checkId]: nextChecked,
      },
    }));
    onLogEvent?.('design_check_toggled', slotId, {
      slotId,
      checkId,
      checked: nextChecked,
    });
  };

  const handleImplicitChoice = (check: ImplicitCheckDef, option: ImplicitCheckOption) => {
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

  const handleSelectNextStep = () => {
    const idx = allSteps.indexOf(activeStep);
    const next = allSteps[(idx + 1) % allSteps.length];
    setActiveStep(next);
    setMessage(null);
    setPreviewTab('artboard');
    setShowPromptDetails(false);
  };

  const rawDims = rawDimensions[tpl.slotId];
  const isCurrentUploaded = isUserUploadedAsset(asset);
  const isCurrentLibrary = isLibraryAsset(asset);
  const slotLibCount = READY_ASSET_LIBRARY.filter((item) => item.slotId === tpl.slotId).length;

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
          <div className="text-[14px] text-[#566875] flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#26313B]">Студия дизайнера</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[12.5px] font-semibold text-[#026468]">
              {styleConfig.styleCode}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onSoloContinueWithFullCode ? (
            <button
              type="button"
              onClick={onSoloContinueWithFullCode}
              className="h-10 px-3.5 rounded-xl bg-[#FEF6D4] hover:bg-[#F7E89E] border border-[#F4C914]/50 text-[#5C4800] font-semibold text-[13.5px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Play size={14} />
              <span>Нет разработчика — играть с готовым кодом →</span>
            </button>
          ) : (
            onGoAssembly && (
              <button
                type="button"
                onClick={onGoAssembly}
                className="h-10 px-3.5 rounded-xl bg-[#FEF6D4] hover:bg-[#F7E9A6] text-[#5C4800] font-semibold text-[13.5px] cursor-pointer whitespace-nowrap"
              >
                Перейти к сборке
              </button>
            )
          )}
          <button
            type="button"
            onClick={onOpenLab}
            className="h-10 px-3 rounded-xl bg-white border border-[#D5E0E8] hover:bg-[#E5EDF2] text-[#26313B] font-semibold text-[13.5px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Code2 size={15} className="text-[#04898E]" />
            <span>Код игры</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadAll}
            disabled={exportingZip}
            className="frost-btn frost-btn-accent h-10 px-4 rounded-xl font-semibold text-[13.5px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <FileArchive size={16} className="relative z-10" />
            <span className="relative z-10">
              {exportingZip ? 'Собираем ZIP…' : 'Скачать пакет (ZIP)'}
            </span>
          </button>
        </div>
      </div>

      {/* Stepper: 1. Стиль -> 2. Фон -> 3. Герой -> 4. Подарок -> 5. Льдина | PRO */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-4">
        <button
          type="button"
          onClick={() => {
            setActiveStep('style');
            setMessage(null);
          }}
          className={`h-9 px-3.5 rounded-xl text-[13.5px] font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
            activeStep === 'style'
              ? 'bg-[#04898E] border-[#04898E] text-white'
              : styleConfig.locked
              ? 'bg-[#DDF4ED] border-[#2DAD83]/40 text-[#164A37]'
              : 'bg-white border-[#D5E0E8] text-[#3D4E5B] hover:border-[#04898E]'
          }`}
        >
          {styleConfig.locked && activeStep !== 'style' ? (
            <CheckCircle2 size={14} />
          ) : (
            <Palette size={14} />
          )}
          <span className="tabular-nums">1.</span>
          <span>Стиль</span>
        </button>

        {coreTemplates.map((t) => {
          const itemAsset = assets.find((a) => a.slotId === t.slotId);
          const doneUpload = isUserUploadedAsset(itemAsset);
          const doneLib = isLibraryAsset(itemAsset);
          const active = t.slotId === activeStep;
          return (
            <button
              key={t.slotId}
              type="button"
              onClick={() => {
                setActiveStep(t.slotId);
                setPreviewTab('artboard');
                setShowPromptDetails(false);
                setMessage(null);
              }}
              className={`h-9 px-3.5 rounded-xl text-[13.5px] font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#04898E] border-[#04898E] text-white'
                  : doneUpload
                  ? 'bg-[#DDF4ED] border-[#2DAD83]/40 text-[#164A37]'
                  : doneLib
                  ? 'bg-[#FEF6D4] border-[#F4C914]/55 text-[#5C4800]'
                  : 'bg-white border-[#D5E0E8] text-[#3D4E5B] hover:border-[#04898E]'
              }`}
            >
              {doneUpload && !active && <CheckCircle2 size={14} />}
              <span className="tabular-nums">{t.stepIndex}.</span>
              <span>{t.shortTitle || t.title}</span>
              <span className={`text-[11px] font-mono ${active ? 'text-white/80' : 'text-[#566875]'}`}>
                {t.flowRatioLabel}
              </span>
            </button>
          );
        })}

        <span className="text-[12px] font-bold text-[#9E7B00] pl-2.5 pr-1 whitespace-nowrap">
          PRO:
        </span>
        {proTemplates.map((t) => {
          const itemAsset = assets.find((a) => a.slotId === t.slotId);
          const done = isUserUploadedAsset(itemAsset);
          const active = t.slotId === activeStep;
          return (
            <button
              key={t.slotId}
              type="button"
              onClick={() => {
                setActiveStep(t.slotId);
                setPreviewTab('artboard');
                setShowPromptDetails(false);
                setMessage(null);
              }}
              className={`h-9 px-3 rounded-xl text-[13.5px] font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#26313B] border-[#26313B] text-white'
                  : done
                  ? 'bg-[#FEF6D4] border-[#F4C914]/60 text-[#5C4800]'
                  : 'bg-white/90 border-[#D5E0E8] text-[#566875] hover:border-[#04898E]'
              }`}
            >
              {done && !active && <CheckCircle2 size={13} />}
              <span>{t.shortTitle || t.title}</span>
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
          {message.kind === 'ok' && <SuccessCheckBurst triggerKey={`${activeStep}-${message.text}`} />}
          {message.kind === 'ok' ? <AnimatedGreenCheck size={24} /> : <TriangleAlert size={20} />}
          <span>{message.text}</span>
        </div>
      )}

      {/* ============== STEP 1: STYLE BUILDER ============== */}
      {isStyleStep ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch mb-6">
          <section className="lg:col-span-7 bg-white rounded-[22px] border border-[#D5E0E8] p-6 flex flex-col justify-between gap-5">
            <div>
              <div className="text-[13px] font-medium text-[#566875] flex flex-wrap items-center gap-2 mb-1">
                <span>Шаг 1 из 5</span>
                <span aria-hidden="true">·</span>
                <span>≈2 мин</span>
                <span aria-hidden="true">·</span>
                <span>Конструктор визуала</span>
              </div>
              <h1 className="text-[26px] md:text-[28px] font-bold text-[#1D2A35] leading-tight mb-2">
                Собери стиль игры
              </h1>
              <p className="text-[15px] text-[#455A69] mb-5">
                Выбери по одному варианту в каждой строке (или впиши свой). Этот стиль автоматически подставится во все 4 картинки — игра будет выглядеть как одна настоящая история.
              </p>

              {/* Row 1: Mood */}
              <div className="mb-5">
                <div className="text-[14px] font-bold text-[#1D2A35] mb-2">
                  1. Настроение арены
                </div>
                <div className="flex flex-wrap gap-2 mb-2">
                  {STYLE_MOODS.map((opt) => {
                    const active = !styleConfig.moodCustom.trim() && styleConfig.moodId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          persistStyle({ ...styleConfig, moodId: opt.id, moodCustom: '' })
                        }
                        className={`h-9 px-3.5 rounded-xl text-[13.5px] font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#04898E] border-[#04898E] text-white'
                            : 'bg-[#F8FBFD] border-[#D5E0E8] text-[#26313B] hover:border-[#04898E]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={styleConfig.moodCustom}
                  onChange={(e) =>
                    persistStyle({
                      ...styleConfig,
                      moodCustom: e.target.value,
                      moodId: e.target.value.trim() ? null : styleConfig.moodId || 'forest',
                    })
                  }
                  placeholder="или опиши своё место…"
                  className="w-full h-10 px-3.5 rounded-xl border border-[#D5E0E8] bg-[#F9FBFD] text-[14px] text-[#26313B] focus:bg-white focus:border-[#04898E] outline-none"
                />
              </div>

              {/* Row 2: Palette */}
              <div className="mb-5">
                <div className="text-[14px] font-bold text-[#1D2A35] mb-2">2. Палитра</div>
                <div className="flex flex-wrap gap-2 mb-2">
                  {STYLE_PALETTES.map((opt) => {
                    const active =
                      !styleConfig.paletteCustom.trim() && styleConfig.paletteId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          persistStyle({ ...styleConfig, paletteId: opt.id, paletteCustom: '' })
                        }
                        className={`h-9 px-3 rounded-xl text-[13.5px] font-semibold border inline-flex items-center gap-2 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#04898E] border-[#04898E] text-white'
                            : 'bg-[#F8FBFD] border-[#D5E0E8] text-[#26313B] hover:border-[#04898E]'
                        }`}
                      >
                        {opt.swatch && (
                          <span className="inline-flex items-center -space-x-1">
                            {opt.swatch.slice(0, 3).map((hex) => (
                              <span
                                key={hex}
                                className="w-3 h-3 rounded-full border border-white"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </span>
                        )}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={styleConfig.paletteCustom}
                  onChange={(e) =>
                    persistStyle({
                      ...styleConfig,
                      paletteCustom: e.target.value,
                      paletteId: e.target.value.trim() ? null : styleConfig.paletteId || 'warm',
                    })
                  }
                  placeholder="или свои цвета / hex…"
                  className="w-full h-10 px-3.5 rounded-xl border border-[#D5E0E8] bg-[#F9FBFD] text-[14px] text-[#26313B] focus:bg-white focus:border-[#04898E] outline-none"
                />
              </div>

              {/* Row 3: Art Style */}
              <div className="mb-4">
                <div className="text-[14px] font-bold text-[#1D2A35] mb-2">3. Стиль рисунка</div>
                <div className="flex flex-wrap gap-2 mb-2">
                  {STYLE_ART_MODES.map((opt) => {
                    const active =
                      !styleConfig.artStyleCustom.trim() && styleConfig.artStyleId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          persistStyle({ ...styleConfig, artStyleId: opt.id, artStyleCustom: '' })
                        }
                        className={`h-9 px-3.5 rounded-xl text-[13.5px] font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#04898E] border-[#04898E] text-white'
                            : 'bg-[#F8FBFD] border-[#D5E0E8] text-[#26313B] hover:border-[#04898E]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={styleConfig.artStyleCustom}
                  onChange={(e) =>
                    persistStyle({
                      ...styleConfig,
                      artStyleCustom: e.target.value,
                      artStyleId: e.target.value.trim() ? null : styleConfig.artStyleId || 'cartoon',
                    })
                  }
                  placeholder="или свой стиль…"
                  className="w-full h-10 px-3.5 rounded-xl border border-[#D5E0E8] bg-[#F9FBFD] text-[14px] text-[#26313B] focus:bg-white focus:border-[#04898E] outline-none"
                />
              </div>

              {/* Plain-text calm hint (no penguin) */}
              <p className="text-[13.5px] text-[#566875] bg-[#F4F8FB] border border-[#E5EDF2] rounded-xl px-3.5 py-2.5">
                {styleHintText}
              </p>
            </div>

            {/* Collapsed prompt disclosure */}
            <div className="pt-2 border-t border-[#E5EDF2]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowPromptDetails((v) => !v)}
                  className="text-[13px] font-semibold text-[#566875] hover:text-[#1D2A35] inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>что отправится в Flow</span>
                  <ChevronDown
                    size={14}
                    className={`transition-transform ${showPromptDetails ? 'rotate-180' : ''}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyPrompt(styleOnlyPrompt, 'style')}
                  className="h-8 px-3 rounded-lg bg-[#F4F8FB] hover:bg-[#E5EDF2] text-[#26313B] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === 'style' ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedKey === 'style' ? 'Скопировано' : 'Копировать промпт стиля'}</span>
                </button>
              </div>
              {showPromptDetails && (
                <div className="mt-2 p-3.5 rounded-xl bg-[#1F2E3A] text-[#DDECF2] text-[12px] font-mono leading-relaxed break-words">
                  {styleOnlyPrompt}
                </div>
              )}
            </div>
          </section>

          {/* Right: Real Visual Style Preview Card "Твой стиль игры" */}
          <section className="lg:col-span-5 bg-white rounded-[22px] border border-[#D5E0E8] p-6 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-[20px] font-bold text-[#1D2A35]">Пример стиля</h2>
                <span className="text-[12px] font-medium text-[#566875]">
                  {selectedArt.label}
                </span>
              </div>

              {/* Large real generated style example image */}
              <div className="relative aspect-[4/3] w-full rounded-[20px] border border-[#D5E0E8] overflow-hidden bg-[#EAF3F8] shadow-xs">
                <img
                  src={selectedArt.previewImage}
                  alt={`Пример стиля игры: ${selectedArt.label}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
                  <span className="px-2.5 py-1 rounded-lg bg-black/55 backdrop-blur-sm text-white text-[12px] font-semibold">
                    {styleConfig.styleCode}
                  </span>
                </div>
              </div>

              {/* 4-style visual comparison thumbnails */}
              <div className="mt-3">
                <div className="text-[12px] font-medium text-[#566875] mb-2">
                  Сравни 4 стиля и выбери, какой ближе к твоей игре:
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {STYLE_ART_MODES.map((mode) => {
                    const active =
                      !styleConfig.artStyleCustom.trim() && styleConfig.artStyleId === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() =>
                          persistStyle({ ...styleConfig, artStyleId: mode.id, artStyleCustom: '' })
                        }
                        className={`rounded-xl overflow-hidden border-2 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[#04898E] ring-2 ring-[#04898E]/20'
                            : 'border-[#E5EDF2] hover:border-[#9CCFD2]'
                        }`}
                      >
                        <div className="aspect-[4/3] w-full bg-[#EAF3F8] overflow-hidden">
                          <img
                            src={mode.previewImage}
                            alt={mode.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div
                          className={`px-1.5 py-1 text-[10.5px] font-bold truncate text-center ${
                            active ? 'bg-[#04898E] text-white' : 'bg-[#F8FBFD] text-[#26313B]'
                          }`}
                        >
                          {mode.shortCode}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Chosen palette swatches */}
              <div className="mt-3.5 p-3.5 rounded-2xl bg-[#F4F8FB] border border-[#E5EDF2] space-y-2">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="text-[#566875]">Выбранная палитра</span>
                  <span className="font-semibold text-[#1D2A35]">
                    {styleConfig.paletteCustom.trim() || selectedPalette.label}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {(selectedPalette.swatch || ['#F4C914', '#D94343', '#FFF6E5', '#2F6B5E']).map(
                    (hex) => (
                      <div key={hex} className="flex-1 flex flex-col items-center gap-1">
                        <div
                          className="w-full h-6 rounded-lg border border-black/10"
                          style={{ backgroundColor: hex }}
                        />
                        <span className="text-[10.5px] font-mono text-[#566875]">{hex}</span>
                      </div>
                    )
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={handleLockStyle}
                className="frost-btn frost-btn-accent w-full h-13 px-6 rounded-2xl text-white font-semibold text-[16.5px] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Wand2 size={18} className="relative z-10" />
                <span className="relative z-10">Зафиксировать стиль → к фону</span>
              </button>
              <div className="text-center text-[12.5px] text-[#566875]">
                Дальше: Фон (4:3) · Герой (1:1) · Подарок (1:1) · Льдина (1:1)
              </div>
            </div>
          </section>
        </div>
      ) : (
        /* ============== STEPS 2–5 & PRO: AUTHOR-FIRST LAYOUT ============== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch mb-6">
          {/* LEFT: 1. Heading + time -> 2. Concept Chips -> 3. Steps 1–4 (+3.5) -> 4. Collapsed Prompt -> 5. Upload / Library */}
          <section className="lg:col-span-6 bg-white rounded-[22px] border border-[#D5E0E8] p-6 flex flex-col justify-between gap-5">
            <div className="space-y-5">
              {/* 1. Title + time (clean unboxed metadata) */}
              <div>
                <div className="text-[13px] font-medium text-[#566875] flex flex-wrap items-center gap-2 mb-1">
                  <span>{tpl.required ? `Шаг ${tpl.stepIndex} из 5` : 'PRO-шаг'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{tpl.durationLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>Flow {tpl.flowRatioLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>в игре: {tpl.gameDisplaySize}</span>
                </div>
                <h1 className="text-[26px] md:text-[28px] font-bold text-[#1D2A35] leading-tight">
                  {tpl.title}
                </h1>
              </div>

              {/* 2. Expanded Multi-Row Concept Builder with per-row custom input (MAIN FOCAL AREA) */}
              <div className="space-y-4">
                {conceptGroups.map((group) => {
                  const currentCustom = groupCustomTexts[tpl.slotId]?.[group.id] || '';
                  const currentId = currentCustom.trim()
                    ? null
                    : conceptSelections[tpl.slotId]?.[group.id];
                  return (
                    <div key={group.id}>
                      <div className="text-[13.5px] font-bold text-[#1D2A35] mb-1.5">
                        {group.label}
                      </div>
                      <div className="flex flex-wrap gap-1.5 mb-1.5">
                        {group.options.map((opt) => {
                          const active = currentId === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => handleSelectConceptChip(tpl.slotId, group.id, opt.id)}
                              className={`h-8.5 px-3 rounded-xl text-[13px] font-semibold border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#04898E] border-[#04898E] text-white'
                                  : 'bg-[#F8FBFD] border-[#D5E0E8] text-[#26313B] hover:border-[#04898E]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                      <input
                        type="text"
                        value={currentCustom}
                        onChange={(e) =>
                          handleGroupCustomChange(tpl.slotId, group.id, e.target.value)
                        }
                        placeholder={group.customPlaceholder}
                        className="w-full h-9 px-3 rounded-xl border border-[#D5E0E8] bg-[#F9FBFD] text-[13px] text-[#26313B] focus:bg-white focus:border-[#04898E] outline-none"
                      />
                    </div>
                  );
                })}

                <div className="pt-1">
                  <div className="text-[12.5px] font-semibold text-[#566875] mb-1">
                    Особые пожелания (необязательно)
                  </div>
                  <input
                    type="text"
                    value={slotCustomTexts[tpl.slotId] || ''}
                    onChange={(e) =>
                      setSlotCustomTexts((prev) => ({ ...prev, [tpl.slotId]: e.target.value }))
                    }
                    placeholder={grammar.customPlaceholder}
                    className="w-full h-9 px-3 rounded-xl border border-[#D5E0E8] bg-[#F9FBFD] text-[13px] text-[#26313B] focus:bg-white focus:border-[#04898E] outline-none"
                  />
                  {conceptSummaryRu && (
                    <div className="mt-2 p-2.5 rounded-xl bg-[#F4F8FB] border border-[#E5EDF2] text-[12.5px] text-[#3F5361]">
                      <span className="font-bold text-[#1D2A35]">Твоя концепция:</span>{' '}
                      {conceptSummaryRu}
                    </div>
                  )}
                </div>
              </div>

              {/* 3. Compact Numbered "Как сделать за 4 шага" strip (plain warm micro-hints, NO penguin) */}
              <div className="pt-4 border-t border-[#E5EDF2] space-y-2.5">
                <div className="text-[15px] font-bold text-[#1D2A35]">
                  Как сделать {grammar.genitive} за 4 шага
                </div>

                <div className="space-y-2.5 text-[13.5px] leading-snug text-[#26313B]">
                  {/* Step 1 */}
                  <div className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#E5F6F7] text-[#026468] text-[12.5px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      1
                    </span>
                    <div>
                      <div>
                        Выбери детали выше (или напиши своё) — промпт соберётся сам. Читать его не нужно, просто доверься.
                      </div>
                      <div className="text-[12.5px] text-[#566875] mt-0.5">{grammar.step1Hint}</div>
                    </div>
                  </div>

                  {/* Step 2 */}
                  <div className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#E5F6F7] text-[#026468] text-[12.5px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      2
                    </span>
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>Нажми</span>
                        <button
                          type="button"
                          onClick={() => handleCopyPrompt(currentSlotPrompt, tpl.slotId)}
                          className="h-7 px-2.5 rounded-lg bg-[#26313B] hover:bg-[#162028] text-white text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          {copiedKey === tpl.slotId ? <Check size={12} /> : <Copy size={12} />}
                          <span>
                            {copiedKey === tpl.slotId ? 'Скопировано!' : 'Копировать промпт'}
                          </span>
                        </button>
                        <span>, потом</span>
                        <a
                          href={GOOGLE_FLOW_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-7 px-2.5 rounded-lg bg-[#04898E] hover:bg-[#03767A] text-white text-[12px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <span>Открыть Flow</span>
                          <ExternalLink size={11} />
                        </a>
                        <span className="text-[#566875]">(откроется новая вкладка).</span>
                      </div>
                      <div className="text-[12.5px] text-[#566875] mt-0.5">{grammar.step2Hint}</div>
                    </div>
                  </div>

                  {/* Step 3 */}
                  <div className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#E5F6F7] text-[#026468] text-[12.5px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      3
                    </span>
                    <div>
                      <div>
                        В Flow: вставь промпт → выбери формат{' '}
                        <strong className="font-mono text-[#026468]">{tpl.flowRatioLabel}</strong> → нажми создать → дождись картинки → скачай её.
                      </div>
                      <div className="text-[12.5px] text-[#566875] mt-0.5">{grammar.step3Hint}</div>
                    </div>
                  </div>

                  {/* Step 3.5 — Sprites & PRO only */}
                  {tpl.needsPhotoroom && (
                    <div className="flex items-start gap-2.5">
                      <span className="h-6 px-1.5 rounded-full bg-[#FEF6D4] text-[#5C4800] text-[11.5px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        3.5
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>Открой</span>
                          <a
                            href={PHOTOROOM_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-6 px-2 rounded-lg bg-[#FEF6D4] hover:bg-[#F7E89E] text-[#5C4800] text-[12px] font-bold inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <span>Photoroom</span>
                            <ExternalLink size={11} />
                          </a>
                          <span>→ загрузи картинку → он сам уберёт фон → скачай прозрачный PNG.</span>
                        </div>
                        {grammar.step35Hint && (
                          <div className="text-[12.5px] text-[#566875] mt-0.5">
                            {grammar.step35Hint}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Step 4 */}
                  <div className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#E5F6F7] text-[#026468] text-[12.5px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      4
                    </span>
                    <div>
                      <div>
                        Вернись сюда и перетащи PNG в окно «Загрузить PNG» ниже (или нажми его).
                      </div>
                      <div className="text-[12.5px] text-[#566875] mt-0.5">{grammar.step4Hint}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. Collapsed Prompt Details */}
              <div className="pt-2 border-t border-[#E5EDF2]">
                <button
                  type="button"
                  onClick={() => setShowPromptDetails((v) => !v)}
                  className="text-[13px] font-semibold text-[#566875] hover:text-[#1D2A35] inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>что отправится в Flow</span>
                  <ChevronDown
                    size={14}
                    className={`transition-transform ${showPromptDetails ? 'rotate-180' : ''}`}
                  />
                </button>
                {showPromptDetails && (
                  <div className="mt-2 p-3.5 rounded-xl bg-[#1F2E3A] text-[#DDECF2] text-[12px] font-mono leading-relaxed break-words">
                    {currentSlotPrompt}
                  </div>
                )}
              </div>
            </div>

            {/* 5. Upload PNG + Single Clear Fallback Button (+ Scale slider for sprites ONLY) */}
            <div className="space-y-3 pt-4 border-t border-[#E5EDF2]">
              {/* Honest scale slider ONLY for sprites (NOT background!) */}
              {tpl.slotId !== 'background' && asset && (
                <div>
                  <div className="flex items-center justify-between text-[12.5px] text-[#455A69] mb-1">
                    <span>
                      В игре {tpl.shortTitle?.toLowerCase() || tpl.title.toLowerCase()} будет{' '}
                      <strong className="text-[#1D2A35]">{tpl.gameDisplaySize}</strong> — подгони, чтобы не упирался в края
                    </span>
                    <span className="tabular-nums font-mono font-bold text-[#1D2A35] ml-2">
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
                <div className="p-2.5 rounded-xl bg-[#FEF6D4]/85 text-[12.5px] text-[#5C4800]">
                  {asset.warnings[0]}
                </div>
              )}

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDraggingOver(true);
                }}
                onDragLeave={() => setDraggingOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDraggingOver(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleFileChange(tpl.slotId, f);
                }}
                className="flex items-center gap-2"
              >
                <label
                  className={`flex-1 h-12 px-4 rounded-xl text-white font-semibold text-[14.5px] inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap transition-colors ${
                    draggingOver
                      ? 'bg-[#03767A] ring-4 ring-[#06B8BE]/40'
                      : 'bg-[#04898E] hover:bg-[#03767A]'
                  }`}
                >
                  <Upload size={17} />
                  <span>
                    {processingUpload
                      ? 'Подгоняем размер…'
                      : asset?.isCustom
                      ? 'Заменить PNG'
                      : 'Загрузить PNG'}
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
                    title="Вернуть образец студии"
                    aria-label="Вернуть образец студии"
                    className="h-12 w-12 rounded-xl bg-[#E6EEF3] hover:bg-[#D5E2EA] text-[#1D2A35] flex items-center justify-center cursor-pointer"
                  >
                    <RefreshCw size={17} />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {slotLibCount > 0 ? (
                  <button
                    type="button"
                    onClick={handleOpenLibraryForCurrentSlot}
                    disabled={applyingLibId !== null}
                    className="flex-1 h-10 px-3.5 rounded-xl bg-[#F4F8FB] hover:bg-[#E5EDF2] border border-[#D5E0E8] text-[#26313B] font-semibold text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles size={14} className="text-[#04898E]" />
                    <span>{grammar.libraryBtnLabel}</span>
                  </button>
                ) : (
                  <div className="flex-1 text-[12.5px] text-[#566875]">
                    PRO-элемент необязателен — можно перейти дальше.
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleSelectNextStep}
                  className={`h-10 px-4 rounded-xl font-semibold text-[13.5px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    isCurrentUploaded
                      ? 'bg-[#DDF4ED] hover:bg-[#C6ECDF] text-[#144735] border border-[#2DAD83]/40'
                      : 'bg-[#F4F8FB] hover:bg-[#E5EDF2] text-[#1D2A35] border border-[#D5E0E8]'
                  }`}
                >
                  <span>Следующий шаг</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          </section>

          {/* RIGHT: Preview + Honest Status + Designer Mini-Check */}
          <section className="lg:col-span-6 bg-white rounded-[22px] border border-[#D5E0E8] p-6 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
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
                    <Eye size={15} />
                    <span>
                      {tpl.slotId === 'background'
                        ? 'Предпросмотр фона'
                        : 'На фоне из шага 2'}
                    </span>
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
                    <Play size={15} />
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
                    <span>Перезапустить</span>
                  </button>
                )}
              </div>

              {previewTab === 'artboard' ? (
                <>
                  {/* Clean Preview Canvas (NO floating tooltip over the background!) */}
                  <div className="relative h-[340px] rounded-2xl border border-[#C6D8E4] overflow-hidden flex items-center justify-center bg-[#E8F3F8]">
                    <img
                      src={tpl.slotId === 'background' ? imgSrc : currentBgSrc}
                      alt={tpl.slotId === 'background' ? 'Фон игры' : 'Твой фон из шага 2'}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover"
                    />

                    {tpl.slotId !== 'background' && (
                      <>
                        <div className="absolute inset-0 bg-black/5 pointer-events-none" />
                        <div
                          className={`relative z-10 flex items-center justify-center ${
                            tpl.slotId === 'ui_badge'
                              ? 'w-44 h-44 rounded-full border-4 border-white/80 shadow-xl bg-white/15 backdrop-blur-[2px] p-3'
                              : tpl.slotId === 'player'
                              ? 'w-52 h-52 p-2'
                              : 'w-40 h-40 p-2'
                          }`}
                        >
                          <img
                            src={imgSrc}
                            alt={tpl.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain drop-shadow-[0_8px_18px_rgba(0,0,0,0.28)]"
                          />
                        </div>
                      </>
                    )}

                    {tpl.slotId === 'background' && (
                      <div className="absolute top-3 inset-x-3 pointer-events-none flex justify-between text-[12px] font-bold text-white/95">
                        <span className="px-2.5 py-1 rounded-lg bg-black/30 backdrop-blur-sm">
                          Счёт: 0
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-black/30 backdrop-blur-sm">
                          ♥♥♥
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Honest Status Row */}
                  <div
                    className={`px-4 py-3 rounded-xl border text-[13.5px] font-medium flex items-center gap-2.5 ${
                      isCurrentUploaded
                        ? 'bg-[#EFFAF5] border-[#2DAD83]/40 text-[#144735]'
                        : isCurrentLibrary
                        ? 'bg-[#FEF6D4]/75 border-[#F4C914]/55 text-[#5C4800]'
                        : 'bg-[#F4F8FB] border-[#E5EDF2] text-[#3F5361]'
                    }`}
                  >
                    {isCurrentUploaded ? (
                      <CheckCircle2 size={18} className="text-[#1E8261] shrink-0" />
                    ) : null}
                    <div>
                      <span className="font-bold mr-1.5">Статус:</span>
                      {isCurrentUploaded ? (
                        <span>{grammar.possessive}</span>
                      ) : isCurrentLibrary ? (
                        <span>
                          Взято из библиотеки (для Figma загрузи свою картинку)
                        </span>
                      ) : (
                        <span>{grammar.sampleLabel}</span>
                      )}
                    </div>
                  </div>

                  {/* Plain-text Contrast Indicator (sprites only, NO penguin) */}
                  {contrastInfo && (
                    <div
                      className={`px-4 py-2.5 rounded-xl border text-[13.5px] ${
                        contrastInfo.level === 'good'
                          ? 'bg-[#EFFAF5] border-[#2DAD83]/35 text-[#144735]'
                          : contrastInfo.level === 'low'
                          ? 'bg-[#FEF6D4]/85 border-[#F4C914]/60 text-[#5C4800]'
                          : 'bg-[#EEF8F9] border-[#BDE4E7] text-[#143D42]'
                      }`}
                    >
                      <span className="font-bold mr-1.5">
                        Контраст: {contrastInfo.label} ({contrastInfo.ratio}:1).
                      </span>
                      <span>{contrastInfo.tip}</span>
                    </div>
                  )}

                  {/* Interactive Designer Mini-Check */}
                  <div className="p-4 rounded-2xl bg-[#F8FBFD] border border-[#E5EDF2] space-y-2.5">
                    <div className="text-[13.5px] font-bold text-[#1D2A35]">
                      Проверка дизайнера
                    </div>
                    <div className="space-y-2">
                      {checkItems.map((item) => {
                        const checked = Boolean(miniChecks[tpl.slotId]?.[item.id]);
                        return (
                          <label
                            key={item.id}
                            className="flex items-center gap-2.5 text-[14px] text-[#26313B] cursor-pointer select-none"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleMiniCheck(tpl.slotId, item.id)}
                              className="w-4 h-4 rounded accent-[#04898E] cursor-pointer"
                            />
                            <span className={checked ? 'line-through text-[#566875]' : ''}>
                              {item.label}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Natural in-story design micro-choice (invisible skill check) */}
                  {DESIGN_IMPLICIT_CHECKS[tpl.slotId] && (() => {
                    const chk = DESIGN_IMPLICIT_CHECKS[tpl.slotId];
                    const lastEvt = [...events]
                      .reverse()
                      .find((e) => e.type === 'implicit_check' && e.payload?.checkId === chk.id);
                    const initialChoiceId = lastEvt ? String(lastEvt.payload?.choiceId ?? '') : null;
                    return (
                      <StoryChoiceCard
                        key={chk.id}
                        check={chk}
                        initialChoiceId={initialChoiceId}
                        onSelect={handleImplicitChoice}
                        compact
                      />
                    );
                  })()}
                </>
              ) : (
                <GameCanvas
                  engine={engine}
                  canvasRef={canvasRef}
                  snapshot={snapshot}
                  onRestart={restartLivePreview}
                />
              )}
            </div>

            {rawDims && (
              <div className="text-[12.5px] text-[#566875] font-mono tabular-nums pt-2 border-t border-[#E5EDF2]">
                Загружено: {rawDims.w}×{rawDims.h} px → подогнано под игру ({tpl.gameDisplaySize})
              </div>
            )}
          </section>
        </div>
      )}

      {/* Bottom Progress Bar: 0 из 4 · ~12 мин + Figma locked until 4/4 uploaded */}
      <div className="bg-white rounded-[22px] border border-[#D5E0E8] p-5 mb-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-[16px] font-bold text-[#1D2A35] tabular-nums">
            Свои картинки: {uploadedCoreCount} из 4 · ~12 мин
          </div>
          <div className="text-[13.5px] text-[#566875]">
            {figmaUnlocked
              ? 'Все 4 картинки загружены — можно открывать Figma или играть прямо сейчас!'
              : 'Передай разработчику ZIP или загрузи все 4 свои картинки, чтобы открыть Figma.'}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex flex-col items-start">
            <button
              type="button"
              disabled={!figmaUnlocked}
              onClick={() => {
                if (!figmaUnlocked) return;
                setShowFigmaGuide((v) => !v);
              }}
              className={`h-10 px-4 rounded-xl border font-semibold text-[13.5px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                figmaUnlocked
                  ? 'bg-[#26313B] hover:bg-[#162028] border-[#26313B] text-white cursor-pointer'
                  : 'bg-[#E8EEF3] border-[#D5E0E8] text-[#6E8190] cursor-not-allowed'
              }`}
            >
              {figmaUnlocked ? <Figma size={15} /> : <Lock size={14} />}
              <span>Открыть в Figma</span>
              {figmaUnlocked && (
                <ChevronDown
                  size={14}
                  className={`transition-transform ${showFigmaGuide ? 'rotate-180' : ''}`}
                />
              )}
            </button>
            {!figmaUnlocked && (
              <span className="text-[11.5px] text-[#6E8190] mt-1">
                загрузишь, когда соберёшь все 4
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleDownloadAll}
            disabled={exportingZip}
            className="h-10 px-4 rounded-xl bg-[#E5F6F7] hover:bg-[#D2EFF1] border border-[#9CD8DB] text-[#026468] font-semibold text-[13.5px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FileArchive size={15} />
            <span>Скачать пакет (ZIP)</span>
          </button>

          {onSoloContinueWithFullCode && (
            <button
              type="button"
              onClick={onSoloContinueWithFullCode}
              className="frost-btn frost-btn-accent h-10 px-4 rounded-xl text-white font-semibold text-[13.5px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Play size={14} className="relative z-10" />
              <span className="relative z-10">Играть с моим дизайном →</span>
            </button>
          )}
        </div>
      </div>

      {/* Figma Export Panel (available once all 4 own files uploaded) */}
      {figmaUnlocked && showFigmaGuide && (
        <section className="bg-white rounded-[22px] border border-[#D5E0E8] p-6 mb-5 animate-pop-subtle">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-[20px] font-bold text-[#1D2A35] mb-1">
                Как добавить свои картинки в Figma
              </h2>
              <ol className="text-[14px] text-[#455A69] space-y-1 list-decimal list-inside">
                <li>Скачай нужные PNG ниже (или весь ZIP).</li>
                <li>Открой Figma, создай новый файл и перетащи картинки на холст.</li>
                <li>Разработчик выгрузит их обратно через <strong>Export → 1x → PNG</strong>.</li>
              </ol>
            </div>
            <a
              href={FIGMA_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="h-10 px-4 rounded-xl bg-[#26313B] hover:bg-[#162028] text-white font-semibold text-[13.5px] inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Figma size={15} />
              <span>Открыть Figma</span>
              <ExternalLink size={13} />
            </a>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {ASSET_TEMPLATES.map((itemTpl) => {
              const itemAsset = assets.find((a) => a.slotId === itemTpl.slotId);
              const thumb = itemAsset?.dataUrl || itemTpl.defaultImage;
              const isBusy = downloadingSlot === itemTpl.slotId;
              return (
                <div
                  key={itemTpl.slotId}
                  className="p-3 rounded-2xl border border-[#E5EDF2] bg-[#F8FBFD] flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="h-20 rounded-xl bg-white border border-[#E5EDF2] flex items-center justify-center p-1.5 mb-2 overflow-hidden">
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
                    <div className="text-[13.5px] font-bold text-[#1D2A35] truncate">
                      {itemTpl.shortTitle || itemTpl.title}
                    </div>
                    <div className="text-[11.5px] text-[#566875]">
                      в игре: {itemTpl.gameDisplaySize}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadSingle(itemTpl)}
                    disabled={isBusy}
                    className="w-full h-8 px-2 rounded-lg bg-white hover:bg-[#E5F6F7] border border-[#CFE0E8] text-[#026468] text-[12px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Download size={13} />
                    <span>{isBusy ? '…' : 'Скачать PNG'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Quiet Collapsible Backup Library */}
      <div ref={backupLibRef} className="text-center">
        <button
          type="button"
          onClick={() => setShowBackupLib((v) => !v)}
          className="text-[13.5px] font-semibold text-[#566875] hover:text-[#1D2A35] inline-flex items-center gap-1.5 cursor-pointer py-2"
        >
          <Sparkles size={14} />
          <span>Нет доступа к Flow? Открыть библиотеку готовых PNG</span>
          <ChevronDown
            size={14}
            className={`transition-transform ${showBackupLib ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {showBackupLib && (
        <section className="mt-2 bg-white rounded-[22px] border border-[#D5E0E8] p-5 animate-pop-subtle">
          <div className="text-[13px] text-[#566875] mb-3">
            Картинки из библиотеки помогают быстро протестировать игру. Кнопка «Открыть в Figma» разблокируется после загрузки 4 своих файлов.
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {READY_ASSET_LIBRARY.map((item) => {
              const slotTpl = ASSET_TEMPLATES.find((t) => t.slotId === item.slotId)!;
              const currentAsset = assets.find((a) => a.slotId === item.slotId);
              const isSelected = currentAsset?.fileName === item.fileName && currentAsset?.isCustom;
              const isActiveSlot = !isStyleStep && item.slotId === tpl.slotId;
              const isBusy = applyingLibId === item.id;
              return (
                <div
                  key={item.id}
                  className={`p-3 rounded-2xl border flex flex-col justify-between gap-2 ${
                    isSelected
                      ? 'border-[#25A177] bg-[#EFFAF5]'
                      : isActiveSlot
                      ? 'border-[#04898E] bg-[#F4FBFB]'
                      : 'border-[#E5EDF2] bg-[#F8FBFD]'
                  }`}
                >
                  <div>
                    <div className="h-20 rounded-xl bg-white border border-[#E5EDF2] flex items-center justify-center p-1.5 mb-2 overflow-hidden">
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
                    <div className="text-[13px] font-bold text-[#1D2A35] truncate">{item.label}</div>
                    <div className="text-[11px] text-[#566875]">{slotTpl.shortTitle}</div>
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleApplyLibraryAsset(item)}
                    className={`w-full h-8 px-2 rounded-lg text-[12px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                      isSelected
                        ? 'bg-[#DDF4ED] text-[#134734] border border-[#25A177]/45'
                        : 'bg-[#04898E] hover:bg-[#03767A] text-white'
                    }`}
                  >
                    {isSelected && <CheckCircle2 size={12} />}
                    <span>{isBusy ? '…' : isSelected ? 'В игре' : 'Выбрать'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
