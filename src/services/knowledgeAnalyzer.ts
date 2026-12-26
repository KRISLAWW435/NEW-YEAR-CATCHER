import { ImportedParticipant, LearningEvent, TrackChoice } from '../types';
import { DIAGNOSTIC_TASKS, LAB_TASKS } from '../data/curriculum';

export type SkillLevel = 'strong' | 'developing' | 'needs_support' | 'no_data';

export interface SkillMetric {
  id: string;
  domain: 'coding' | 'design';
  label: string;
  level: SkillLevel;
  scorePct: number | null;
  statusText: string;
  evidence: string;
}

export interface TimelineStage {
  id: string;
  title: string;
  status: 'done' | 'in_progress' | 'not_started';
  statusText: string;
  detail: string;
  friction?: string;
}

export interface ImplicitCheckInsight {
  id: string;
  domain: 'coding' | 'design';
  skill: string;
  stepId: string;
  prompt: string;
  choiceLabel: string;
  optimal: boolean;
  switchedCount: number;
}

export interface DifficultyItem {
  id: string;
  domain: 'coding' | 'design' | 'general';
  title: string;
  severity: 'attention' | 'watch';
  evidence: string;
  suggestedQuestion: string;
}

export interface StudentAnalysisReport {
  track: TrackChoice | 'unset';
  trackLabel: string;
  overallStatus: 'confident' | 'progressing' | 'needs_support' | 'early';
  overallLabel: string;
  overallSummary: string;
  primaryDomain: 'coding' | 'design' | 'both';
  codingSkills: SkillMetric[];
  designSkills: SkillMetric[];
  timeline: TimelineStage[];
  difficulties: DifficultyItem[];
  errorBreakdown: { type: string; count: number; tip: string }[];
  implicitChecks: ImplicitCheckInsight[];
  suggestedQuestions: string[];
  manualSavesCount: number;
  codingScorePct: number | null;
  designScorePct: number | null;
}

const ERROR_EXPLANATIONS: Record<string, string> = {
  IndentationError: 'Путаница с отступами внутри if / def (4 пробела).',
  SyntaxError: 'Пропущено двоеточие, кавычка или скобка.',
  NameError: 'Опечатка в имени переменной или обращение до создания.',
  TypeError: 'Смешивание текста и числа или неверное число аргументов.',
  AttributeError: 'Обращение к несуществующему свойству объекта.',
  Logic: 'Код запускается, но игровое условие выполнено не полностью.',
};

const CORE_DESIGN_SLOTS = ['background', 'player', 'gift', 'hazard'] as const;

function levelFromPct(pct: number | null): { level: SkillLevel; statusText: string } {
  if (pct === null) return { level: 'no_data', statusText: 'Мало данных' };
  if (pct >= 75) return { level: 'strong', statusText: 'Уверенно' };
  if (pct >= 45) return { level: 'developing', statusText: 'Развивается' };
  return { level: 'needs_support', statusText: 'Нужна практика' };
}

