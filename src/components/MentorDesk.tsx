import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  CheckSquare,
  Circle,
  Clock,
  Code2,
  Columns2,
  Compass,
  Download,
  FileArchive,
  FileText,
  Flame,
  HelpCircle,
  MessageSquarePlus,
  MinusCircle,
  Palette,
  Sparkles,
  Square,
  Trash2,
  TriangleAlert,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AssetRecord,
  AttemptRecord,
  ImportedParticipant,
  ImportReportItem,
  LearningEvent,
  MentorNote,
  Profile,
  ProgressRecord,
  ProjectRecord,
  SessionRecord,
} from '../types';
import { exportMentorReport, importMentorArchives } from '../services/exportService';
import { exportMentorPdfReport } from '../services/pdfReportService';
import { analyzeStudent, SkillMetric } from '../services/knowledgeAnalyzer';
import { createUid } from '../services/storageService';
import { AvatarIcon } from './AvatarIcon';
import { LAB_TASKS } from '../data/curriculum';

function formatDurationShort(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return '—';
  if (seconds < 60) return `${seconds} сек`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? `${m} мин ${s} с` : `${m} мин`;
}

interface MentorDeskProps {
  currentStudent: {
    profile: Profile;
    session: SessionRecord;
    progress: ProgressRecord;
    project: ProjectRecord;
    attempts: AttemptRecord[];
    events: LearningEvent[];
    assets: AssetRecord[];
    mentorNotes: MentorNote[];
  } | null;
  onAddMentorNote: (note: MentorNote) => void;
  onBack: () => void;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

interface TaskHintSummary {
  taskId: string;
  index: number;
  shortTitle: string;
  maxLevel: 1 | 2 | 3;
}

function summarizeHintLevels(events: LearningEvent[]): TaskHintSummary[] {
  const byTask = new Map<string, 1 | 2 | 3>();
  for (const ev of events) {
    if (ev.type !== 'hint_opened' || !ev.taskId) continue;
    const rawLevel = Number(ev.payload?.level ?? 3);
    const level: 1 | 2 | 3 = rawLevel === 1 ? 1 : rawLevel === 2 ? 2 : 3;
    const prev = byTask.get(ev.taskId) ?? 0;
    if (level > prev) {
      byTask.set(ev.taskId, level);
    }
  }

  return LAB_TASKS.filter((t) => byTask.has(t.id)).map((t) => ({
    taskId: t.id,
    index: t.index,
    shortTitle: t.shortTitle,
    maxLevel: byTask.get(t.id)!,
  }));
}

function buildRecommendations(p: ImportedParticipant): { text: string; evidence: string }[] {
  const recs: { text: string; evidence: string }[] = [];
  const diagArr = Object.values(p.progress.diagnosticAnswers);
  const wrongDiagTopics = Array.from(new Set(diagArr.filter((d) => !d.correct).map((d) => d.topic)));

  const failedAttempts = p.attempts.filter((a) => !a.success);
  const fixedCount = p.attempts.filter((a) => a.fixedAfterError).length;
  const customAssets = p.assets.filter((a) => a.isCustom).length;
  const hintSummary = summarizeHintLevels(p.events);
  const level3Tasks = hintSummary.filter((h) => h.maxLevel === 3);

  if (diagArr.length === 0) {
    recs.push({
      text: 'Недостаточно данных для оценки диагностики Python.',
      evidence: 'В архиве пока нет ответов по карточкам диагностики.',
    });
  } else if (wrongDiagTopics.length === 0) {
    recs.push({
      text: 'Базовые темы Python усвоены по выполненной диагностике.',
      evidence: `Все ${diagArr.length} карточек выполнены верно.`,
    });
  } else {
    recs.push({
      text: `Нужна дополнительная практика по темам: ${wrongDiagTopics.join(', ')}.`,
      evidence: `Ошибки в диагностике зафиксированы в ${wrongDiagTopics.length} темах.`,
    });
  }

  if (fixedCount > 0) {
    recs.push({
      text: 'Ученик успешно исправил первоначальную ошибку самостоятельно.',
      evidence: `Зафиксировано ${fixedCount} успешных исправлений после ошибки кода.`,
    });
  }

  if (level3Tasks.length >= 2) {
    recs.push({
      text: 'На нескольких шагах открывалось полное решение (Ур. 3) — стоит закрепить синтаксис устно.',
      evidence: `Уровень 3 открывался в шагах: ${level3Tasks.map((h) => `${h.index}. ${h.shortTitle}`).join(', ')}.`,
    });
  } else if (hintSummary.length > 0 && level3Tasks.length === 0) {
    const maxOpened = Math.max(...hintSummary.map((h) => h.maxLevel));
    recs.push({
      text: 'Ученик пользовался подсказками аккуратно, не открывая готовое решение целиком.',
      evidence: `Максимальный уровень подсказок: Ур. ${maxOpened} (идея или первая строка).`,
    });
  }

  const errorByType: Record<string, number> = {};
  for (const a of failedAttempts) {
    const key = a.errorType || 'Logic';
    errorByType[key] = (errorByType[key] || 0) + 1;
  }
  const topErr = Object.entries(errorByType).sort((a, b) => b[1] - a[1])[0];
  if (topErr && topErr[1] >= 2) {
    recs.push({
      text: `Рекомендуется разобрать ошибки типа ${topErr[0]}.`,
      evidence: `Этот тип ошибки встретился ${topErr[1]} раз при запуске кода.`,
    });
  }

  if (p.progress.completedTasks.length >= 6 && customAssets === 0) {
    recs.push({
      text: 'Программирование продвинуто хорошо, но своя графика ещё не загружена.',
      evidence: 'Используются стандартные изображения платформы.',
    });
  }

  if (p.progress.completedTasks.length >= 6 && !p.progress.projectCompleted) {
    recs.push({
      text: 'Проект почти готов, но финальное тестирование и экспорт не завершены.',
      evidence: `Выполнено ${p.progress.completedTasks.length} заданий, статус завершения не отмечен.`,
    });
  }

  return recs;
}

export const MentorDesk: React.FC<MentorDeskProps> = ({
  currentStudent,
  onAddMentorNote,
  onBack,
}) => {
  const [participants, setParticipants] = useState<ImportedParticipant[]>([]);
  const [importReport, setImportReport] = useState<ImportReportItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<'group' | 'compare' | 'single'>('single');
  const userPickedModeRef = useRef(false);
  const [importing, setImporting] = useState(false);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [showSecondaryDomain, setShowSecondaryDomain] = useState(false);

  // Auto-load current browser student into Mentor Desk so child stats appear immediately
  useEffect(() => {
    if (!currentStudent) return;
    const localId = currentStudent.profile.id;
    const localItem: ImportedParticipant = {
      participantId: localId,
      sourceFileName: 'Локальный браузер (IndexedDB)',
      importedAt: new Date().toISOString(),
      schemaVersion: currentStudent.profile.schemaVersion,
      warnings: [],
      profile: currentStudent.profile,
      session: currentStudent.session,
      progress: currentStudent.progress,
      project: currentStudent.project,
      attempts: currentStudent.attempts,
      events: currentStudent.events,
      assets: currentStudent.assets,
      mentorNotes: currentStudent.mentorNotes,
    };

    setParticipants((prev) => {
      if (prev.length === 0) {
        return [localItem];
      }
      const existingLocal = prev.find(
        (p) => p.participantId === localId && p.sourceFileName === 'Локальный браузер (IndexedDB)'
      );
      if (existingLocal) {
        return prev.map((p) => (p.participantId === localId ? localItem : p));
      }
      return prev;
    });
    setSelectedId((prevId) => prevId ?? localId);
    setCompareIds((prev) => (prev.length === 0 ? [localId] : prev));
  }, [currentStudent]);

  // Manual oral answer form
  const [noteQuestion, setNoteQuestion] = useState('');
  const [noteAnswer, setNoteAnswer] = useState('');
  const [noteCriterion, setNoteCriterion] = useState('Понимание переменных');
  const [noteResult, setNoteResult] = useState<MentorNote['result']>('understood');
  const [noteComment, setNoteComment] = useState('');

  const switchViewMode = (mode: 'group' | 'compare' | 'single') => {
    userPickedModeRef.current = true;
    setViewMode(mode);
  };

  const handleImportFiles = async (files: FileList | File[] | null) => {
    if (!files || !files.length) return;
    setImporting(true);
    try {
      const res = await importMentorArchives(files, participants);
      setParticipants(res.participants);
      setImportReport(res.report);
      const allIds = res.participants.map((p) => p.participantId);
      setCompareIds((prev) => Array.from(new Set([...prev.filter((id) => allIds.includes(id)), ...allIds])));
      if (res.participants.length > 0 && !selectedId) {
        setSelectedId(res.participants[0].participantId);
      }
      if (res.participants.length >= 2 && !userPickedModeRef.current) {
        setViewMode('group');
      }
    } finally {
      setImporting(false);
    }
  };

  const handleRemoveParticipant = (participantId: string) => {
    setParticipants((prev) => {
      const next = prev.filter((p) => p.participantId !== participantId);
      if (selectedId === participantId) {
        setSelectedId(next[0]?.participantId ?? null);
      }
      if (next.length <= 1 && viewMode !== 'single') {
        setViewMode('single');
      }
      return next;
    });
    setCompareIds((prev) => prev.filter((id) => id !== participantId));
  };

  const handleClearAllParticipants = () => {
    setParticipants([]);
    setCompareIds([]);
    setSelectedId(null);
    setImportReport([]);
    userPickedModeRef.current = false;
    setViewMode('single');
  };

  const toggleCompareId = (id: string) => {
    setCompareIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleDownloadPdf = async (target: ImportedParticipant[], singleStudentName?: string) => {
    if (!target.length || pdfGenerating) return;
    setPdfGenerating(true);
    try {
      await exportMentorPdfReport(target, { singleStudentName });
    } finally {
      setPdfGenerating(false);
    }
  };

  const handleLoadLocalStudent = () => {
    if (!currentStudent) return;
    const item: ImportedParticipant = {
      participantId: currentStudent.profile.id,
      sourceFileName: 'Локальный браузер (IndexedDB)',
      importedAt: new Date().toISOString(),
      schemaVersion: currentStudent.profile.schemaVersion,
      warnings: [],
      profile: currentStudent.profile,
      session: currentStudent.session,
      progress: currentStudent.progress,
      project: currentStudent.project,
      attempts: currentStudent.attempts,
      events: currentStudent.events,
      assets: currentStudent.assets,
      mentorNotes: currentStudent.mentorNotes,
    };
    setParticipants((prev) => {
      const without = prev.filter((p) => p.participantId !== item.participantId);
      return [item, ...without];
    });
    setCompareIds((prev) => (prev.includes(item.participantId) ? prev : [item.participantId, ...prev]));
    setSelectedId(item.participantId);
    setImportReport([
      {
        fileName: 'Текущая сессия ученика',
        status: 'imported',
        participantId: item.participantId,
        nickname: item.profile.nickname,
        message: 'Загружен профиль из этого браузера.',
        warnings: [],
      },
    ]);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !noteQuestion.trim() || !noteAnswer.trim()) return;
    const note: MentorNote = {
      id: createUid('note'),
      participantId: selectedId,
      question: noteQuestion.trim(),
      answerSummary: noteAnswer.trim(),
      criterion: noteCriterion,
      result: noteResult,
      comment: noteComment.trim(),
      createdAt: new Date().toISOString(),
    };

    setParticipants((prev) =>
      prev.map((p) =>
        p.participantId === selectedId ? { ...p, mentorNotes: [note, ...p.mentorNotes] } : p
      )
    );
    if (currentStudent?.profile.id === selectedId) {
      onAddMentorNote(note);
    }
    setNoteQuestion('');
    setNoteAnswer('');
    setNoteComment('');
  };

  const analyzedParticipants = useMemo(
    () =>
      participants.map((p) => ({
        participant: p,
        analysis: analyzeStudent(p),
      })),
    [participants]
  );

  const stats = useMemo(() => {
    const total = participants.length;
    const completed = participants.filter((p) => p.progress.projectCompleted).length;
    const diagDone = participants.filter((p) => p.progress.diagnosticCompleted).length;
    const customArt = participants.filter((p) => p.assets.some((a) => a.isCustom)).length;
    const coreCount = LAB_TASKS.filter((t) => !t.isOptional).length;
    const avgTaskPct = total
      ? Math.round(
          (participants.reduce(
            (sum, p) =>
              sum +
              Math.min(
                coreCount,
                p.progress.completedTasks.filter((id) => !LAB_TASKS.find((t) => t.id === id)?.isOptional).length
              ) /
                coreCount,
            0
          ) /
            total) *
            100
        )
      : 0;
    const medianMinutes = median(participants.map((p) => Math.round(p.session.activeSeconds / 60)));

    const errorCounts: Record<string, number> = {};
    const taskFailCounts: Record<string, number> = {};
    for (const p of participants) {
      for (const a of p.attempts) {
        if (!a.success) {
          const eType = a.errorType || 'RuntimeError';
          errorCounts[eType] = (errorCounts[eType] || 0) + 1;
          taskFailCounts[a.taskId] = (taskFailCounts[a.taskId] || 0) + 1;
        }
      }
    }

    const warmupTopicMap = new Map<
      string,
      {
        taskId: string;
        topic: string;
        wrongCount: number;
        attempts: number;
        studentsWithErrors: number;
        wrongReasonCounts: Map<string, number>;
      }
    >();
    let totalWarmupMistakesGroup = 0;
    let totalWarmupChecksGroup = 0;
    let totalLabMistakesGroup = 0;
    let totalLabAttemptsGroup = 0;
    const labStepMap = new Map<string, { taskId: string; title: string; errors: number; attempts: number; students: number }>();

    for (const { participant: p, analysis } of analyzedParticipants) {
      totalWarmupMistakesGroup += analysis.warmupStats.totalMistakes;
      totalWarmupChecksGroup += analysis.warmupStats.totalChecks;
      totalLabAttemptsGroup += p.attempts.length;
      totalLabMistakesGroup += p.attempts.filter((a) => !a.success).length;

      for (const w of analysis.warmupStats.items) {
        if (w.wrongCount <= 0) continue;
        const prev = warmupTopicMap.get(w.taskId);
        const reasonMap = prev?.wrongReasonCounts ?? new Map<string, number>();
        for (const wc of w.wrongChoices) {
          reasonMap.set(wc.label, (reasonMap.get(wc.label) ?? 0) + wc.count);
        }
        for (const ce of w.codeErrors) {
          reasonMap.set(ce.type, (reasonMap.get(ce.type) ?? 0) + ce.count);
        }
        warmupTopicMap.set(w.taskId, {
          taskId: w.taskId,
          topic: w.topic,
          wrongCount: (prev?.wrongCount ?? 0) + w.wrongCount,
          attempts: (prev?.attempts ?? 0) + w.attempts,
          studentsWithErrors: (prev?.studentsWithErrors ?? 0) + 1,
          wrongReasonCounts: reasonMap,
        });
      }

      for (const lt of analysis.labTaskStats) {
        if (lt.errors <= 0) continue;
        const prev = labStepMap.get(lt.taskId);
        labStepMap.set(lt.taskId, {
          taskId: lt.taskId,
          title: `${lt.index}. ${lt.shortTitle}`,
          errors: (prev?.errors ?? 0) + lt.errors,
          attempts: (prev?.attempts ?? 0) + lt.attempts,
          students: (prev?.students ?? 0) + 1,
        });
      }
    }

    const warmupGroupHotspots = Array.from(warmupTopicMap.values())
      .map((item) => {
        const topWrong = Array.from(item.wrongReasonCounts.entries()).sort((a, b) => b[1] - a[1])[0];
        return {
          taskId: item.taskId,
          topic: item.topic,
          wrongCount: item.wrongCount,
          attempts: item.attempts,
          studentsWithErrors: item.studentsWithErrors,
          topWrongLabel: topWrong ? `${topWrong[0]} (${topWrong[1]}×)` : undefined,
        };
      })
      .sort((a, b) => b.wrongCount - a.wrongCount || b.studentsWithErrors - a.studentsWithErrors);

    const labGroupHotspots = Array.from(labStepMap.values()).sort(
      (a, b) => b.errors - a.errors || b.students - a.students
    );

    const warmupAccs = analyzedParticipants
      .map((e) => e.analysis.warmupStats.accuracyPct)
      .filter((v): v is number => v !== null);
    const avgWarmupAcc = warmupAccs.length
      ? Math.round(warmupAccs.reduce((a, b) => a + b, 0) / warmupAccs.length)
      : null;

    const labAccs = analyzedParticipants
      .map((e) => e.analysis.overallStats.labSuccessRatePct)
      .filter((v): v is number => v !== null);
    const avgLabAcc = labAccs.length
      ? Math.round(labAccs.reduce((a, b) => a + b, 0) / labAccs.length)
      : null;

    return {
      total,
      completed,
      diagDone,
      customArt,
      avgTaskPct,
      medianMinutes,
      errorCounts,
      taskFailCounts,
      warmupGroupHotspots,
      totalWarmupMistakesGroup,
      totalWarmupChecksGroup,
      totalLabMistakesGroup,
      totalLabAttemptsGroup,
      labGroupHotspots,
      avgWarmupAcc,
      avgLabAcc,
    };
  }, [participants, analyzedParticipants]);

  const selectedEntry = analyzedParticipants.find((e) => e.participant.participantId === selectedId) ?? null;
  const selected = selectedEntry?.participant ?? null;
  const selectedAnalysis = selectedEntry?.analysis ?? null;
  const compareEntries = analyzedParticipants.filter((e) =>
    compareIds.includes(e.participant.participantId)
  );

  const renderSkillGroup = (title: string, icon: React.ReactNode, skills: SkillMetric[]) => (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2 text-[15px] font-bold text-[#26313B]">
        {icon}
        <span>{title}</span>
      </div>
      <div className="divide-y divide-[#E5EDF2] border border-[#E5EDF2] rounded-2xl bg-[#F9FBFD] overflow-hidden">
        {skills.map((s) => {
          const barColor =
            s.level === 'strong'
              ? 'bg-[#1E8261]'
              : s.level === 'developing'
              ? 'bg-[#04898E]'
              : s.level === 'needs_support'
              ? 'bg-[#C96B2B]'
              : 'bg-[#CBD8E1]';
          const statusColor =
            s.level === 'strong'
              ? 'text-[#1E8261]'
              : s.level === 'developing'
              ? 'text-[#04898E]'
              : s.level === 'needs_support'
              ? 'text-[#A64F14]'
              : 'text-[#6B7E8C]';
          const StatusIcon =
            s.level === 'strong'
              ? CheckCircle2
              : s.level === 'needs_support'
              ? TriangleAlert
              : s.level === 'developing'
              ? Compass
              : MinusCircle;

          return (
            <div key={s.id} className="p-3.5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[14px] font-semibold text-[#26313B]">{s.label}</div>
                <div className={`inline-flex items-center gap-1.5 text-[12.5px] font-semibold ${statusColor}`}>
                  <StatusIcon size={14} />
                  <span>{s.statusText}</span>
                  {s.scorePct !== null && (
                    <span className="font-mono tabular-nums text-[#566875]">· {s.scorePct}%</span>
                  )}
                </div>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#E5EDF2] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${barColor}`}
                  style={{ width: `${s.scorePct ?? 0}%` }}
                />
              </div>
              <div className="text-[12.5px] text-[#566875]">{s.evidence}</div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      className="relative z-10 max-w-[1360px] mx-auto px-6 py-8 animate-card-enter"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setIsDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        handleImportFiles(e.dataTransfer.files);
      }}
    >
      {/* Top Mentor Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <button
            onClick={onBack}
            className="mb-2 inline-flex items-center gap-1.5 text-[14px] font-medium text-[#566875] hover:text-[#26313B] cursor-pointer"
          >
            <ArrowLeft size={16} />
            <span>Вернуться в Student Space</span>
          </button>
          <h1 className="text-[32px] font-bold text-[#26313B]">MENTOR DESK</h1>
          <p className="text-[15.5px] text-[#566875]">
            Загрузи один или несколько ZIP-архивов учеников — сравнивай одновременно, смотри статистику группы и скачивай PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {currentStudent && (
            <button
              onClick={handleLoadLocalStudent}
              className="h-11 px-4 rounded-xl bg-white border border-[#D5E0E8] hover:bg-[#E5EDF2] text-[#26313B] font-semibold text-[14px] inline-flex items-center gap-2 cursor-pointer"
            >
              <UserPlus size={16} />
              <span>Текущий профиль ({currentStudent.profile.nickname})</span>
            </button>
          )}
          <label className="h-11 px-5 rounded-xl bg-[#04898E] hover:bg-[#03767A] text-white font-semibold text-[14.5px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap">
            <Upload size={16} />
            <span>{importing ? 'Проверяем архивы…' : 'Добавить архивы (.zip)'}</span>
            <input
              type="file"
              accept=".zip"
              multiple
              className="hidden"
              onChange={(e) => {
                handleImportFiles(e.target.files);
                e.currentTarget.value = '';
              }}
            />
          </label>
          {participants.length > 0 && (
            <button
              type="button"
              disabled={pdfGenerating}
              onClick={() =>
                handleDownloadPdf(
                  participants,
                  participants.length === 1 ? participants[0].profile.nickname : undefined
                )
              }
              className="h-11 px-5 rounded-xl bg-[#26313B] hover:bg-[#19222A] disabled:opacity-60 text-white font-semibold text-[14.5px] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <FileText size={16} />
              <span>
                {pdfGenerating
                  ? 'Собираем PDF…'
                  : participants.length > 1
                  ? `Скачать PDF (${participants.length} уч.)`
                  : 'Скачать PDF'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Drag & drop hint strip when participants exist */}
      {participants.length > 0 && (
        <div
          className={`mb-6 rounded-2xl border-2 border-dashed px-5 py-3 flex flex-wrap items-center justify-between gap-3 transition-colors ${
            isDragOver
              ? 'border-[#04898E] bg-[#E0F5F6]/80'
              : 'border-[#CFDCE5] bg-white/85'
          }`}
        >
          <div className="flex items-center gap-3 text-[14px] text-[#354652]">
            <FileArchive size={18} className="text-[#04898E] shrink-0" />
            <span>
              Перетащи сюда ещё файлы <span className="font-mono font-semibold">.zip</span> (можно сразу пачкой или по одному) — новые ученики добавятся к списку.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => exportMentorReport(participants, 'csv')}
              className="h-8 px-2.5 rounded-lg bg-[#F4F8FB] hover:bg-[#E5EDF2] text-[#26313B] text-[12.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Download size={13} /> CSV
            </button>
            <button
              onClick={() => exportMentorReport(participants, 'json')}
              className="h-8 px-2.5 rounded-lg bg-[#F4F8FB] hover:bg-[#E5EDF2] text-[#26313B] text-[12.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Download size={13} /> JSON
            </button>
            <button
              onClick={() => exportMentorReport(participants, 'html')}
              className="h-8 px-2.5 rounded-lg bg-[#F4F8FB] hover:bg-[#E5EDF2] text-[#26313B] text-[12.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Download size={13} /> HTML
            </button>
            {participants.length > 1 && (
              <button
                type="button"
                onClick={handleClearAllParticipants}
                className="h-8 px-2.5 rounded-lg bg-[#FCEAEA]/70 hover:bg-[#FCEAEA] text-[#8A2626] text-[12.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 size={13} /> Очистить
              </button>
            )}
          </div>
        </div>
      )}

      {/* Import feedback banner */}
      {importReport.length > 0 && (
        <div className="bg-white rounded-[18px] border border-[#D5E0E8] p-4 mb-6 space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-[14.5px] font-bold text-[#26313B]">Результат импорта</div>
            <button
              onClick={() => setImportReport([])}
              className="text-[#566875] hover:text-[#26313B] cursor-pointer"
              aria-label="Закрыть отчёт импорта"
            >
              <X size={17} />
            </button>
          </div>
          {importReport.map((item, i) => (
            <div key={i} className="flex items-start gap-2.5 text-[14px]">
              {item.status === 'error' ? (
                <TriangleAlert size={16} className="text-[#B83A3A] mt-0.5 shrink-0" />
              ) : (
                <CheckCircle2 size={16} className="text-[#1E8261] mt-0.5 shrink-0" />
              )}
              <div>
                <span className="font-semibold text-[#26313B]">{item.fileName}:</span>{' '}
                <span className="text-[#566875]">{item.message}</span>
                {item.warnings.length > 0 && (
                  <div className="text-[12.5px] text-[#9E7B00] mt-0.5">
                    Примечание: {item.warnings.join(' · ')}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5 mb-6">
        {[
          { label: 'Учеников в списке', value: stats.total },
          { label: 'Прошли разминку', value: stats.diagDone },
          {
            label: 'Точность разминки',
            value: stats.avgWarmupAcc !== null ? `${stats.avgWarmupAcc}%` : '—',
          },
          { label: 'Ошибок в разминке', value: stats.totalWarmupMistakesGroup },
          { label: 'Основные шаги кода', value: `${stats.avgTaskPct}%` },
          { label: 'Медиана времени', value: `${stats.medianMinutes} мин` },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white rounded-[18px] border border-[#D5E0E8] p-4">
            <div className="text-[12.5px] text-[#566875] mb-1">{kpi.label}</div>
            <div className="text-[26px] font-bold text-[#26313B] tabular-nums">{kpi.value}</div>
          </div>
        ))}
      </div>

      {participants.length === 0 ? (
        <div
          className={`bg-white rounded-[22px] border-2 border-dashed p-12 text-center transition-colors ${
            isDragOver ? 'border-[#04898E] bg-[#E0F5F6]/50' : 'border-[#CFDCE5]'
          }`}
        >
          <div className="w-16 h-16 rounded-2xl bg-[#E0F5F6] text-[#04898E] flex items-center justify-center mx-auto mb-5">
            <FileArchive size={30} />
          </div>
          <h2 className="text-[24px] font-bold text-[#26313B] mb-2">Пока нет загруженных архивов</h2>
          <p className="text-[16px] text-[#566875] max-w-xl mx-auto mb-6">
            Перетащи сюда или выбери один или сразу несколько файлов <span className="font-mono">participant-export.zip</span>, которые ученики скачали на уроке. Можно добавлять архивы по очереди — дубликаты определяются автоматически.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <label className="h-12 px-6 rounded-xl bg-[#04898E] hover:bg-[#03767A] text-white font-semibold text-[15px] inline-flex items-center gap-2 cursor-pointer">
              <Upload size={17} />
              <span>Выбрать ZIP-архивы</span>
              <input
                type="file"
                accept=".zip"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleImportFiles(e.target.files);
                  e.currentTarget.value = '';
                }}
              />
            </label>
            {currentStudent && (
              <button
                onClick={handleLoadLocalStudent}
                className="h-12 px-5 rounded-xl bg-[#E5EDF2] hover:bg-[#D7E3EB] text-[#26313B] font-semibold text-[15px] cursor-pointer"
              >
                Посмотреть текущий профиль
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* View mode switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-[18px] border border-[#D5E0E8] p-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => switchViewMode('group')}
                className={`h-10 px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  viewMode === 'group'
                    ? 'bg-[#04898E] text-white'
                    : 'text-[#354652] hover:bg-[#F4F8FB]'
                }`}
              >
                <Users size={16} />
                <span>Статистика группы</span>
              </button>
              <button
                type="button"
                onClick={() => switchViewMode('compare')}
                className={`h-10 px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  viewMode === 'compare'
                    ? 'bg-[#04898E] text-white'
                    : 'text-[#354652] hover:bg-[#F4F8FB]'
                }`}
              >
                <Columns2 size={16} />
                <span>Одновременно ({compareEntries.length})</span>
              </button>
              <button
                type="button"
                onClick={() => switchViewMode('single')}
                className={`h-10 px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  viewMode === 'single'
                    ? 'bg-[#04898E] text-white'
                    : 'text-[#354652] hover:bg-[#F4F8FB]'
                }`}
              >
                <BarChart3 size={16} />
                <span>Детальный разбор{selected ? `: ${selected.profile.nickname}` : ''}</span>
              </button>
            </div>

            {viewMode === 'compare' && (
              <div className="flex flex-wrap items-center gap-2 pr-1">
                <button
                  type="button"
                  onClick={() => setCompareIds(participants.map((p) => p.participantId))}
                  className="h-8 px-3 rounded-lg bg-[#F4F8FB] hover:bg-[#E5EDF2] text-[#26313B] text-[12.5px] font-semibold cursor-pointer"
                >
                  Выбрать всех ({participants.length})
                </button>
                {compareEntries.length > 0 && (
                  <button
                    type="button"
                    disabled={pdfGenerating}
                    onClick={() => handleDownloadPdf(compareEntries.map((e) => e.participant))}
                    className="h-8 px-3 rounded-lg bg-[#26313B] hover:bg-[#19222A] disabled:opacity-60 text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileText size={13} />
                    <span>PDF выбранных ({compareEntries.length})</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* VIEW 1: GROUP STATISTICS */}
          {viewMode === 'group' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Group Warmup Hotspots */}
                <div className="bg-white rounded-[22px] border border-[#D5E0E8] p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-[19px] font-bold text-[#26313B]">
                        Где группа ошибалась в разминке
                      </h2>
                      <p className="text-[13.5px] text-[#566875]">
                        Темы разминки, отсортированные по числу ошибок и частоте промахов.
                      </p>
                    </div>
                    <span className="text-[13px] font-bold text-[#B83A3A] tabular-nums shrink-0">
                      Всего ош.: {stats.totalWarmupMistakesGroup}
                    </span>
                  </div>

                  {stats.warmupGroupHotspots.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[#EFFAF5] border border-[#9EDBC7] text-[14px] text-[#134734]">
                      В загруженных архивах ошибок по разминке пока нет.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {stats.warmupGroupHotspots.map((item) => {
                        const errPct = Math.round((item.wrongCount / Math.max(1, item.attempts)) * 100);
                        return (
                          <div key={item.taskId} className="p-3.5 rounded-xl bg-[#F9FBFD] border border-[#E5EDF2] space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[14.5px] font-bold text-[#26313B]">{item.topic}</span>
                              <span className="text-[13px] font-semibold text-[#B83A3A] tabular-nums">
                                {item.wrongCount} ош. из {item.attempts} ({errPct}%) · у {item.studentsWithErrors} уч.
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-[#FCEAEA] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#D94F4F]"
                                style={{
                                  width: `${Math.max(
                                    8,
                                    Math.round((item.wrongCount / Math.max(1, stats.totalWarmupMistakesGroup)) * 100)
                                  )}%`,
                                }}
                              />
                            </div>
                            {item.topWrongLabel && (
                              <div className="text-[12.5px] text-[#566875]">
                                Частый неверный ответ: <span className="font-mono font-semibold text-[#26313B]">{item.topWrongLabel}</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Group Lab & Python Error Breakdown */}
                <div className="bg-white rounded-[22px] border border-[#D5E0E8] p-6 space-y-5">
                  <div>
                    <h2 className="text-[19px] font-bold text-[#26313B]">
                      Ошибки группы в коде Python
                    </h2>
                    <p className="text-[13.5px] text-[#566875]">
                      Самые сложные шаги лаборатории и типы ошибок при запуске кода.
                    </p>
                  </div>

                  {stats.labGroupHotspots.length === 0 && Object.keys(stats.errorCounts).length === 0 ? (
                    <div className="p-4 rounded-xl bg-[#EFFAF5] border border-[#9EDBC7] text-[14px] text-[#134734]">
                      Ошибок Python при запуске кода пока не зафиксировано.
                    </div>
                  ) : (
                    <>
                      {stats.labGroupHotspots.length > 0 && (
                        <div className="space-y-2.5">
                          <div className="text-[13px] font-bold text-[#354652]">По шагам игры</div>
                          {stats.labGroupHotspots.map((step) => {
                            const pct = Math.round((step.errors / Math.max(1, step.attempts)) * 100);
                            return (
                              <div key={step.taskId} className="space-y-1">
                                <div className="flex items-center justify-between text-[13.5px] gap-2">
                                  <span className="font-semibold text-[#26313B] truncate">{step.title}</span>
                                  <span className="tabular-nums font-semibold text-[#B83A3A] shrink-0">
                                    {step.errors} ош. ({pct}%) · {step.students} уч.
                                  </span>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-[#E5EDF2] overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-[#E09B3D]"
                                    style={{ width: `${Math.max(8, pct)}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {Object.keys(stats.errorCounts).length > 0 && (
                        <div className="pt-3 border-t border-[#E5EDF2] space-y-2">
                          <div className="text-[13px] font-bold text-[#354652]">По типам ошибок</div>
                          <div className="flex flex-wrap gap-2">
                            {Object.entries(stats.errorCounts)
                              .sort((a, b) => b[1] - a[1])
                              .map(([type, count]) => (
                                <div
                                  key={type}
                                  className="px-3 py-1.5 rounded-xl bg-[#FCEAEA]/70 border border-[#F0BABA] text-[13px] inline-flex items-center gap-2"
                                >
                                  <span className="font-mono font-bold text-[#8A2626]">{type}</span>
                                  <span className="tabular-nums font-bold text-[#26313B]">{count}×</span>
                                </div>
                              ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Group Comparison Table */}
              <div className="bg-white rounded-[22px] border border-[#D5E0E8] p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-[19px] font-bold text-[#26313B]">
                      Сводная таблица всех учеников ({participants.length})
                    </h2>
                    <p className="text-[13.5px] text-[#566875]">
                      Нажми на ученика, чтобы открыть его полный разбор, или выбери галочками для одновременного просмотра.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchViewMode('compare')}
                    className="h-9 px-3.5 rounded-xl bg-[#E0F5F6] hover:bg-[#CBECEE] text-[#026468] text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Columns2 size={15} />
                    <span>Открыть карточки одновременно</span>
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[820px]">
                    <thead>
                      <tr className="border-b border-[#DCE6EE] text-[12.5px] font-bold text-[#566875]">
                        <th className="py-2.5 pr-3">Ученик</th>
                        <th className="py-2.5 px-3">Трек / Статус</th>
                        <th className="py-2.5 px-3">Разминка</th>
                        <th className="py-2.5 px-3">Код Python</th>
                        <th className="py-2.5 px-3">Время</th>
                        <th className="py-2.5 px-3">Больше всего ошибок</th>
                        <th className="py-2.5 pl-3 text-right">Действия</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5EDF2] text-[13.5px]">
                      {analyzedParticipants.map(({ participant: p, analysis }) => {
                        const labErrs = p.attempts.filter((a) => !a.success).length;
                        return (
                          <tr key={p.participantId} className="hover:bg-[#F9FBFD]">
                            <td className="py-3 pr-3">
                              <div className="flex items-center gap-2.5">
                                <AvatarIcon avatarId={p.profile.avatarId} size="sm" />
                                <div>
                                  <div className="font-bold text-[#26313B]">{p.profile.nickname}</div>
                                  <div className="text-[11.5px] text-[#6B7E8C] truncate max-w-[160px]">
                                    {p.sourceFileName}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-semibold text-[#26313B]">{analysis.trackLabel}</div>
                              <div className="text-[12px] text-[#026468] font-medium">{analysis.overallLabel}</div>
                            </td>
                            <td className="py-3 px-3 tabular-nums">
                              <div className="font-semibold text-[#26313B]">
                                С 1-й: {analysis.warmupStats.firstTryCount}/{analysis.warmupStats.totalAvailable}{' '}
                                {analysis.warmupStats.accuracyPct !== null && (
                                  <span className="text-[#566875]">({analysis.warmupStats.accuracyPct}%)</span>
                                )}
                              </div>
                              <div
                                className={`text-[12px] font-semibold ${
                                  analysis.warmupStats.totalMistakes > 0 ? 'text-[#B83A3A]' : 'text-[#1E8261]'
                                }`}
                              >
                                Ошибок: {analysis.warmupStats.totalMistakes} из {analysis.warmupStats.totalChecks}
                              </div>
                            </td>
                            <td className="py-3 px-3 tabular-nums">
                              <div className="font-semibold text-[#26313B]">
                                Шагов: {p.progress.completedTasks.length}
                                {analysis.overallStats.labSuccessRatePct !== null && (
                                  <span className="text-[#566875]"> · {analysis.overallStats.labSuccessRatePct}%</span>
                                )}
                              </div>
                              <div className="text-[12px] text-[#566875]">
                                Запусков: {p.attempts.length} · Ош.: {labErrs}
                              </div>
                            </td>
                            <td className="py-3 px-3 tabular-nums text-[#26313B] font-semibold">
                              {Math.round(p.session.activeSeconds / 60)} мин
                            </td>
                            <td className="py-3 px-3 max-w-[240px]">
                              {analysis.overallStats.mostProblematicArea ? (
                                <span className="text-[12.5px] font-semibold text-[#91430F]">
                                  {analysis.overallStats.mostProblematicArea}
                                </span>
                              ) : (
                                <span className="text-[12.5px] font-semibold text-[#1E8261]">Без ошибок</span>
                              )}
                            </td>
                            <td className="py-3 pl-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedId(p.participantId);
                                    switchViewMode('single');
                                  }}
                                  className="h-8 px-2.5 rounded-lg bg-[#E0F5F6] hover:bg-[#CBECEE] text-[#026468] text-[12.5px] font-semibold cursor-pointer"
                                >
                                  Разбор
                                </button>
                                <button
                                  type="button"
                                  disabled={pdfGenerating}
                                  onClick={() => handleDownloadPdf([p], p.profile.nickname)}
                                  className="h-8 px-2 rounded-lg bg-[#F4F8FB] hover:bg-[#E5EDF2] text-[#26313B] text-[12.5px] font-semibold cursor-pointer"
                                  title="Скачать PDF только по этому ученику"
                                >
                                  PDF
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveParticipant(p.participantId)}
                                  className="h-8 w-8 rounded-lg hover:bg-[#FCEAEA] text-[#6B7E8C] hover:text-[#B83A3A] inline-flex items-center justify-center cursor-pointer"
                                  aria-label={`Удалить ${p.profile.nickname}`}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 2: SIMULTANEOUS MULTI-STUDENT ANALYTICS */}
          {viewMode === 'compare' && (
            <div className="space-y-5">
              {/* Quick selector pills */}
              <div className="bg-white rounded-[18px] border border-[#D5E0E8] p-4 flex flex-wrap items-center gap-2">
                <span className="text-[13.5px] font-bold text-[#354652] mr-1">
                  Показаны одновременно:
                </span>
                {analyzedParticipants.map(({ participant: p, analysis }) => {
                  const checked = compareIds.includes(p.participantId);
                  return (
                    <button
                      key={p.participantId}
                      type="button"
                      onClick={() => toggleCompareId(p.participantId)}
                      className={`h-9 px-3 rounded-xl border text-[13px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                        checked
                          ? 'bg-[#E0F5F6] border-[#04898E] text-[#025D61]'
                          : 'bg-[#F9FBFD] border-[#DCE6EE] text-[#566875] hover:bg-[#F4F8FB]'
                      }`}
                    >
                      {checked ? <CheckSquare size={15} /> : <Square size={15} />}
                      <span>{p.profile.nickname}</span>
                      {analysis.warmupStats.totalMistakes > 0 && (
                        <span className="text-[11.5px] text-[#B83A3A] tabular-nums">
                          (ош. {analysis.overallStats.totalMistakesAll})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {compareEntries.length === 0 ? (
                <div className="bg-white rounded-[22px] border border-[#D5E0E8] p-10 text-center text-[#566875]">
                  Отметь хотя бы одного ученика выше, чтобы увидеть аналитику.
                </div>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
                  {compareEntries.map(({ participant: p, analysis }) => (
                    <div
                      key={p.participantId}
                      className="bg-white rounded-[22px] border border-[#D5E0E8] p-5 md:p-6 space-y-5"
                    >
                      {/* Card Header */}
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <AvatarIcon avatarId={p.profile.avatarId} size="md" />
                          <div>
                            <h3 className="text-[20px] font-bold text-[#26313B]">
                              {p.profile.nickname}
                            </h3>
                            <div className="text-[12.5px] text-[#566875] tabular-nums">
                              {analysis.trackLabel} · {Math.round(p.session.activeSeconds / 60)} мин · {analysis.overallLabel}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={pdfGenerating}
                            onClick={() => handleDownloadPdf([p], p.profile.nickname)}
                            className="h-8 px-2.5 rounded-lg bg-[#F4F8FB] hover:bg-[#E5EDF2] text-[#26313B] text-[12.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <FileText size={13} /> PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedId(p.participantId);
                              switchViewMode('single');
                            }}
                            className="h-8 px-3 rounded-lg bg-[#04898E] hover:bg-[#03767A] text-white text-[12.5px] font-semibold cursor-pointer"
                          >
                            Полный разбор
                          </button>
                        </div>
                      </div>

                      <p className="text-[13.5px] leading-relaxed text-[#354652] bg-[#F4F8FB] border border-[#DCE6EE] rounded-xl p-3">
                        {analysis.overallSummary}
                      </p>

                      {/* 4 Compact Metrics */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="p-2.5 rounded-xl bg-[#F9FBFD] border border-[#E5EDF2]">
                          <div className="text-[11.5px] text-[#566875]">Разминка</div>
                          <div className="text-[18px] font-bold text-[#26313B] tabular-nums">
                            {analysis.warmupStats.accuracyPct !== null
                              ? `${analysis.warmupStats.accuracyPct}%`
                              : '—'}
                          </div>
                          <div className="text-[11px] text-[#566875] tabular-nums">
                            Ош.: {analysis.warmupStats.totalMistakes}/{analysis.warmupStats.totalChecks}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[#F9FBFD] border border-[#E5EDF2]">
                          <div className="text-[11.5px] text-[#566875]">С 1-й попытки</div>
                          <div className="text-[18px] font-bold text-[#1E8261] tabular-nums">
                            {analysis.warmupStats.firstTryCount}/{analysis.warmupStats.totalAvailable}
                          </div>
                          <div className="text-[11px] text-[#566875] tabular-nums">
                            {formatDurationShort(analysis.warmupStats.totalDurationSec)}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[#F9FBFD] border border-[#E5EDF2]">
                          <div className="text-[11.5px] text-[#566875]">Точность кода</div>
                          <div className="text-[18px] font-bold text-[#26313B] tabular-nums">
                            {analysis.overallStats.labSuccessRatePct !== null
                              ? `${analysis.overallStats.labSuccessRatePct}%`
                              : '—'}
                          </div>
                          <div className="text-[11px] text-[#566875] tabular-nums">
                            Шагов: {p.progress.completedTasks.length}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[#F9FBFD] border border-[#E5EDF2]">
                          <div className="text-[11.5px] text-[#566875]">Ошибок / Подск.</div>
                          <div className="text-[18px] font-bold text-[#B83A3A] tabular-nums">
                            {analysis.overallStats.totalMistakesAll}{' '}
                            <span className="text-[#566875] font-semibold text-[14px]">
                              / {analysis.overallStats.totalHintsOpened}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#566875] tabular-nums">
                            Своих фото: {p.assets.filter((a) => a.isCustom && a.origin !== 'library').length}/4
                          </div>
                        </div>
                      </div>

                      {analysis.overallStats.mostProblematicArea && (
                        <div className="px-3 py-2 rounded-xl bg-[#FFF7F0] border border-[#E7BFA0] text-[12.5px] font-semibold text-[#91430F] flex items-center gap-2">
                          <Flame size={14} className="text-[#C96B2B] shrink-0" />
                          <span>Больше всего ошибок: {analysis.overallStats.mostProblematicArea}</span>
                        </div>
                      )}

                      {/* Compact Warmup Breakdown */}
                      <div className="space-y-2">
                        <div className="text-[14px] font-bold text-[#26313B]">Разминка по темам</div>
                        <div className="divide-y divide-[#E5EDF2] border border-[#E5EDF2] rounded-xl bg-[#F9FBFD] overflow-hidden">
                          {analysis.warmupStats.items.map((w) => (
                            <div key={w.taskId} className="p-2.5 space-y-1">
                              <div className="flex items-center justify-between gap-2 text-[13px]">
                                <span className="font-semibold text-[#26313B]">
                                  {w.index}. {w.topic}
                                </span>
                                <span
                                  className={`font-semibold tabular-nums ${
                                    w.status === 'first_try'
                                      ? 'text-[#1E8261]'
                                      : w.status === 'with_errors'
                                      ? 'text-[#A64F14]'
                                      : w.status === 'failed'
                                      ? 'text-[#B83A3A]'
                                      : 'text-[#6B7E8C]'
                                  }`}
                                >
                                  {w.status === 'first_try'
                                    ? 'С 1-й попытки'
                                    : w.status === 'with_errors'
                                    ? `${w.wrongCount} ош. из ${w.attempts} (${w.errorRatePct}%)`
                                    : w.status === 'failed'
                                    ? `Не решено (${w.wrongCount} ош.)`
                                    : 'Не начато'}
                                </span>
                              </div>
                              {(w.wrongChoices.length > 0 || w.codeErrors.length > 0) && (
                                <div className="text-[12px] text-[#7D1D1D] bg-[#FFF7F0] rounded-lg px-2.5 py-1 border border-[#F0D3BA]">
                                  {w.wrongChoices.map((wc) => `${wc.count}× «${wc.label}»`).join(' · ')}
                                  {w.codeErrors.map((ce) => `${ce.count}× ${ce.type}`).join(' · ')}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Top Mistakes Hotspots */}
                      {analysis.mistakeHotspots.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-[14px] font-bold text-[#26313B]">
                            Топ мест с ошибками
                          </div>
                          <div className="space-y-1.5">
                            {analysis.mistakeHotspots.slice(0, 4).map((sp) => (
                              <div key={sp.id} className="space-y-1">
                                <div className="flex items-center justify-between text-[12.5px] gap-2">
                                  <span className="font-semibold text-[#26313B] truncate">
                                    [{sp.sourceLabel}] {sp.title}
                                  </span>
                                  <span className="tabular-nums font-semibold text-[#B83A3A] shrink-0">
                                    {sp.mistakeCount} ош. ({sp.frequencyPct ?? 0}%)
                                  </span>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-[#E5EDF2] overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-[#D94F4F]"
                                    style={{ width: `${Math.max(8, sp.frequencyPct ?? sp.shareOfErrorsPct)}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* VIEW 3: SINGLE PARTICIPANT DEEP DIVE */}
          {viewMode === 'single' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Participants Table + Export + Error Summary */}
              <div className="lg:col-span-5 space-y-6">
                <div className="bg-white rounded-[20px] border border-[#D5E0E8] p-5">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <h2 className="text-[18px] font-bold text-[#26313B]">Участники ({participants.length})</h2>
                    {participants.length > 1 && (
                      <button
                        type="button"
                        onClick={() => switchViewMode('compare')}
                        className="h-8 px-2.5 rounded-lg bg-[#E0F5F6] hover:bg-[#CBECEE] text-[#026468] text-[12.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Columns2 size={13} /> Сравнить всех
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-[#E5EDF2]">
                    {analyzedParticipants.map(({ participant: p, analysis }) => {
                      const active = p.participantId === selectedId;
                      const warmupErrs = analysis.warmupStats.totalMistakes;
                      const totalErrs = analysis.overallStats.totalMistakesAll;
                      return (
                        <div
                          key={p.participantId}
                          className={`py-2.5 px-2.5 rounded-xl flex items-center justify-between gap-2 transition-colors ${
                            active ? 'bg-[#E0F5F6]/70' : 'hover:bg-[#F4F8FB]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedId(p.participantId)}
                            className="flex-1 min-w-0 text-left flex items-center gap-3 cursor-pointer"
                          >
                            <AvatarIcon avatarId={p.profile.avatarId} size="sm" />
                            <div className="min-w-0">
                              <div className="font-semibold text-[15.5px] text-[#26313B] truncate">
                                {p.profile.nickname}
                              </div>
                              <div className="text-[12.5px] text-[#566875] tabular-nums">
                                Разминка: {analysis.warmupStats.completedCount}/{analysis.warmupStats.totalAvailable}
                                {warmupErrs > 0 ? (
                                  <span className="text-[#B83A3A] font-semibold"> (ош.: {warmupErrs})</span>
                                ) : (
                                  ''
                                )}{' '}
                                · Ошибок всего: {totalErrs}
                              </div>
                            </div>
                          </button>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`text-[12px] font-semibold whitespace-nowrap ${
                                p.progress.projectCompleted ? 'text-[#1E8261]' : 'text-[#566875]'
                              }`}
                            >
                              {p.progress.projectCompleted ? 'Готов' : 'В работе'}
                            </span>
                            {participants.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveParticipant(p.participantId)}
                                className="h-7 w-7 rounded-lg hover:bg-[#FCEAEA] text-[#6B7E8C] hover:text-[#B83A3A] inline-flex items-center justify-center cursor-pointer"
                                aria-label={`Убрать ${p.profile.nickname}`}
                              >
                                <X size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-white rounded-[20px] border border-[#D5E0E8] p-5">
                  <h2 className="text-[17px] font-bold text-[#26313B] mb-1">Ошибки группы в разминке</h2>
                  <p className="text-[12.5px] text-[#566875] mb-3">
                    Темы разминки, где дети ошибались чаще всего.
                  </p>
                  {stats.warmupGroupHotspots.length === 0 ? (
                    <p className="text-[14px] text-[#566875]">
                      Ошибок в разминке пока не зафиксировано.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {stats.warmupGroupHotspots.map((item) => (
                        <div key={item.taskId} className="space-y-1">
                          <div className="flex items-center justify-between text-[13.5px] gap-2">
                            <span className="font-semibold text-[#26313B] truncate">{item.topic}</span>
                            <span className="tabular-nums font-semibold text-[#B83A3A] shrink-0">
                              {item.wrongCount} ош. · {Math.round((item.wrongCount / Math.max(1, item.attempts)) * 100)}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[#FCEAEA] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#E66C6C]"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round((item.wrongCount / Math.max(1, stats.totalWarmupMistakesGroup)) * 100)
                                )}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-[20px] border border-[#D5E0E8] p-5">
                  <h2 className="text-[17px] font-bold text-[#26313B] mb-3">Частые ошибки Python в коде</h2>
                  {Object.keys(stats.errorCounts).length === 0 ? (
                    <p className="text-[14px] text-[#566875]">
                      Ошибок Python в загруженных попытках пока не зафиксировано.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {Object.entries(stats.errorCounts)
                        .sort((a, b) => b[1] - a[1])
                        .map(([type, count]) => (
                          <div key={type} className="flex items-center justify-between text-[14px]">
                            <span className="font-mono text-[#26313B]">{type}</span>
                            <span className="tabular-nums font-semibold text-[#B83A3A]">{count} раз</span>
                          </div>
                        ))}
                    </div>
                  )}
                  <p className="mt-4 pt-3 border-t border-[#E5EDF2] text-[12.5px] text-[#6B7E8C]">
                    Мы показываем медиану времени и распределение, а не рейтинг скорости. Ошибки — нормальная часть обучения.
                  </p>
                </div>
              </div>

              {/* Right: Selected Participant Profile */}
              <div className="lg:col-span-7 space-y-6">
            {selected && selectedAnalysis && (
              <>
                {/* 1. Overall Student Portrait & Automated Summary */}
                <div className="bg-white rounded-[22px] border border-[#D5E0E8] p-6 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <AvatarIcon avatarId={selected.profile.avatarId} size="lg" />
                      <div>
                        <h2 className="text-[24px] font-bold text-[#26313B]">
                          {selected.profile.nickname}
                        </h2>
                        <div className="text-[13px] text-[#566875] flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                          <span>{selectedAnalysis.trackLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span>Активно: {Math.round(selected.session.activeSeconds / 60)} мин</span>
                          <span aria-hidden="true">·</span>
                          <span>Сохранений профиля: {selectedAnalysis.manualSavesCount}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={pdfGenerating}
                        onClick={() => handleDownloadPdf([selected], selected.profile.nickname)}
                        className="h-9 px-3 rounded-xl bg-[#26313B] hover:bg-[#19222A] disabled:opacity-60 text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileText size={14} />
                        <span>PDF ученика</span>
                      </button>
                      <div
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[13px] font-semibold ${
                          selectedAnalysis.overallStatus === 'confident'
                            ? 'bg-[#EFFAF5] border-[#25A177]/35 text-[#146548]'
                            : selectedAnalysis.overallStatus === 'needs_support'
                            ? 'bg-[#FFF3E8] border-[#C96B2B]/35 text-[#91430F]'
                            : 'bg-[#EEF8F9] border-[#9CDCDF] text-[#025A5E]'
                        }`}
                      >
                        {selectedAnalysis.overallStatus === 'confident' ? (
                          <CheckCircle2 size={15} />
                        ) : selectedAnalysis.overallStatus === 'needs_support' ? (
                          <TriangleAlert size={15} />
                        ) : (
                          <Compass size={15} />
                        )}
                        <span>{selectedAnalysis.overallLabel}</span>
                      </div>
                    </div>
                  </div>

                  {/* Automated 2-3 sentence summary */}
                  <div className="p-4 rounded-2xl bg-[#F4F8FB] border border-[#DCE6EE]">
                    <div className="text-[12.5px] font-semibold text-[#566875] mb-1">
                      Общий вывод анализатора знаний (видно только наставнику)
                    </div>
                    <p className="text-[14.5px] leading-relaxed text-[#26313B]">
                      {selectedAnalysis.overallSummary}
                    </p>
                  </div>

                  {/* Summary metrics — Статистика ребёнка */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-[17px] font-bold text-[#26313B] inline-flex items-center gap-2">
                        <BarChart3 size={18} className="text-[#04898E]" />
                        <span>Статистика ребёнка</span>
                      </h3>
                      <span className="text-[12.5px] font-medium text-[#566875] tabular-nums">
                        Всего проверок и запусков: {selectedAnalysis.overallStats.totalChecksAll} · Ошибок:{' '}
                        {selectedAnalysis.overallStats.totalMistakesAll}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3.5 rounded-xl bg-[#F9FBFD] border border-[#E5EDF2]">
                        <div className="text-[12px] text-[#566875]">Точность разминки</div>
                        <div className="text-[22px] font-bold text-[#26313B] tabular-nums">
                          {selectedAnalysis.warmupStats.accuracyPct !== null
                            ? `${selectedAnalysis.warmupStats.accuracyPct}%`
                            : '—'}
                        </div>
                        <div className="text-[11.5px] text-[#566875] tabular-nums mt-0.5">
                          Ошибок: {selectedAnalysis.warmupStats.totalMistakes} из{' '}
                          {selectedAnalysis.warmupStats.totalChecks}
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-[#F9FBFD] border border-[#E5EDF2]">
                        <div className="text-[12px] text-[#566875]">С 1-й попытки (разминка)</div>
                        <div className="text-[22px] font-bold text-[#1E8261] tabular-nums">
                          {selectedAnalysis.warmupStats.firstTryCount}/
                          {selectedAnalysis.warmupStats.totalAvailable}
                        </div>
                        <div className="text-[11.5px] text-[#566875] tabular-nums mt-0.5">
                          Время: {formatDurationShort(selectedAnalysis.warmupStats.totalDurationSec)}
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-[#F9FBFD] border border-[#E5EDF2]">
                        <div className="text-[12px] text-[#566875]">Точность в коде</div>
                        <div className="text-[22px] font-bold text-[#26313B] tabular-nums">
                          {selectedAnalysis.overallStats.labSuccessRatePct !== null
                            ? `${selectedAnalysis.overallStats.labSuccessRatePct}%`
                            : '—'}
                        </div>
                        <div className="text-[11.5px] text-[#566875] tabular-nums mt-0.5">
                          Запусков: {selected.attempts.length} · Испр.:{' '}
                          {selected.attempts.filter((a) => a.fixedAfterError).length}
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-[#F9FBFD] border border-[#E5EDF2]">
                        <div className="text-[12px] text-[#566875]">Подсказки и графика</div>
                        <div className="text-[22px] font-bold text-[#26313B] tabular-nums">
                          {selectedAnalysis.overallStats.totalHintsOpened} подск.
                        </div>
                        <div className="text-[11.5px] text-[#566875] tabular-nums mt-0.5">
                          Своя графика: {selected.assets.filter((a) => a.isCustom && a.origin !== 'library').length}/4
                        </div>
                      </div>
                    </div>

                    {selectedAnalysis.overallStats.mostProblematicArea && (
                      <div className="p-3.5 rounded-xl bg-[#FFF7F0] border border-[#E7BFA0] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#91430F]">
                          <Flame size={16} className="text-[#C96B2B] shrink-0" />
                          <span>Больше всего ошибок:</span>
                        </div>
                        <div className="text-[13.5px] font-bold text-[#26313B]">
                          {selectedAnalysis.overallStats.mostProblematicArea}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 1b. Ranked Mistake Hotspots — Где и как часто ошибался ученик */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-[17px] font-bold text-[#26313B] inline-flex items-center gap-2">
                        <AlertCircle size={18} className="text-[#B83A3A]" />
                        <span>Где ученик допускал ошибки и как часто</span>
                      </h3>
                      {selectedAnalysis.mistakeHotspots.length > 0 && (
                        <span className="text-[12.5px] font-semibold text-[#B83A3A] tabular-nums">
                          Всего ошибок: {selectedAnalysis.overallStats.totalMistakesAll}
                        </span>
                      )}
                    </div>

                    {selectedAnalysis.mistakeHotspots.length === 0 ? (
                      <div className="p-4 rounded-2xl bg-[#EFFAF5] border border-[#9EDBC7] text-[14px] font-medium text-[#134734]">
                        Ошибок пока не зафиксировано — ученик проходит задания чисто.
                      </div>
                    ) : (
                      <div className="divide-y divide-[#E5EDF2] border border-[#E5EDF2] rounded-2xl bg-[#F9FBFD] overflow-hidden">
                        {selectedAnalysis.mistakeHotspots.map((spot) => {
                          const barColor =
                            spot.severity === 'high'
                              ? 'bg-[#D94F4F]'
                              : spot.severity === 'medium'
                              ? 'bg-[#E09B3D]'
                              : 'bg-[#04898E]';
                          const badgeStyle =
                            spot.source === 'warmup'
                              ? 'bg-[#FEF6D4] text-[#7A5900] border-[#E8C55A]/70'
                              : 'bg-[#E0F5F6] text-[#026468] border-[#9CDCDF]';
                          return (
                            <div key={spot.id} className="p-3.5 space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`px-2 py-0.5 rounded-md border text-[11.5px] font-bold shrink-0 ${badgeStyle}`}
                                  >
                                    {spot.sourceLabel}
                                  </span>
                                  <span className="text-[14px] font-bold text-[#26313B] truncate">
                                    {spot.title}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 text-[12.5px] font-semibold tabular-nums shrink-0">
                                  <span className="text-[#B83A3A]">
                                    {spot.mistakeCount} ош.
                                    {spot.totalCount ? ` из ${spot.totalCount}` : ''}
                                  </span>
                                  {spot.frequencyPct !== null && (
                                    <span className="text-[#566875]">
                                      · частота {spot.frequencyPct}%
                                    </span>
                                  )}
                                  <span className="px-1.5 py-0.5 rounded bg-white border border-[#DCE6EE] text-[#354652] text-[11.5px]">
                                    {spot.shareOfErrorsPct}% всех ош.
                                  </span>
                                </div>
                              </div>
                              <div className="h-2 w-full rounded-full bg-[#E5EDF2] overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${barColor}`}
                                  style={{ width: `${Math.max(8, spot.frequencyPct ?? spot.shareOfErrorsPct)}%` }}
                                />
                              </div>
                              <div className="text-[12.5px] text-[#566875]">{spot.detail}</div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 1c. Detailed Warmup Statistics (Разминка по темам и конкретным ошибкам) */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-[17px] font-bold text-[#26313B] inline-flex items-center gap-2">
                        <Sparkles size={18} className="text-[#04898E]" />
                        <span>Подробная статистика по разминке</span>
                      </h3>
                      <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold text-[#566875] tabular-nums">
                        <span className="text-[#1E8261]">
                          С 1-й: {selectedAnalysis.warmupStats.firstTryCount}
                        </span>
                        <span>·</span>
                        <span className="text-[#A64F14]">
                          С ошибками: {selectedAnalysis.warmupStats.solvedWithErrorsCount}
                        </span>
                        {selectedAnalysis.warmupStats.unsolvedCount > 0 && (
                          <>
                            <span>·</span>
                            <span className="text-[#B83A3A]">
                              Не решено: {selectedAnalysis.warmupStats.unsolvedCount}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Segmented distribution bar */}
                    {selectedAnalysis.warmupStats.totalAvailable > 0 && (
                      <div className="p-3.5 rounded-2xl bg-[#F4F8FB] border border-[#DCE6EE] space-y-2">
                        <div className="h-3 w-full rounded-full bg-[#DCE6EE] overflow-hidden flex">
                          {selectedAnalysis.warmupStats.firstTryCount > 0 && (
                            <div
                              className="h-full bg-[#1E8261]"
                              style={{
                                width: `${
                                  (selectedAnalysis.warmupStats.firstTryCount /
                                    selectedAnalysis.warmupStats.totalAvailable) *
                                  100
                                }%`,
                              }}
                              title={`С 1-й попытки: ${selectedAnalysis.warmupStats.firstTryCount}`}
                            />
                          )}
                          {selectedAnalysis.warmupStats.solvedWithErrorsCount > 0 && (
                            <div
                              className="h-full bg-[#E0B74F]"
                              style={{
                                width: `${
                                  (selectedAnalysis.warmupStats.solvedWithErrorsCount /
                                    selectedAnalysis.warmupStats.totalAvailable) *
                                  100
                                }%`,
                              }}
                              title={`Решено после ошибок: ${selectedAnalysis.warmupStats.solvedWithErrorsCount}`}
                            />
                          )}
                          {selectedAnalysis.warmupStats.unsolvedCount > 0 && (
                            <div
                              className="h-full bg-[#D94F4F]"
                              style={{
                                width: `${
                                  (selectedAnalysis.warmupStats.unsolvedCount /
                                    selectedAnalysis.warmupStats.totalAvailable) *
                                  100
                                }%`,
                              }}
                              title={`Не решено: ${selectedAnalysis.warmupStats.unsolvedCount}`}
                            />
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#566875]">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#1E8261]" />
                            С 1-й попытки ({selectedAnalysis.warmupStats.firstTryCount})
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#E0B74F]" />
                            Решено с ошибками ({selectedAnalysis.warmupStats.solvedWithErrorsCount})
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#D94F4F]" />
                            Не решено ({selectedAnalysis.warmupStats.unsolvedCount})
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#DCE6EE] border border-[#C2D0DA]" />
                            Не начато (
                            {selectedAnalysis.warmupStats.totalAvailable -
                              selectedAnalysis.warmupStats.attemptedCount}
                            )
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Per-question warmup rows */}
                    <div className="divide-y divide-[#E5EDF2] border border-[#E5EDF2] rounded-2xl bg-[#F9FBFD] overflow-hidden">
                      {selectedAnalysis.warmupStats.items.map((w) => {
                        const statusMeta =
                          w.status === 'first_try'
                            ? {
                                label: 'С 1-й попытки',
                                cls: 'bg-[#EFFAF5] border-[#9EDBC7] text-[#146548]',
                              }
                            : w.status === 'with_errors'
                            ? {
                                label: `С ошибками (${w.wrongCount}×)`,
                                cls: 'bg-[#FEF6D4] border-[#E8C55A] text-[#6B4E00]',
                              }
                            : w.status === 'failed'
                            ? {
                                label: `Не решено (${w.wrongCount} ош.)`,
                                cls: 'bg-[#FCEAEA] border-[#F0BABA] text-[#8A2626]',
                              }
                            : {
                                label: 'Не начато',
                                cls: 'bg-[#F4F8FB] border-[#DCE6EE] text-[#6B7E8C]',
                              };

                        return (
                          <div key={w.taskId} className="p-3.5 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="min-w-0">
                                <span className="text-[14px] font-bold text-[#26313B]">
                                  {w.index}. {w.topic}
                                </span>
                                <span className="text-[12.5px] text-[#566875] ml-2">
                                  {w.title}
                                </span>
                              </div>
                              <span
                                className={`px-2.5 py-0.5 rounded-lg border text-[12px] font-semibold whitespace-nowrap ${statusMeta.cls}`}
                              >
                                {statusMeta.label}
                              </span>
                            </div>

                            {w.status !== 'not_started' && (
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[#566875] tabular-nums">
                                <span>
                                  Проверок: <strong className="text-[#26313B]">{w.attempts}</strong>
                                </span>
                                <span>
                                  Ошибок:{' '}
                                  <strong className={w.wrongCount > 0 ? 'text-[#B83A3A]' : 'text-[#1E8261]'}>
                                    {w.wrongCount}
                                  </strong>
                                  {w.attempts > 0 && ` (${w.errorRatePct}%)`}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Clock size={12} />
                                  {formatDurationShort(w.durationSec)}
                                </span>
                                {w.hintUsed && (
                                  <span className="inline-flex items-center gap-1 text-[#026468] font-semibold">
                                    <HelpCircle size={12} />
                                    Подсказка
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Exact wrong options or code errors made on this warmup topic */}
                            {(w.wrongChoices.length > 0 || w.codeErrors.length > 0) && (
                              <div className="pt-1.5 space-y-1">
                                {w.wrongChoices.map((wc) => (
                                  <div
                                    key={wc.optionId}
                                    className="px-3 py-1.5 rounded-lg bg-[#FFF7F0] border border-[#F0D3BA] text-[12.5px] text-[#5C3A16]"
                                  >
                                    <span className="font-bold text-[#9E2828] mr-1.5 tabular-nums">
                                      {wc.count}×
                                    </span>
                                    <span className="font-mono font-semibold text-[#26313B]">
                                      {wc.label}
                                    </span>
                                    {wc.reason && (
                                      <span className="text-[#566875]"> — {wc.reason}</span>
                                    )}
                                  </div>
                                ))}
                                {w.codeErrors.map((ce) => (
                                  <div
                                    key={ce.type}
                                    className="px-3 py-1.5 rounded-lg bg-[#FCEAEA]/70 border border-[#F0BABA] text-[12.5px] text-[#7D1D1D]"
                                  >
                                    <span className="font-bold mr-1.5 tabular-nums">{ce.count}×</span>
                                    <span className="font-mono font-bold mr-1.5">{ce.type}</span>
                                    {ce.message && (
                                      <span className="text-[#566875]">— {ce.message}</span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 1d. Lab per-step statistics (if coding steps started) */}
                  {selectedAnalysis.labTaskStats.length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="text-[16px] font-bold text-[#26313B]">
                        Статистика по шагам кода (Лаборатория)
                      </h3>
                      <div className="divide-y divide-[#E5EDF2] border border-[#E5EDF2] rounded-2xl bg-[#F9FBFD] overflow-hidden">
                        {selectedAnalysis.labTaskStats.map((lt) => (
                          <div key={lt.taskId} className="p-3.5 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                {lt.completed ? (
                                  <CheckCircle2 size={15} className="text-[#1E8261] shrink-0" />
                                ) : (
                                  <Compass size={15} className="text-[#04898E] shrink-0" />
                                )}
                                <span className="text-[14px] font-semibold text-[#26313B]">
                                  {lt.index}. {lt.shortTitle}
                                  {lt.isOptional && (
                                    <span className="ml-1.5 text-[11.5px] font-semibold text-[#026468]">
                                      PRO
                                    </span>
                                  )}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2.5 text-[12.5px] tabular-nums">
                                <span className="text-[#566875]">Запусков: {lt.attempts}</span>
                                <span
                                  className={`font-semibold ${
                                    lt.errors > 0 ? 'text-[#B83A3A]' : 'text-[#1E8261]'
                                  }`}
                                >
                                  Ошибок: {lt.errors} ({lt.errorRatePct}%)
                                </span>
                                {lt.topErrorType && (
                                  <span className="font-mono text-[11.5px] px-1.5 py-0.5 rounded bg-[#FCEAEA] text-[#8A2626]">
                                    {lt.topErrorType}
                                  </span>
                                )}
                                {lt.maxHintLevel > 0 && (
                                  <span className="text-[11.5px] px-1.5 py-0.5 rounded bg-[#FEF6D4] text-[#6B4E00] font-semibold">
                                    Подск. Ур.{lt.maxHintLevel}
                                  </span>
                                )}
                                <span className="text-[#566875]">
                                  {formatDurationShort(lt.durationSec)}
                                </span>
                              </div>
                            </div>
                            {lt.attempts > 0 && (
                              <div className="h-1.5 w-full rounded-full bg-[#E5EDF2] overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    lt.errors === 0
                                      ? 'bg-[#1E8261]'
                                      : lt.errorRatePct >= 50
                                      ? 'bg-[#D94F4F]'
                                      : 'bg-[#E09B3D]'
                                  }`}
                                  style={{
                                    width: `${lt.errors === 0 ? 100 : Math.max(8, lt.errorRatePct)}%`,
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 2. Skill Matrix (track-aware coding & design) */}
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-[17px] font-bold text-[#26313B]">
                        Анализатор навыков
                      </h3>
                      {selectedAnalysis.primaryDomain !== 'both' && (
                        <button
                          type="button"
                          onClick={() => setShowSecondaryDomain((v) => !v)}
                          className="text-[13px] font-semibold text-[#04898E] hover:underline cursor-pointer"
                        >
                          {showSecondaryDomain
                            ? 'Скрыть дополнительный блок'
                            : selectedAnalysis.primaryDomain === 'coding'
                            ? 'Показать также дизайн'
                            : 'Показать также код Python'}
                        </button>
                      )}
                    </div>

                    {(selectedAnalysis.primaryDomain === 'coding' ||
                      selectedAnalysis.primaryDomain === 'both' ||
                      showSecondaryDomain) &&
                      renderSkillGroup(
                        'Разработка на Python',
                        <Code2 size={17} className="text-[#04898E]" />,
                        selectedAnalysis.codingSkills
                      )}

                    {(selectedAnalysis.primaryDomain === 'design' ||
                      selectedAnalysis.primaryDomain === 'both' ||
                      showSecondaryDomain) &&
                      renderSkillGroup(
                        'Дизайн игры и визуальное мышление',
                        <Palette size={17} className="text-[#04898E]" />,
                        selectedAnalysis.designSkills
                      )}
                  </div>

                  {/* 3. End-to-End Lesson Timeline */}
                  <div className="space-y-2.5">
                    <h3 className="text-[16px] font-bold text-[#26313B]">
                      Прохождение урока от начала до конца
                    </h3>
                    <div className="divide-y divide-[#E5EDF2] border border-[#E5EDF2] rounded-2xl bg-[#F9FBFD]">
                      {selectedAnalysis.timeline.map((stage) => {
                        const Icon =
                          stage.status === 'done'
                            ? CheckCircle2
                            : stage.status === 'in_progress'
                            ? Compass
                            : Circle;
                        const color =
                          stage.status === 'done'
                            ? 'text-[#1E8261]'
                            : stage.status === 'in_progress'
                            ? 'text-[#04898E]'
                            : 'text-[#8BA1B0]';
                        return (
                          <div key={stage.id} className="p-3.5 flex items-start gap-3">
                            <Icon size={17} className={`mt-0.5 shrink-0 ${color}`} />
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[14px] font-semibold text-[#26313B]">
                                  {stage.title}
                                </span>
                                <span className={`text-[12.5px] font-semibold ${color}`}>
                                  {stage.statusText}
                                </span>
                              </div>
                              <div className="text-[12.5px] text-[#566875] mt-0.5">{stage.detail}</div>
                              {stage.friction && (
                                <div className="text-[12.5px] font-medium text-[#A64F14] mt-1">
                                  Внимание: {stage.friction}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 4. Difficulty Zones & Error Breakdown */}
                  <div className="space-y-3">
                    <h3 className="text-[16px] font-bold text-[#26313B]">
                      Где возникают сложности и ошибки
                    </h3>
                    {selectedAnalysis.difficulties.length === 0 ? (
                      <div className="p-3.5 rounded-xl bg-[#EFFAF5] border border-[#9EDBC7] text-[13.5px] font-medium text-[#134734]">
                        Повторяющихся трудностей пока не обнаружено.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {selectedAnalysis.difficulties.map((d) => (
                          <div
                            key={d.id}
                            className={`p-3.5 rounded-xl border ${
                              d.severity === 'attention'
                                ? 'bg-[#FFF7F0] border-[#E7BFA0]'
                                : 'bg-[#F4F8FB] border-[#DCE6EE]'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 text-[14px] font-semibold text-[#26313B]">
                              <TriangleAlert
                                size={15}
                                className={
                                  d.severity === 'attention' ? 'text-[#B45309]' : 'text-[#566875]'
                                }
                              />
                              <span>{d.title}</span>
                            </div>
                            <div className="text-[13px] text-[#566875] mt-0.5">{d.evidence}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    {selectedAnalysis.errorBreakdown.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-[#F9FBFD] border border-[#E5EDF2] space-y-2">
                        <div className="text-[13px] font-bold text-[#26313B]">Типы ошибок Python</div>
                        {selectedAnalysis.errorBreakdown.map((err) => (
                          <div key={err.type} className="text-[13px] flex flex-wrap items-baseline justify-between gap-2">
                            <div>
                              <span className="font-mono font-semibold text-[#8A2626] mr-2">
                                {err.type}
                              </span>
                              <span className="text-[#566875]">{err.tip}</span>
                            </div>
                            <span className="tabular-nums font-semibold text-[#26313B]">
                              {err.count}×
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 5. Invisible in-story micro-checks insight */}
                  <div className="space-y-2.5">
                    <h3 className="text-[16px] font-bold text-[#26313B]">
                      Незаметные игровые мини-выборы
                    </h3>
                    {selectedAnalysis.implicitChecks.length === 0 ? (
                      <p className="text-[13.5px] text-[#566875]">
                        Ученик ещё не нажимал игровые советы внутри шагов кода и дизайна.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#E5EDF2] border border-[#E5EDF2] rounded-2xl bg-[#F9FBFD]">
                        {selectedAnalysis.implicitChecks.map((chk) => (
                          <div key={chk.id} className="p-3.5 space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[13.5px] font-semibold text-[#26313B]">
                                {chk.skill}{' '}
                                <span className="font-normal text-[#6B7E8C]">
                                  · {chk.domain === 'design' ? 'Дизайн' : 'Код'}
                                </span>
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 text-[12.5px] font-semibold ${
                                  chk.optimal ? 'text-[#1E8261]' : 'text-[#A64F14]'
                                }`}
                              >
                                {chk.optimal ? <CheckCircle2 size={13} /> : <TriangleAlert size={13} />}
                                {chk.optimal ? 'Осознанно' : 'Есть повод обсудить'}
                              </span>
                            </div>
                            <div className="text-[12.5px] text-[#566875]">{chk.prompt}</div>
                            <div className="text-[13px] text-[#26313B]">
                              Ответ: <strong>{chk.choiceLabel}</strong>
                              {chk.switchedCount > 0 && (
                                <span className="text-[#6B7E8C]">
                                  {' '}
                                  (переключал {chk.switchedCount}×)
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 6. Tailored gentle oral questions */}
                  <div className="p-4 rounded-2xl bg-[#F4F8FB] border border-[#DCE6EE] space-y-2">
                    <div className="text-[14px] font-bold text-[#26313B]">
                      Что мягко спросить у ученика
                    </div>
                    <ul className="space-y-1.5 text-[13.5px] text-[#354652] list-disc pl-5">
                      {selectedAnalysis.suggestedQuestions.map((q, idx) => (
                        <li key={idx}>{q}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Hint levels opened per task */}
                  {(() => {
                    const hintSummary = summarizeHintLevels(selected.events);
                    return (
                      <div>
                        <h3 className="text-[15px] font-bold text-[#26313B] mb-2">
                          Подсказки по шагам редактора
                        </h3>
                        {hintSummary.length === 0 ? (
                          <div className="p-3.5 rounded-xl bg-[#DDF4ED]/70 border border-[#9EDBC7] text-[13.5px] font-medium text-[#134734]">
                            Подсказки не открывались — ученик проходит шаги самостоятельно.
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {hintSummary.map((item) => {
                              const badgeStyle =
                                item.maxLevel === 1
                                  ? 'bg-[#E0F5F6] border-[#9CDCDF] text-[#026468]'
                                  : item.maxLevel === 2
                                  ? 'bg-[#FEF6D4] border-[#E8C55A] text-[#5C4400]'
                                  : 'bg-[#FCEAEA] border-[#F0BABA] text-[#8A2626]';
                              const levelText =
                                item.maxLevel === 1
                                  ? 'Ур. 1 (идея)'
                                  : item.maxLevel === 2
                                  ? 'Ур. 2 (1-я строка)'
                                  : 'Ур. 3 (решение)';
                              return (
                                <div
                                  key={item.taskId}
                                  className={`px-3 py-1.5 rounded-lg border text-[13px] font-semibold inline-flex items-center gap-2 ${badgeStyle}`}
                                >
                                  <span className="tabular-nums">
                                    {item.index}. {item.shortTitle}
                                  </span>
                                  <span className="opacity-65">—</span>
                                  <span>{levelText}</span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Saved main Python code preview */}
                  <div>
                    <h3 className="text-[15px] font-bold text-[#26313B] mb-2">Итоговый Python-код</h3>
                    <pre className="p-4 rounded-xl bg-[#F4F8FB] border border-[#E5EDF2] font-mono text-[12.5px] leading-relaxed text-[#26313B] max-h-56 overflow-auto">
                      <code>{selected.project.mainCode || '# Код ещё не сохранён'}</code>
                    </pre>
                  </div>
                </div>

                {/* Manual oral answers */}
                <div className="bg-white rounded-[22px] border border-[#D5E0E8] p-6">
                  <h3 className="text-[18px] font-bold text-[#26313B] mb-1 inline-flex items-center gap-2">
                    <MessageSquarePlus size={19} className="text-[#04898E]" />
                    <span>Фиксация устных ответов</span>
                  </h3>
                  <p className="text-[14px] text-[#566875] mb-4">
                    Аудио и видео не записываются — наставник вручную фиксирует суть ответа ребёнка.
                  </p>

                  <form onSubmit={handleSaveNote} className="space-y-3 mb-5">
                    <input
                      type="text"
                      value={noteQuestion}
                      onChange={(e) => setNoteQuestion(e.target.value)}
                      placeholder="Вопрос (например: Зачем нужна переменная score?)"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#D5E0E8] bg-[#F9FBFD] text-[14.5px] outline-none focus:border-[#04898E] focus:bg-white"
                    />
                    <textarea
                      rows={2}
                      value={noteAnswer}
                      onChange={(e) => setNoteAnswer(e.target.value)}
                      placeholder="Краткое содержание ответа участника"
                      className="w-full p-3.5 rounded-xl border border-[#D5E0E8] bg-[#F9FBFD] text-[14.5px] outline-none focus:border-[#04898E] focus:bg-white"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={noteCriterion}
                        onChange={(e) => setNoteCriterion(e.target.value)}
                        className="h-11 px-3 rounded-xl border border-[#D5E0E8] bg-[#F9FBFD] text-[14px]"
                      >
                        <option>Понимание переменных</option>
                        <option>Условия if и отступы</option>
                        <option>Игровой цикл update(dt)</option>
                        <option>Столкновения и HUD</option>
                        <option>Работа со списками и for</option>
                      </select>
                      <select
                        value={noteResult}
                        onChange={(e) => setNoteResult(e.target.value as MentorNote['result'])}
                        className="h-11 px-3 rounded-xl border border-[#D5E0E8] bg-[#F9FBFD] text-[14px]"
                      >
                        <option value="understood">Тема усвоена</option>
                        <option value="needs_practice">Нужна дополнительная практика</option>
                        <option value="insufficient_data">Недостаточно данных</option>
                      </select>
                    </div>
                    <button
                      type="submit"
                      className="h-11 px-5 rounded-xl bg-[#04898E] hover:bg-[#03767A] text-white font-semibold text-[14.5px] cursor-pointer"
                    >
                      Сохранить наблюдение
                    </button>
                  </form>

                  {selected.mentorNotes.length > 0 && (
                    <div className="space-y-2.5 pt-4 border-t border-[#E5EDF2]">
                      {selected.mentorNotes.map((n) => (
                        <div key={n.id} className="p-3.5 rounded-xl bg-[#F4F8FB] border border-[#E5EDF2] text-[14px]">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-semibold text-[#26313B]">{n.criterion}</span>
                            <span className="text-[12.5px] font-semibold text-[#04898E]">
                              {n.result === 'understood'
                                ? 'Усвоено'
                                : n.result === 'needs_practice'
                                ? 'Нужна практика'
                                : 'Мало данных'}
                            </span>
                          </div>
                          <div className="text-[#3D4E5B]">
                            <strong>Вопрос:</strong> {n.question}
                          </div>
                          <div className="text-[#566875]">
                            <strong>Ответ:</strong> {n.answerSummary}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