function clampPct(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

function extractImplicitChecks(events: LearningEvent[]): ImplicitCheckInsight[] {
  const byId = new Map<string, { event: LearningEvent; count: number }>();
  for (const ev of events) {
    if (ev.type !== 'implicit_check') continue;
    const key = String(ev.payload?.checkId ?? ev.taskId ?? ev.id);
    const prev = byId.get(key);
    byId.set(key, { event: ev, count: (prev?.count ?? 0) + 1 });
  }
  return Array.from(byId.entries()).map(([id, { event, count }]) => ({
    id,
    domain: event.payload?.domain === 'design' ? 'design' : 'coding',
    skill: String(event.payload?.skill ?? 'Общий навык'),
    stepId: String(event.taskId ?? ''),
    prompt: String(event.payload?.promptShort ?? id),
    choiceLabel: String(event.payload?.choiceLabel ?? 'Выбор сделан'),
    optimal: Boolean(event.payload?.optimal),
    switchedCount: Math.max(0, count - 1),
  }));
}

function maxHintLevelByTask(events: LearningEvent[]): Map<string, 1 | 2 | 3> {
  const map = new Map<string, 1 | 2 | 3>();
  for (const ev of events) {
    if (ev.type !== 'hint_opened' || !ev.taskId) continue;
    const raw = Number(ev.payload?.level ?? 3);
    const lvl: 1 | 2 | 3 = raw === 1 ? 1 : raw === 2 ? 2 : 3;
    if (lvl > (map.get(ev.taskId) ?? 0)) {
      map.set(ev.taskId, lvl);
    }
  }
  return map;
}

function isLibraryOrigin(asset: ImportedParticipant['assets'][number]): boolean {
  if (asset.origin === 'library') return true;
  if (asset.origin === 'upload') return false;
  return /winter_forest_bg|hero_snowman|hero_penguin|gift_box|gift_bag|hazard_icicle/i.test(
    asset.fileName || ''
  );
}

export function analyzeStudent(p: ImportedParticipant): StudentAnalysisReport {
  const track: TrackChoice | 'unset' = p.profile.track ?? 'unset';
  const trackLabel =
    track === 'coding'
      ? 'Разработка (Python)'
      : track === 'design'
      ? 'Дизайн игры'
      : track === 'mixed'
      ? 'Смешанный (код + дизайн)'
      : 'Роль ещё не выбрана';

  const primaryDomain: 'coding' | 'design' | 'both' =
    track === 'design' ? 'design' : track === 'coding' ? 'coding' : 'both';

  const events = p.events ?? [];
  const attempts = p.attempts ?? [];
  const diagArr = Object.values(p.progress.diagnosticAnswers ?? {});
  const implicitChecks = extractImplicitChecks(events);
  const hintByTask = maxHintLevelByTask(events);
  const manualSavesCount = events.filter((e) => e.type === 'profile_saved').length;

  // --- Diagnostic analysis ---
  const codingDiag = diagArr.filter((d) => !d.taskId.toLowerCase().includes('design'));
  const designDiag = diagArr.filter((d) => d.taskId.toLowerCase().includes('design'));
  const diagWrongTopics = Array.from(new Set(diagArr.filter((d) => !d.correct).map((d) => d.topic)));

  const diagByTopic = (keywords: string[]) => {
    const matched = diagArr.filter((d) => {
      const hay = `${d.topic} ${d.taskId}`.toLowerCase();
      return keywords.some((k) => hay.includes(k));
    });
    if (matched.length === 0) return null;
    const right = matched.filter((d) => d.correct && !d.hintUsed).length;
    const assisted = matched.filter((d) => d.correct && d.hintUsed).length;
    return {
      total: matched.length,
      right,
      assisted,
      pct: clampPct(((right + assisted * 0.65) / matched.length) * 100),
    };
  };

  // --- Coding error breakdown ---
  const errorCounts: Record<string, number> = {};
  for (const a of attempts) {
    if (!a.success) {
      const key = a.errorType || 'Logic';
      errorCounts[key] = (errorCounts[key] || 0) + 1;
    }
  }
  const errorBreakdown = Object.entries(errorCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([type, count]) => ({
      type,
      count,
      tip: ERROR_EXPLANATIONS[type] || 'Разобрать строку с ошибкой вместе с учеником.',
    }));

  const failedAttempts = attempts.filter((a) => !a.success);
  const fixedAfterErrorCount = attempts.filter((a) => a.fixedAfterError).length;
  const completedCoreCoding = LAB_TASKS.filter(
    (t) => !t.isOptional && p.progress.completedTasks.includes(t.id)
  );
  const coreCodingTotal = LAB_TASKS.filter((t) => !t.isOptional).length;
  const codingChecks = implicitChecks.filter((c) => c.domain === 'coding');
  const designChecks = implicitChecks.filter((c) => c.domain === 'design');

  // --- Coding skills ---
  const varsDiag = diagByTopic(['перемен', 'score', 'print', '+=', '-=', 'variable']);
  const varsCheck = codingChecks.filter((c) => c.skill.includes('Перемен') || c.skill.includes('Очк'));
  const varsPct = (() => {
    const parts: number[] = [];
    if (varsDiag) parts.push(varsDiag.pct);
    if (varsCheck.length) parts.push((varsCheck.filter((c) => c.optimal).length / varsCheck.length) * 100);
    if (p.progress.completedTasks.includes('task-3')) parts.push(85);
    return parts.length ? clampPct(parts.reduce((a, b) => a + b, 0) / parts.length) : null;
  })();

  const ifDiag = diagByTopic(['if', 'услов', 'отступ', 'indent', 'двоеточ']);
  const indentErrors = (errorCounts.IndentationError ?? 0) + (errorCounts.SyntaxError ?? 0);
  const ifPct = (() => {
    const parts: number[] = [];
    if (ifDiag) parts.push(ifDiag.pct);
    if (attempts.length > 0) {
      const penalty = Math.min(60, indentErrors * 15);
      parts.push(Math.max(20, 95 - penalty));
    }
    return parts.length ? clampPct(parts.reduce((a, b) => a + b, 0) / parts.length) : null;
  })();

  const loopDone =
    p.progress.completedTasks.includes('task-1') || p.progress.completedTasks.includes('task-2');
  const loopAttempts = attempts.filter((a) => a.taskId === 'task-1' || a.taskId === 'task-2');
  const loopPct = (() => {
    if (!loopDone && loopAttempts.length === 0) return null;
    const base =
      (p.progress.completedTasks.includes('task-1') ? 50 : 0) +
      (p.progress.completedTasks.includes('task-2') ? 50 : 0);
    const failPenalty = Math.min(25, loopAttempts.filter((a) => !a.success).length * 6);
    const hintPenalty =
      (hintByTask.get('task-1') === 3 ? 15 : 0) + (hintByTask.get('task-2') === 3 ? 15 : 0);
    return clampPct(Math.max(20, base - failPenalty - hintPenalty));
  })();

  const collisionDone =
    p.progress.completedTasks.includes('task-3') || p.progress.completedTasks.includes('task-4');
  const collisionChecks = codingChecks.filter(
    (c) => c.skill.includes('Столкнов') || c.skill.includes('Баланс') || c.skill.includes('Жизн')
  );
  const collisionPct = (() => {
    const parts: number[] = [];
    if (collisionDone) {
      parts.push(
        (p.progress.completedTasks.includes('task-3') ? 50 : 0) +
          (p.progress.completedTasks.includes('task-4') ? 50 : 0)
      );
    }
    if (collisionChecks.length) {
      parts.push((collisionChecks.filter((c) => c.optimal).length / collisionChecks.length) * 100);
    }
    return parts.length ? clampPct(parts.reduce((a, b) => a + b, 0) / parts.length) : null;
  })();

  const level3Count = Array.from(hintByTask.values()).filter((l) => l === 3).length;
  const level2Count = Array.from(hintByTask.values()).filter((l) => l === 2).length;
  const level1Count = Array.from(hintByTask.values()).filter((l) => l === 1).length;
  const codingIndependencePct =
    completedCoreCoding.length === 0 && attempts.length === 0
      ? null
      : clampPct(100 - level3Count * 24 - level2Count * 10 - level1Count * 4);

  const debugPct = (() => {
    if (attempts.length === 0) return null;
    if (failedAttempts.length === 0) return 95;
    const ratio = fixedAfterErrorCount / failedAttempts.length;
    return clampPct(30 + ratio * 70);
  })();

  const codingSkills: SkillMetric[] = [
    {
      id: 'vars',
      domain: 'coding',
      label: 'Переменные и очки',
      scorePct: varsPct,
      ...levelFromPct(varsPct),
      evidence: varsDiag
        ? `Разминка: ${varsDiag.right}/${varsDiag.total} без подсказки${varsCheck.length ? ` · Игровой выбор: ${varsCheck.filter((c) => c.optimal).length}/${varsCheck.length}` : ''}.`
        : p.progress.completedTasks.includes('task-3')
        ? 'Шаг со счётом выполнен в лаборатории.'
        : 'Пока нет выполненных шагов с переменными.',
    },
    {
      id: 'conditions',
      domain: 'coding',
      label: 'Условия if и отступы',
      scorePct: ifPct,
      ...levelFromPct(ifPct),
      evidence:
        ifDiag || attempts.length > 0
          ? `Ошибок отступов/синтаксиса: ${indentErrors}${ifDiag ? ` · Разминка по if: ${ifDiag.right}/${ifDiag.total} чисто` : ''}.`
          : 'Пока нет запусков кода с условиями.',
    },
    {
      id: 'loop',
      domain: 'coding',
      label: 'Игровой цикл и движение',
      scorePct: loopPct,
      ...levelFromPct(loopPct),
      evidence:
        loopDone || loopAttempts.length > 0
          ? `Движение: ${p.progress.completedTasks.includes('task-1') ? 'готово' : 'в работе'} · Падение: ${p.progress.completedTasks.includes('task-2') ? 'готово' : 'в работе'} · Попыток: ${loopAttempts.length}.`
          : 'Шаги движения и падения ещё не начаты.',
    },
    {
      id: 'collisions',
      domain: 'coding',
      label: 'Столкновения и жизни',
      scorePct: collisionPct,
      ...levelFromPct(collisionPct),
      evidence:
        collisionDone || collisionChecks.length
          ? `Шаги 3–4: ${[p.progress.completedTasks.includes('task-3'), p.progress.completedTasks.includes('task-4')].filter(Boolean).length}/2${collisionChecks.length ? ` · Игровые решения: ${collisionChecks.filter((c) => c.optimal).length}/${collisionChecks.length}` : ''}.`
          : 'Логика столкновений и конца игры ещё впереди.',
    },
    {
      id: 'coding_autonomy',
      domain: 'coding',
      label: 'Самостоятельность в коде',
      scorePct: codingIndependencePct,
      ...levelFromPct(codingIndependencePct),
      evidence:
        codingIndependencePct === null
          ? 'Недостаточно запусков для оценки.'
          : level3Count > 0
          ? `Открыто готовых решений (Ур. 3): ${level3Count}, первых строк (Ур. 2): ${level2Count}.`
          : hintByTask.size > 0
          ? `Полные решения не открывались; мягкие подсказки на ${hintByTask.size} шагах.`
          : 'Все начатые шаги пройдены без открытия подсказок.',
    },
    {
      id: 'debugging',
      domain: 'coding',
      label: 'Отладка и исправление ошибок',
      scorePct: debugPct,
      ...levelFromPct(debugPct),
      evidence:
        attempts.length === 0
          ? 'Запусков кода пока не было.'
          : failedAttempts.length === 0
          ? `Все ${attempts.length} запусков прошли чисто.`
          : `Ошибок при запуске: ${failedAttempts.length}, самостоятельных исправлений: ${fixedAfterErrorCount}.`,
    },
  ];

  // --- Design skills ---
  const gameStyle = p.project.settings?.gameStyle;
  const styleLockedEvents = events.filter((e) => e.type === 'style_locked');
  const styleLocked = Boolean(gameStyle?.locked) || styleLockedEvents.length > 0;
  const styleCustomCount = [
    gameStyle?.moodCustom?.trim(),
    gameStyle?.paletteCustom?.trim(),
    gameStyle?.artStyleCustom?.trim(),
  ].filter(Boolean).length;

  const coreAssets = CORE_DESIGN_SLOTS.map((slotId) => p.assets.find((a) => a.slotId === slotId));
  const ownUploads = coreAssets.filter((a) => a && a.isCustom && !isLibraryOrigin(a));
  const libraryPicked = coreAssets.filter((a) => a && a.isCustom && isLibraryOrigin(a));
  const libraryPickEvents = events.filter((e) => e.type === 'asset_library_picked').length;

  const contrastEvents = events.filter((e) => e.type === 'design_contrast_checked');
  const goodContrastCount = contrastEvents.filter(
    (e) => e.payload?.rating === 'great' || e.payload?.rating === 'ok'
  ).length;
  const lowContrastCount = contrastEvents.filter((e) => e.payload?.rating === 'low').length;

  const checkToggles = events.filter((e) => e.type === 'design_check_toggled' && e.payload?.checked);
  const designStarted =
    styleLocked ||
    ownUploads.length > 0 ||
    libraryPicked.length > 0 ||
    designChecks.length > 0 ||
    events.some((e) => e.type === 'screen_visited' && e.payload?.screen === 'assets');

  const stylePct = !styleLocked && !gameStyle
    ? null
    : clampPct((styleLocked ? 70 : 30) + Math.min(30, styleCustomCount * 15));

  const compositionChecks = designChecks.filter((c) => c.skill.includes('Композ') || c.skill.includes('Фон'));
  const compPct =
    compositionChecks.length > 0
      ? clampPct((compositionChecks.filter((c) => c.optimal).length / compositionChecks.length) * 100)
      : p.assets.some((a) => a.slotId === 'background' && a.isCustom)
      ? 70
      : null;

  const contrastChecks = designChecks.filter((c) => c.skill.includes('Контраст') || c.skill.includes('Читаем'));
  const contrastPct = (() => {
    const parts: number[] = [];
    if (contrastChecks.length) {
      parts.push((contrastChecks.filter((c) => c.optimal).length / contrastChecks.length) * 100);
    }
    if (contrastEvents.length) {
      parts.push((goodContrastCount / contrastEvents.length) * 100);
    }
    return parts.length ? clampPct(parts.reduce((a, b) => a + b, 0) / parts.length) : null;
  })();

  const pngPrepPct = !designStarted
    ? null
    : (() => {
        const parts: number[] = [];
        if (designDiag.length) {
          parts.push((designDiag.filter((d) => d.correct).length / designDiag.length) * 100);
        }
        const totalPrepared = ownUploads.length + libraryPicked.length;
        parts.push((totalPrepared / 4) * 100);
        if (checkToggles.length > 0) parts.push(Math.min(100, 50 + checkToggles.length * 10));
        return clampPct(parts.reduce((a, b) => a + b, 0) / parts.length);
      })();

  const designDecisionPct =
    designChecks.length === 0
      ? null
      : clampPct((designChecks.filter((c) => c.optimal).length / designChecks.length) * 100);

  const designAutonomyPct = !designStarted
    ? null
    : clampPct(
        ownUploads.length * 25 +
          Math.min(15, styleCustomCount * 5) -
          Math.min(20, libraryPickEvents * 4)
      );

  const designSkills: SkillMetric[] = [
    {
      id: 'style_unity',
      domain: 'design',
      label: 'Единство стиля',
      scorePct: stylePct,
      ...levelFromPct(stylePct),
      evidence: styleLocked
        ? `Стиль зафиксирован${gameStyle?.styleCode ? ` (${gameStyle.styleCode})` : ''}, своих полей: ${styleCustomCount}.`
        : gameStyle
        ? 'Конструктор стиля открывался, но стиль ещё не зафиксирован.'
        : 'Шаг «Собери стиль игры» пока не пройден.',
    },
    {
      id: 'composition',
      domain: 'design',
      label: 'Композиция арены',
      scorePct: compPct,
      ...levelFromPct(compPct),
      evidence: compositionChecks.length
        ? `Игровой выбор по фону: ${compositionChecks.filter((c) => c.optimal).length}/${compositionChecks.length} удачных.`
        : compPct !== null
        ? 'Фон добавлен в студию, но игровой выбор по композиции не отмечен.'
        : 'Пока нет данных по композиции фона.',
    },
    {
      id: 'contrast',
      domain: 'design',
      label: 'Читаемость и контраст',
      scorePct: contrastPct,
      ...levelFromPct(contrastPct),
      evidence:
        contrastPct === null
          ? 'Проверка контраста ещё не проводилась.'
          : `Проверки контраста: ${goodContrastCount} удачных, ${lowContrastCount} слабых${contrastChecks.length ? ` · Выбор: ${contrastChecks.filter((c) => c.optimal).length}/${contrastChecks.length}` : ''}.`,
    },
    {
      id: 'asset_prep',
      domain: 'design',
      label: 'Подготовка файлов (PNG и форматы)',
      scorePct: pngPrepPct,
      ...levelFromPct(pngPrepPct),
      evidence: !designStarted
        ? 'Студия дизайна ещё не открывалась.'
        : `Готово слотов: ${ownUploads.length + libraryPicked.length}/4 · Самопроверок отмечено: ${checkToggles.length}.`,
    },
    {
      id: 'design_choices',
      domain: 'design',
      label: 'Осознанность дизайн-решений',
      scorePct: designDecisionPct,
      ...levelFromPct(designDecisionPct),
      evidence:
        designChecks.length === 0
          ? 'Творческие мини-выборы в студии ещё не пройдены.'
          : `Осознанных решений: ${designChecks.filter((c) => c.optimal).length} из ${designChecks.length}.`,
    },
    {
      id: 'design_autonomy',
      domain: 'design',
      label: 'Авторство (свои загрузки)',
      scorePct: designAutonomyPct,
      ...levelFromPct(designAutonomyPct),
      evidence: !designStarted
        ? 'Нет данных о загрузке графики.'
        : `Свои загрузки: ${ownUploads.length}/4 · Из библиотеки студии: ${libraryPicked.length}.`,
    },
  ];

  // --- Timeline ---
  const diagCorrect = diagArr.filter((d) => d.correct).length;
  const diagVisited = diagArr.length > 0 || p.progress.diagnosticCompleted;
  const roleVisited = track !== 'unset';
  const assemblyTested =
    p.progress.assemblyChecksPassed.length > 0 || events.some((e) => e.type === 'project_tested');
  const exported = events.some((e) => e.type === 'project_exported');

  const timeline: TimelineStage[] = [
    {
      id: 'stage-diagnostic',
      title: 'Разминка',
      status: p.progress.diagnosticCompleted ? 'done' : diagVisited ? 'in_progress' : 'not_started',
      statusText: p.progress.diagnosticCompleted
        ? 'Пройдено'
        : diagVisited
        ? 'В процессе'
        : 'Не начато',
      detail: diagArr.length
        ? `Ответов: ${diagArr.length} · Верно: ${diagCorrect}${diagWrongTopics.length ? ` · Ошибки в: ${diagWrongTopics.join(', ')}` : ''}`
        : 'Ответов пока нет.',
      friction:
        diagWrongTopics.length >= 2 ? `Сложности с темами: ${diagWrongTopics.join(', ')}` : undefined,
    },
    {
      id: 'stage-role',
      title: 'Выбор роли',
      status: roleVisited ? 'done' : 'not_started',
      statusText: roleVisited ? 'Выбрано' : 'Ожидает',
      detail: roleVisited ? `Выбран путь: ${trackLabel}.` : 'Ученик ещё не выбрал роль.',
    },
    ...(track !== 'design'
      ? [
          {
            id: 'stage-lab',
            title: 'Код игры (Python)',
            status:
              completedCoreCoding.length >= coreCodingTotal
                ? ('done' as const)
                : attempts.length > 0 || p.progress.completedTasks.length > 0
                ? ('in_progress' as const)
                : ('not_started' as const),
            statusText:
              completedCoreCoding.length >= coreCodingTotal
                ? 'Завершено'
                : attempts.length > 0
                ? 'В работе'
                : 'Не начато',
            detail: `Основных шагов: ${completedCoreCoding.length}/${coreCodingTotal} · Запусков: ${attempts.length} · Ошибок: ${failedAttempts.length} · Исправлено: ${fixedAfterErrorCount}`,
            friction:
              level3Count >= 2
                ? `Открыто готовое решение на ${level3Count} шагах.`
                : errorBreakdown[0] && errorBreakdown[0].count >= 2
                ? `Чаще всего встречалась ошибка ${errorBreakdown[0].type} (${errorBreakdown[0].count}×).`
                : undefined,
          },
        ]
      : []),
    ...(track !== 'coding'
      ? [
          {
            id: 'stage-assets',
            title: 'Студия дизайна',
            status: p.progress.completedStages.includes('stage-assets') || ownUploads.length === 4
              ? ('done' as const)
              : designStarted
              ? ('in_progress' as const)
              : ('not_started' as const),
            statusText:
              p.progress.completedStages.includes('stage-assets') || ownUploads.length === 4
                ? 'Завершено'
                : designStarted
                ? 'В работе'
                : 'Не начато',
            detail: `Стиль: ${styleLocked ? 'зафиксирован' : 'не зафиксирован'} · Свои файлы: ${ownUploads.length}/4 · Библиотека: ${libraryPicked.length}`,
            friction:
              lowContrastCount > 0
                ? `Замечен слабый контраст (${lowContrastCount}×).`
                : libraryPicked.length >= 3 && ownUploads.length === 0
                ? 'Использованы готовые картинки вместо собственных.'
                : undefined,
          },
        ]
      : []),
    {
      id: 'stage-assembly',
      title: 'Сборка и тест игры',
      status: p.progress.projectCompleted
        ? 'done'
        : assemblyTested
        ? 'in_progress'
        : 'not_started',
      statusText: p.progress.projectCompleted
        ? 'Готово'
        : assemblyTested
        ? 'В работе'
        : 'Не начато',
      detail: `Автопроверок пройдено: ${p.progress.assemblyChecksPassed.length} · Ручных сохранений профиля: ${manualSavesCount}.`,
    },
    {
      id: 'stage-final',
      title: 'Финал и экспорт',
      status: p.progress.projectCompleted || exported ? 'done' : 'not_started',
      statusText: p.progress.projectCompleted || exported ? 'Завершено' : 'Впереди',
      detail: exported
        ? 'Итоговый проект экспортирован.'
        : p.progress.projectCompleted
        ? 'Финальный экран открыт, экспорт ещё не выполнен.'
        : 'Урок ещё не дошёл до финала.',
    },
  ];

  // --- Aggregate difficulty zones & suggested oral questions ---
  const difficulties: DifficultyItem[] = [];
  if (diagWrongTopics.length > 0) {
    difficulties.push({
      id: 'diff-diag',
      domain: 'coding',
      title: `Пробелы в разминке: ${diagWrongTopics.join(', ')}`,
      severity: diagWrongTopics.length >= 2 ? 'attention' : 'watch',
      evidence: `Ошибки в диагностике зафиксированы в ${diagWrongTopics.length} темах.`,
      suggestedQuestion: `Можешь своими словами объяснить, как работает тема «${diagWrongTopics[0]}» в нашей игре?`,
    });
  }
  if (errorBreakdown[0] && errorBreakdown[0].count >= 2) {
    difficulties.push({
      id: 'diff-top-error',
      domain: 'coding',
      title: `Повторяющаяся ошибка ${errorBreakdown[0].type} (${errorBreakdown[0].count}×)`,
      severity: errorBreakdown[0].count >= 3 ? 'attention' : 'watch',
      evidence: errorBreakdown[0].tip,
      suggestedQuestion: `Как ты обычно проверяешь код, когда появляется ошибка ${errorBreakdown[0].type}?`,
    });
  }
  if (level3Count >= 2) {
    const names = Array.from(hintByTask.entries())
      .filter(([, l]) => l === 3)
      .map(([id]) => LAB_TASKS.find((t) => t.id === id)?.shortTitle || id);
    difficulties.push({
      id: 'diff-hints-3',
      domain: 'coding',
      title: 'Опора на готовое решение (Ур. 3)',
      severity: 'attention',
      evidence: `Полное решение открывалось на шагах: ${names.join(', ')}.`,
      suggestedQuestion: `В шаге «${names[0]}» какую строчку ты бы написал первым без подсказки?`,
    });
  }
  for (const ch of implicitChecks.filter((c) => !c.optimal)) {
    difficulties.push({
      id: `diff-check-${ch.id}`,
      domain: ch.domain,
      title: `Незаметный выбор: ${ch.skill}`,
      severity: 'watch',
      evidence: `Вопрос: «${ch.prompt}» · Выбрано: «${ch.choiceLabel}»${ch.switchedCount > 0 ? ` (менял ответ ${ch.switchedCount}×)` : ''}.`,
      suggestedQuestion:
        ch.domain === 'design'
          ? `Почему в игре важно думать о «${ch.skill.toLowerCase()}»? Что изменилось бы для игрока?`
          : `Что произойдёт в игре, если изменить логику в теме «${ch.skill.toLowerCase()}»?`,
    });
  }
  if (track !== 'coding' && lowContrastCount > 0) {
    difficulties.push({
      id: 'diff-contrast',
      domain: 'design',
      title: 'Сливается герой или предмет с фоном',
      severity: 'attention',
      evidence: `Проверка контраста показала слабую читаемость ${lowContrastCount} раз.`,
      suggestedQuestion: 'Как сделать так, чтобы подарок и льдина были видны с первой секунды на твоём фоне?',
    });
  }
  if (track !== 'coding' && designStarted && ownUploads.length < 4 && libraryPicked.length >= 2) {
    difficulties.push({
      id: 'diff-library',
      domain: 'design',
      title: 'Опора на готовые картинки библиотеки',
      severity: 'watch',
      evidence: `Своих загрузок: ${ownUploads.length}/4, из библиотеки студии: ${libraryPicked.length}.`,
      suggestedQuestion: 'Что было самым сложным в создании или вырезке своей картинки в Flow/Photoroom?',
    });
  }
  if (track !== 'design' && completedCoreCoding.length >= 2 && !p.progress.projectCompleted) {
    difficulties.push({
      id: 'diff-finish',
      domain: 'general',
      title: 'Сборка или финал ещё не завершены',
      severity: 'watch',
      evidence: `Код продвинут (${completedCoreCoding.length}/${coreCodingTotal}), финальный тест игры впереди.`,
      suggestedQuestion: 'Давай вместе запустим собранную игру и проверим, как ведут себя очки и жизни?',
    });
  }

  // --- Overall score & summary ---
  const avgDefined = (items: SkillMetric[]) => {
    const vals = items.map((i) => i.scorePct).filter((v): v is number => v !== null);
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  };
  const codingScorePct = avgDefined(codingSkills);
  const designScorePct = avgDefined(designSkills);

  const relevantScore =
    primaryDomain === 'coding'
      ? codingScorePct
      : primaryDomain === 'design'
      ? designScorePct
      : codingScorePct !== null && designScorePct !== null
      ? Math.round((codingScorePct + designScorePct) / 2)
      : codingScorePct ?? designScorePct;

  const totalSignal = diagArr.length + attempts.length + ownUploads.length + libraryPicked.length + implicitChecks.length;
  let overallStatus: StudentAnalysisReport['overallStatus'] = 'early';
  let overallLabel = 'Начало урока';
  if (totalSignal < 2) {
    overallStatus = 'early';
    overallLabel = 'Начало урока';
  } else if ((relevantScore ?? 0) >= 75 && difficulties.filter((d) => d.severity === 'attention').length === 0) {
    overallStatus = 'confident';
    overallLabel = 'Идёт уверенно';
  } else if ((relevantScore ?? 0) >= 48) {
    overallStatus = 'progressing';
    overallLabel = 'Разбирается в процессе';
  } else {
    overallStatus = 'needs_support';
    overallLabel = 'Нужна поддержка';
  }

  const summaryParts: string[] = [];
  if (overallStatus === 'early') {
    summaryParts.push(
      `Ученик только начал маршрут (${Math.round(p.session.activeSeconds / 60)} мин активности) — пока накоплено мало действий для точного вывода.`
    );
  } else {
    summaryParts.push(`Трек: ${trackLabel}. ${overallLabel}.`);
    if (track !== 'design') {
      summaryParts.push(
        `По Python выполнено ${completedCoreCoding.length}/${coreCodingTotal} основных шагов, ошибок: ${failedAttempts.length}, самостоятельных исправлений: ${fixedAfterErrorCount}.`
      );
    }
    if (track !== 'coding') {
      summaryParts.push(
        `По дизайну: стиль ${styleLocked ? 'зафиксирован' : 'в работе'}, своих загрузок ${ownUploads.length}/4, из библиотеки ${libraryPicked.length}.`
      );
    }
  }
  if (difficulties.length > 0) {
    summaryParts.push(`Точки внимания: ${difficulties.slice(0, 2).map((d) => d.title.toLowerCase()).join('; ')}.`);
  } else if (overallStatus !== 'early') {
    summaryParts.push('Критических затруднений не зафиксировано.');
  }

  const suggestedQuestions = Array.from(
    new Set(
      difficulties.map((d) => d.suggestedQuestion).concat(
        track === 'design'
          ? ['Какой элемент твоей игры получился самым заметным для игрока?']
          : ['Какая строка кода в твоей игре отвечает за самое интересное правило?']
      )
    )
  ).slice(0, 4);

  return {
    track,
    trackLabel,
    overallStatus,
    overallLabel,
    overallSummary: summaryParts.join(' '),
    primaryDomain,
    codingSkills,
    designSkills,
    timeline,
    difficulties,
    errorBreakdown,
    implicitChecks,
    suggestedQuestions,
    manualSavesCount,
    codingScorePct,
    designScorePct,
  };
}
