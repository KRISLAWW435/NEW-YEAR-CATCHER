import { jsPDF } from 'jspdf';
import { ImportedParticipant } from '../types';
import { LAB_TASKS } from '../data/curriculum';
import { analyzeStudent, StudentAnalysisReport } from './knowledgeAnalyzer';

const PAGE_W = 1240;
const PAGE_H = 1754;
const PAD_X = 68;
const CONTENT_W = PAGE_W - PAD_X * 2;
const TOP_Y = 68;
const BOTTOM_Y = PAGE_H - 86;

const COLORS = {
  bg: '#FFFFFF',
  softBg: '#F4F8FB',
  subtleBg: '#F9FBFD',
  border: '#D5E0E8',
  softBorder: '#E5EDF2',
  ink: '#26313B',
  muted: '#566875',
  teal: '#04898E',
  tealSoft: '#E0F5F6',
  tealText: '#026468',
  mint: '#1E8261',
  mintSoft: '#EFFAF5',
  mintBorder: '#9EDBC7',
  amber: '#A64F14',
  amberBar: '#E0B74F',
  amberSoft: '#FEF6D4',
  amberBorder: '#E8C55A',
  coral: '#B83A3A',
  coralBar: '#D94F4F',
  coralSoft: '#FCEAEA',
  coralBorder: '#F0BABA',
  warnBg: '#FFF7F0',
  warnBorder: '#E7BFA0',
};

function formatDurationShort(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return '—';
  if (seconds < 60) return `${seconds} сек`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? `${m} мин ${s} с` : `${m} мин`;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill?: string,
  stroke?: string,
  lineWidth = 1.5
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [''];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(word).width <= maxWidth) {
        current = word;
      } else {
        // Break overly long token cleanly
        let chunk = '';
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width > maxWidth) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

class PdfComposer {
  pages: HTMLCanvasElement[] = [];
  ctx!: CanvasRenderingContext2D;
  y = TOP_Y;
  private reportTitle: string;

  constructor(reportTitle: string) {
    this.reportTitle = reportTitle;
    this.addPage();
  }

  addPage() {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D недоступен');

    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    // Subtle top accent bar on every page
    ctx.fillStyle = COLORS.teal;
    ctx.fillRect(0, 0, PAGE_W, 8);

    this.pages.push(canvas);
    this.ctx = ctx;
    this.y = TOP_Y;
  }

  ensureSpace(heightNeeded: number): boolean {
    if (this.y + heightNeeded > BOTTOM_Y) {
      this.addPage();
      return true;
    }
    return false;
  }

  drawSectionTitle(title: string, subtitle?: string) {
    this.ensureSpace(subtitle ? 74 : 50);
    const ctx = this.ctx;
    ctx.fillStyle = COLORS.ink;
    ctx.font = '700 24px Rubik, Manrope, system-ui, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText(title, PAD_X, this.y);
    this.y += 32;
    if (subtitle) {
      ctx.fillStyle = COLORS.muted;
      ctx.font = '500 16px Manrope, system-ui, sans-serif';
      ctx.fillText(subtitle, PAD_X, this.y);
      this.y += 26;
    }
    this.y += 6;
  }

  finalizeAndSave(filename: string) {
    const total = this.pages.length;
    const dateStr = new Date().toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    this.pages.forEach((canvas, idx) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.strokeStyle = COLORS.softBorder;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(PAD_X, PAGE_H - 60);
      ctx.lineTo(PAGE_W - PAD_X, PAGE_H - 60);
      ctx.stroke();

      ctx.fillStyle = COLORS.muted;
      ctx.font = '500 14px Manrope, system-ui, sans-serif';
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.fillText(`${this.reportTitle} · ${dateStr}`, PAD_X, PAGE_H - 44);
      ctx.textAlign = 'right';
      ctx.fillText(`Стр. ${idx + 1} из ${total}`, PAGE_W - PAD_X, PAGE_H - 44);
      ctx.textAlign = 'left';
    });

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    this.pages.forEach((canvas, idx) => {
      if (idx > 0) pdf.addPage();
      const imgData = canvas.toDataURL('image/jpeg', 0.94);
      pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    });
    pdf.save(filename);
  }
}

interface AnalyzedEntry {
  participant: ImportedParticipant;
  analysis: StudentAnalysisReport;
}

function drawBadge(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  bg: string,
  border: string,
  color: string
): number {
  ctx.font = '700 14px Manrope, system-ui, sans-serif';
  const tw = ctx.measureText(text).width;
  const w = tw + 22;
  drawRoundRect(ctx, x, y, w, 28, 8, bg, border, 1.2);
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 11, y + 14.5);
  ctx.textBaseline = 'top';
  return w;
}

function drawGroupSummaryPages(composer: PdfComposer, entries: AnalyzedEntry[]) {
  const ctx = composer.ctx;
  const total = entries.length;
  const completed = entries.filter((e) => e.participant.progress.projectCompleted).length;
  const diagDone = entries.filter((e) => e.participant.progress.diagnosticCompleted).length;
  const coreCount = LAB_TASKS.filter((t) => !t.isOptional).length;

  const avgTaskPct = total
    ? Math.round(
        (entries.reduce(
          (sum, e) =>
            sum +
            Math.min(
              coreCount,
              e.participant.progress.completedTasks.filter(
                (id) => !LAB_TASKS.find((t) => t.id === id)?.isOptional
              ).length
            ) /
              coreCount,
          0
        ) /
          total) *
          100
      )
    : 0;

  const warmupAccs = entries
    .map((e) => e.analysis.warmupStats.accuracyPct)
    .filter((v): v is number => v !== null);
  const avgWarmupAcc = warmupAccs.length
    ? Math.round(warmupAccs.reduce((a, b) => a + b, 0) / warmupAccs.length)
    : null;

  const labAccs = entries
    .map((e) => e.analysis.overallStats.labSuccessRatePct)
    .filter((v): v is number => v !== null);
  const avgLabAcc = labAccs.length
    ? Math.round(labAccs.reduce((a, b) => a + b, 0) / labAccs.length)
    : null;

  const totalWarmupMistakes = entries.reduce((s, e) => s + e.analysis.warmupStats.totalMistakes, 0);
  const totalWarmupChecks = entries.reduce((s, e) => s + e.analysis.warmupStats.totalChecks, 0);
  const totalLabMistakes = entries.reduce(
    (s, e) => s + e.participant.attempts.filter((a) => !a.success).length,
    0
  );
  const medianMin = median(entries.map((e) => Math.round(e.participant.session.activeSeconds / 60)));

  // Hero Report Banner
  drawRoundRect(ctx, PAD_X, composer.y, CONTENT_W, 118, 20, COLORS.softBg, COLORS.border, 1.5);
  ctx.fillStyle = COLORS.tealText;
  ctx.font = '700 14px Manrope, system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('NEW YEAR CATCHER · ОТЧЁТ НАСТАВНИКА', PAD_X + 26, composer.y + 22);

  ctx.fillStyle = COLORS.ink;
  ctx.font = '700 32px Rubik, Manrope, system-ui, sans-serif';
  ctx.fillText(
    total > 1 ? `Статистика группы и разбор учеников (${total})` : `Статистика ученика: ${entries[0]?.participant.profile.nickname || ''}`,
    PAD_X + 26,
    composer.y + 46
  );

  ctx.fillStyle = COLORS.muted;
  ctx.font = '500 15px Manrope, system-ui, sans-serif';
  ctx.fillText(
    `Включает сводку группы, точность разминки, частые ошибки и персональную карточку каждого участника.`,
    PAD_X + 26,
    composer.y + 88
  );
  composer.y += 140;

  // Group KPI Grid (3x2)
  const kpis = [
    { label: 'Учеников в отчёте', value: `${total}`, sub: `Разминку прошли: ${diagDone}` },
    {
      label: 'Средняя точность разминки',
      value: avgWarmupAcc !== null ? `${avgWarmupAcc}%` : '—',
      sub: `Ошибок: ${totalWarmupMistakes} из ${totalWarmupChecks}`,
    },
    {
      label: 'Основные шаги кода',
      value: `${avgTaskPct}%`,
      sub: `Точность кода: ${avgLabAcc !== null ? `${avgLabAcc}%` : '—'} (ош. ${totalLabMistakes})`,
    },
    { label: 'Завершили проект', value: `${completed}/${total}`, sub: `Медиана времени: ${medianMin} мин` },
    {
      label: 'Своя графика',
      value: `${entries.filter((e) => e.participant.assets.some((a) => a.isCustom && a.origin !== 'library')).length}/${total}`,
      sub: 'Загрузили свои спрайты',
    },
    {
      label: 'Всего ошибок (разминка + код)',
      value: `${totalWarmupMistakes + totalLabMistakes}`,
      sub: `Разминка: ${totalWarmupMistakes} · Код: ${totalLabMistakes}`,
    },
  ];

  const cardW = (CONTENT_W - 28) / 3;
  const cardH = 98;
  kpis.forEach((kpi, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = PAD_X + col * (cardW + 14);
    const y = composer.y + row * (cardH + 14);
    drawRoundRect(composer.ctx, x, y, cardW, cardH, 14, COLORS.subtleBg, COLORS.softBorder, 1.5);
    composer.ctx.fillStyle = COLORS.muted;
    composer.ctx.font = '600 13.5px Manrope, system-ui, sans-serif';
    composer.ctx.fillText(kpi.label, x + 16, y + 14);
    composer.ctx.fillStyle = COLORS.ink;
    composer.ctx.font = '700 28px Rubik, Manrope, system-ui, sans-serif';
    composer.ctx.fillText(kpi.value, x + 16, y + 38);
    composer.ctx.fillStyle = COLORS.muted;
    composer.ctx.font = '500 12.5px Manrope, system-ui, sans-serif';
    composer.ctx.fillText(kpi.sub, x + 16, y + 73);
  });
  composer.y += cardH * 2 + 38;

  // Group Warmup Hotspots + Python Error Breakdown side-by-side
  const warmupTopicMap = new Map<
    string,
    { topic: string; wrongCount: number; attempts: number; students: number }
  >();
  const pyErrMap: Record<string, number> = {};
  for (const { participant: p, analysis } of entries) {
    for (const w of analysis.warmupStats.items) {
      if (w.wrongCount <= 0) continue;
      const prev = warmupTopicMap.get(w.taskId);
      warmupTopicMap.set(w.taskId, {
        topic: w.topic,
        wrongCount: (prev?.wrongCount ?? 0) + w.wrongCount,
        attempts: (prev?.attempts ?? 0) + w.attempts,
        students: (prev?.students ?? 0) + 1,
      });
    }
    for (const a of p.attempts) {
      if (!a.success) {
        const key = a.errorType || 'Logic';
        pyErrMap[key] = (pyErrMap[key] || 0) + 1;
      }
    }
  }
  const warmupSpots = Array.from(warmupTopicMap.values()).sort((a, b) => b.wrongCount - a.wrongCount);
  const pyErrors = Object.entries(pyErrMap).sort((a, b) => b[1] - a[1]);

  if (warmupSpots.length > 0 || pyErrors.length > 0) {
    const maxItems = Math.max(warmupSpots.length, pyErrors.length, 1);
    const boxH = 74 + Math.min(7, maxItems) * 40;
    composer.ensureSpace(boxH + 16);

    const halfW = (CONTENT_W - 18) / 2;
    const startY = composer.y;

    // Left: Warmup group errors
    drawRoundRect(composer.ctx, PAD_X, startY, halfW, boxH, 16, COLORS.subtleBg, COLORS.softBorder, 1.5);
    composer.ctx.fillStyle = COLORS.ink;
    composer.ctx.font = '700 17px Rubik, Manrope, system-ui, sans-serif';
    composer.ctx.fillText('Ошибки группы в разминке', PAD_X + 18, startY + 18);
    if (warmupSpots.length === 0) {
      composer.ctx.fillStyle = COLORS.muted;
      composer.ctx.font = '500 14px Manrope, system-ui, sans-serif';
      composer.ctx.fillText('Ошибок в разминке не зафиксировано.', PAD_X + 18, startY + 54);
    } else {
      warmupSpots.slice(0, 7).forEach((sp, i) => {
        const ry = startY + 54 + i * 40;
        const pct = Math.round((sp.wrongCount / Math.max(1, sp.attempts)) * 100);
        composer.ctx.fillStyle = COLORS.ink;
        composer.ctx.font = '600 14px Manrope, system-ui, sans-serif';
        composer.ctx.fillText(`${sp.topic}`, PAD_X + 18, ry);
        composer.ctx.textAlign = 'right';
        composer.ctx.fillStyle = COLORS.coral;
        composer.ctx.fillText(
          `${sp.wrongCount} ош. (${pct}%) · ${sp.students} уч.`,
          PAD_X + halfW - 18,
          ry
        );
        composer.ctx.textAlign = 'left';
        drawRoundRect(composer.ctx, PAD_X + 18, ry + 21, halfW - 36, 7, 4, COLORS.coralSoft);
        drawRoundRect(
          composer.ctx,
          PAD_X + 18,
          ry + 21,
          Math.max(12, ((halfW - 36) * sp.wrongCount) / Math.max(1, totalWarmupMistakes)),
          7,
          4,
          COLORS.coralBar
        );
      });
    }

    // Right: Python error types
    const rx = PAD_X + halfW + 18;
    drawRoundRect(composer.ctx, rx, startY, halfW, boxH, 16, COLORS.subtleBg, COLORS.softBorder, 1.5);
    composer.ctx.fillStyle = COLORS.ink;
    composer.ctx.font = '700 17px Rubik, Manrope, system-ui, sans-serif';
    composer.ctx.fillText('Частые ошибки Python в коде', rx + 18, startY + 18);
    if (pyErrors.length === 0) {
      composer.ctx.fillStyle = COLORS.muted;
      composer.ctx.font = '500 14px Manrope, system-ui, sans-serif';
      composer.ctx.fillText('Ошибок Python в коде пока не зафиксировано.', rx + 18, startY + 54);
    } else {
      const totalPy = pyErrors.reduce((s, [, c]) => s + c, 0);
      pyErrors.slice(0, 7).forEach(([type, count], i) => {
        const ry = startY + 54 + i * 40;
        composer.ctx.fillStyle = COLORS.ink;
        composer.ctx.font = '600 14px "JetBrains Mono", monospace';
        composer.ctx.fillText(type, rx + 18, ry);
        composer.ctx.textAlign = 'right';
        composer.ctx.font = '600 14px Manrope, system-ui, sans-serif';
        composer.ctx.fillStyle = COLORS.coral;
        composer.ctx.fillText(
          `${count}× (${Math.round((count / Math.max(1, totalPy)) * 100)}%)`,
          rx + halfW - 18,
          ry
        );
        composer.ctx.textAlign = 'left';
        drawRoundRect(composer.ctx, rx + 18, ry + 21, halfW - 36, 7, 4, COLORS.coralSoft);
        drawRoundRect(
          composer.ctx,
          rx + 18,
          ry + 21,
          Math.max(12, ((halfW - 36) * count) / Math.max(1, totalPy)),
          7,
          4,
          COLORS.coralBar
        );
      });
    }
    composer.y += boxH + 24;
  }

  // Group Comparison Table
  composer.drawSectionTitle(
    'Сводная таблица участников',
    'Ключевые показатели разминки, программирования и главные зоны затруднений'
  );

  const cols = [
    { label: 'Ученик', w: 205 },
    { label: 'Трек и статус', w: 175 },
    { label: 'Разминка', w: 180 },
    { label: 'Код Python', w: 170 },
    { label: 'Время', w: 80 },
    { label: 'Где больше всего ошибок', w: CONTENT_W - 205 - 175 - 180 - 170 - 80 },
  ];

  const drawTableHeader = () => {
    drawRoundRect(composer.ctx, PAD_X, composer.y, CONTENT_W, 38, 10, COLORS.softBg, COLORS.border, 1);
    let cx = PAD_X + 12;
    composer.ctx.fillStyle = COLORS.muted;
    composer.ctx.font = '700 13px Manrope, system-ui, sans-serif';
    composer.ctx.textBaseline = 'middle';
    for (const c of cols) {
      composer.ctx.fillText(c.label, cx, composer.y + 19);
      cx += c.w;
    }
    composer.ctx.textBaseline = 'top';
    composer.y += 42;
  };

  composer.ensureSpace(96);
  drawTableHeader();

  for (const { participant: p, analysis } of entries) {
    composer.ctx.font = '500 13px Manrope, system-ui, sans-serif';
    const hotspotLines = wrapText(
      composer.ctx,
      analysis.overallStats.mostProblematicArea || 'Без ошибок',
      cols[5].w - 18
    ).slice(0, 2);
    const rowH = Math.max(54, hotspotLines.length * 18 + 22);

    if (composer.ensureSpace(rowH + 6)) {
      drawTableHeader();
    }

    drawRoundRect(composer.ctx, PAD_X, composer.y, CONTENT_W, rowH, 8, COLORS.bg, COLORS.softBorder, 1);
    let cx = PAD_X + 12;
    const ty = composer.y + 11;

    // 1. Name
    composer.ctx.fillStyle = COLORS.ink;
    composer.ctx.font = '700 14px Manrope, system-ui, sans-serif';
    composer.ctx.fillText(wrapText(composer.ctx, p.profile.nickname, cols[0].w - 16)[0], cx, ty);
    composer.ctx.fillStyle = COLORS.muted;
    composer.ctx.font = '500 12px Manrope, system-ui, sans-serif';
    composer.ctx.fillText(
      p.progress.projectCompleted ? 'Проект завершён' : 'В процессе',
      cx,
      ty + 20
    );
    cx += cols[0].w;

    // 2. Track & Status
    composer.ctx.fillStyle = COLORS.ink;
    composer.ctx.font = '600 13px Manrope, system-ui, sans-serif';
    composer.ctx.fillText(wrapText(composer.ctx, analysis.trackLabel, cols[1].w - 14)[0], cx, ty);
    composer.ctx.fillStyle = COLORS.tealText;
    composer.ctx.font = '600 12px Manrope, system-ui, sans-serif';
    composer.ctx.fillText(analysis.overallLabel, cx, ty + 20);
    cx += cols[1].w;

    // 3. Warmup
    const wAcc =
      analysis.warmupStats.accuracyPct !== null ? `${analysis.warmupStats.accuracyPct}%` : '—';
    composer.ctx.fillStyle = COLORS.ink;
    composer.ctx.font = '700 13.5px Manrope, system-ui, sans-serif';
    composer.ctx.fillText(
      `С 1-й: ${analysis.warmupStats.firstTryCount}/${analysis.warmupStats.totalAvailable} (${wAcc})`,
      cx,
      ty
    );
    composer.ctx.fillStyle = analysis.warmupStats.totalMistakes > 0 ? COLORS.coral : COLORS.mint;
    composer.ctx.font = '600 12px Manrope, system-ui, sans-serif';
    composer.ctx.fillText(`Ошибок в разминке: ${analysis.warmupStats.totalMistakes}`, cx, ty + 20);
    cx += cols[2].w;

    // 4. Lab Python
    const lAcc =
      analysis.overallStats.labSuccessRatePct !== null
        ? `${analysis.overallStats.labSuccessRatePct}%`
        : '—';
    const labErrs = p.attempts.filter((a) => !a.success).length;
    composer.ctx.fillStyle = COLORS.ink;
    composer.ctx.font = '700 13.5px Manrope, system-ui, sans-serif';
    composer.ctx.fillText(
      `Шагов: ${p.progress.completedTasks.length} · Точн.: ${lAcc}`,
      cx,
      ty
    );
    composer.ctx.fillStyle = labErrs > 0 ? COLORS.coral : COLORS.muted;
    composer.ctx.font = '600 12px Manrope, system-ui, sans-serif';
    composer.ctx.fillText(`Запусков: ${p.attempts.length} · Ош.: ${labErrs}`, cx, ty + 20);
    cx += cols[3].w;

    // 5. Time
    composer.ctx.fillStyle = COLORS.ink;
    composer.ctx.font = '600 13px Manrope, system-ui, sans-serif';
    composer.ctx.fillText(`${Math.round(p.session.activeSeconds / 60)} мин`, cx, ty + 8);
    cx += cols[4].w;

    // 6. Top Hotspot
    composer.ctx.fillStyle = analysis.overallStats.mostProblematicArea ? COLORS.amber : COLORS.mint;
    composer.ctx.font = '600 12.5px Manrope, system-ui, sans-serif';
    hotspotLines.forEach((line, lIdx) => {
      composer.ctx.fillText(line, cx, ty + lIdx * 17);
    });

    composer.y += rowH + 6;
  }
}

function drawStudentDetailPages(
  composer: PdfComposer,
  entry: AnalyzedEntry,
  indexNum: number,
  startOnNewPage = true
) {
  const { participant: p, analysis } = entry;
  if (startOnNewPage) {
    composer.addPage();
  }

  const ctx = composer.ctx;

  // Student Header Card
  ctx.font = '500 14.5px Manrope, system-ui, sans-serif';
  const summaryLines = wrapText(ctx, analysis.overallSummary, CONTENT_W - 44);
  const headerH = 98 + summaryLines.length * 21;
  drawRoundRect(ctx, PAD_X, composer.y, CONTENT_W, headerH, 18, COLORS.softBg, COLORS.border, 1.5);

  ctx.fillStyle = COLORS.tealText;
  ctx.font = '700 13px Manrope, system-ui, sans-serif';
  ctx.fillText(`УЧЕНИК #${indexNum} · ${analysis.trackLabel.toUpperCase()}`, PAD_X + 22, composer.y + 18);

  ctx.fillStyle = COLORS.ink;
  ctx.font = '700 26px Rubik, Manrope, system-ui, sans-serif';
  ctx.fillText(p.profile.nickname, PAD_X + 22, composer.y + 38);

  // Status badge on right
  const badgeColors =
    analysis.overallStatus === 'confident'
      ? { bg: COLORS.mintSoft, bd: COLORS.mintBorder, fg: COLORS.mint }
      : analysis.overallStatus === 'needs_support'
      ? { bg: COLORS.warnBg, bd: COLORS.warnBorder, fg: COLORS.amber }
      : { bg: COLORS.tealSoft, bd: '#9CDCDF', fg: COLORS.tealText };
  ctx.font = '700 14px Manrope, system-ui, sans-serif';
  const badgeW = ctx.measureText(analysis.overallLabel).width + 26;
  drawBadge(
    ctx,
    analysis.overallLabel,
    PAD_X + CONTENT_W - badgeW - 22,
    composer.y + 20,
    badgeColors.bg,
    badgeColors.bd,
    badgeColors.fg
  );

  ctx.fillStyle = COLORS.muted;
  ctx.font = '500 13.5px Manrope, system-ui, sans-serif';
  ctx.fillText(
    `Активность: ${Math.round(p.session.activeSeconds / 60)} мин · Разминка: ${formatDurationShort(analysis.warmupStats.totalDurationSec)} · Своих изображений: ${p.assets.filter((a) => a.isCustom && a.origin !== 'library').length}/4`,
    PAD_X + 22,
    composer.y + 72
  );

  ctx.fillStyle = COLORS.ink;
  ctx.font = '500 14.5px Manrope, system-ui, sans-serif';
  summaryLines.forEach((line, idx) => {
    ctx.fillText(line, PAD_X + 22, composer.y + 100 + idx * 21);
  });
  composer.y += headerH + 16;

  // 4 Student KPI Boxes
  const kpis = [
    {
      label: 'Точность разминки',
      val: analysis.warmupStats.accuracyPct !== null ? `${analysis.warmupStats.accuracyPct}%` : '—',
      sub: `Ошибок: ${analysis.warmupStats.totalMistakes} из ${analysis.warmupStats.totalChecks}`,
    },
    {
      label: 'С 1-й попытки (разминка)',
      val: `${analysis.warmupStats.firstTryCount}/${analysis.warmupStats.totalAvailable}`,
      sub: `С ошибками: ${analysis.warmupStats.solvedWithErrorsCount}`,
    },
    {
      label: 'Точность в коде',
      val:
        analysis.overallStats.labSuccessRatePct !== null
          ? `${analysis.overallStats.labSuccessRatePct}%`
          : '—',
      sub: `Запусков: ${p.attempts.length} · Испр.: ${p.attempts.filter((a) => a.fixedAfterError).length}`,
    },
    {
      label: 'Всего ошибок / подсказок',
      val: `${analysis.overallStats.totalMistakesAll} / ${analysis.overallStats.totalHintsOpened}`,
      sub: `Проверок всего: ${analysis.overallStats.totalChecksAll}`,
    },
  ];
  const kw = (CONTENT_W - 36) / 4;
  kpis.forEach((k, i) => {
    const x = PAD_X + i * (kw + 12);
    drawRoundRect(composer.ctx, x, composer.y, kw, 86, 12, COLORS.subtleBg, COLORS.softBorder, 1.2);
    composer.ctx.fillStyle = COLORS.muted;
    composer.ctx.font = '600 12.5px Manrope, system-ui, sans-serif';
    composer.ctx.fillText(k.label, x + 12, composer.y + 12);
    composer.ctx.fillStyle = COLORS.ink;
    composer.ctx.font = '700 22px Rubik, Manrope, system-ui, sans-serif';
    composer.ctx.fillText(k.val, x + 12, composer.y + 34);
    composer.ctx.fillStyle = COLORS.muted;
    composer.ctx.font = '500 12px Manrope, system-ui, sans-serif';
    composer.ctx.fillText(k.sub, x + 12, composer.y + 63);
  });
  composer.y += 102;

  if (analysis.overallStats.mostProblematicArea) {
    composer.ensureSpace(54);
    drawRoundRect(composer.ctx, PAD_X, composer.y, CONTENT_W, 42, 10, COLORS.warnBg, COLORS.warnBorder, 1.2);
    composer.ctx.fillStyle = COLORS.amber;
    composer.ctx.font = '700 13.5px Manrope, system-ui, sans-serif';
    composer.ctx.fillText(
      `Больше всего ошибок: ${analysis.overallStats.mostProblematicArea}`,
      PAD_X + 16,
      composer.y + 13
    );
    composer.y += 56;
  }

  // Ranked Mistake Hotspots
  if (analysis.mistakeHotspots.length > 0) {
    composer.drawSectionTitle('Где ученик допускал ошибки и как часто');
    for (const spot of analysis.mistakeHotspots) {
      composer.ctx.font = '500 13px Manrope, system-ui, sans-serif';
      const detailLines = wrapText(composer.ctx, spot.detail, CONTENT_W - 32).slice(0, 2);
      const cardH = 52 + detailLines.length * 18;
      composer.ensureSpace(cardH + 8);

      drawRoundRect(
        composer.ctx,
        PAD_X,
        composer.y,
        CONTENT_W,
        cardH,
        12,
        COLORS.subtleBg,
        COLORS.softBorder,
        1.2
      );
      const isWarmup = spot.source === 'warmup';
      const bW = drawBadge(
        composer.ctx,
        spot.sourceLabel,
        PAD_X + 14,
        composer.y + 10,
        isWarmup ? COLORS.amberSoft : COLORS.tealSoft,
        isWarmup ? COLORS.amberBorder : '#9CDCDF',
        isWarmup ? COLORS.amber : COLORS.tealText
      );
      composer.ctx.fillStyle = COLORS.ink;
      composer.ctx.font = '700 14.5px Manrope, system-ui, sans-serif';
      composer.ctx.fillText(spot.title, PAD_X + 24 + bW, composer.y + 16);

      composer.ctx.textAlign = 'right';
      composer.ctx.fillStyle = COLORS.coral;
      composer.ctx.font = '700 13.5px Manrope, system-ui, sans-serif';
      composer.ctx.fillText(
        `${spot.mistakeCount} ош.${spot.totalCount ? ` из ${spot.totalCount}` : ''} · частота ${spot.frequencyPct ?? 0}% (${spot.shareOfErrorsPct}% всех ош.)`,
        PAD_X + CONTENT_W - 14,
        composer.y + 16
      );
      composer.ctx.textAlign = 'left';

      // Progress bar
      const barY = composer.y + 42;
      drawRoundRect(composer.ctx, PAD_X + 14, barY, CONTENT_W - 28, 7, 4, COLORS.softBorder);
      const fillRatio = Math.max(8, spot.frequencyPct ?? spot.shareOfErrorsPct) / 100;
      drawRoundRect(
        composer.ctx,
        PAD_X + 14,
        barY,
        (CONTENT_W - 28) * fillRatio,
        7,
        4,
        spot.severity === 'high' ? COLORS.coralBar : spot.severity === 'medium' ? COLORS.amberBar : COLORS.teal
      );

      composer.ctx.fillStyle = COLORS.muted;
      composer.ctx.font = '500 13px Manrope, system-ui, sans-serif';
      detailLines.forEach((line, lIdx) => {
        composer.ctx.fillText(line, PAD_X + 14, barY + 14 + lIdx * 17);
      });
      composer.y += cardH + 8;
    }
    composer.y += 10;
  }

  // Detailed Warmup Breakdown
  composer.drawSectionTitle(
    'Подробная статистика по разминке',
    `С 1-й попытки: ${analysis.warmupStats.firstTryCount} · С ошибками: ${analysis.warmupStats.solvedWithErrorsCount} · Не решено: ${analysis.warmupStats.unsolvedCount}`
  );

  for (const w of analysis.warmupStats.items) {
    composer.ctx.font = '500 12.5px Manrope, system-ui, sans-serif';
    const wrongItemsText: string[] = [
      ...w.wrongChoices.map(
        (wc) => `${wc.count}× «${wc.label}»${wc.reason ? ` — ${wc.reason}` : ''}`
      ),
      ...w.codeErrors.map(
        (ce) => `${ce.count}× ${ce.type}${ce.message ? ` — ${ce.message}` : ''}`
      ),
    ];
    const wrappedMistakes = wrongItemsText.flatMap((t) =>
      wrapText(composer.ctx, t, CONTENT_W - 44).slice(0, 2)
    );
    const cardH =
      (w.status === 'not_started' ? 42 : 64) +
      (wrappedMistakes.length > 0 ? 12 + wrappedMistakes.length * 18 : 0);

    composer.ensureSpace(cardH + 8);
    drawRoundRect(composer.ctx, PAD_X, composer.y, CONTENT_W, cardH, 12, COLORS.subtleBg, COLORS.softBorder, 1.2);

    composer.ctx.fillStyle = COLORS.ink;
    composer.ctx.font = '700 14.5px Manrope, system-ui, sans-serif';
    composer.ctx.fillText(`${w.index}. ${w.topic} — ${w.title}`, PAD_X + 14, composer.y + 12);

    const statusLabel =
      w.status === 'first_try'
        ? 'С 1-й попытки'
        : w.status === 'with_errors'
        ? `С ошибками (${w.wrongCount}×)`
        : w.status === 'failed'
        ? `Не решено (${w.wrongCount} ош.)`
        : 'Не начато';
    const statusColor =
      w.status === 'first_try'
        ? COLORS.mint
        : w.status === 'with_errors'
        ? COLORS.amber
        : w.status === 'failed'
        ? COLORS.coral
        : COLORS.muted;
    composer.ctx.textAlign = 'right';
    composer.ctx.fillStyle = statusColor;
    composer.ctx.font = '700 13px Manrope, system-ui, sans-serif';
    composer.ctx.fillText(statusLabel, PAD_X + CONTENT_W - 14, composer.y + 13);
    composer.ctx.textAlign = 'left';

    if (w.status !== 'not_started') {
      composer.ctx.fillStyle = COLORS.muted;
      composer.ctx.font = '500 13px Manrope, system-ui, sans-serif';
      composer.ctx.fillText(
        `Проверок: ${w.attempts} · Ошибок: ${w.wrongCount} (${w.errorRatePct}%) · Время: ${formatDurationShort(w.durationSec)}${w.hintUsed ? ' · Подсказка открывалась' : ''}`,
        PAD_X + 14,
        composer.y + 38
      );
    }

    if (wrappedMistakes.length > 0) {
      const boxY = composer.y + 62;
      drawRoundRect(
        composer.ctx,
        PAD_X + 14,
        boxY,
        CONTENT_W - 28,
        wrappedMistakes.length * 18 + 10,
        8,
        COLORS.warnBg,
        COLORS.warnBorder,
        1
      );
      composer.ctx.fillStyle = '#5C3A16';
      composer.ctx.font = '500 12.5px Manrope, system-ui, sans-serif';
      wrappedMistakes.forEach((line, lIdx) => {
        composer.ctx.fillText(line, PAD_X + 24, boxY + 6 + lIdx * 18);
      });
    }

    composer.y += cardH + 8;
  }

  // Lab task stats if present
  if (analysis.labTaskStats.length > 0) {
    composer.y += 8;
    composer.drawSectionTitle('Статистика по шагам кода (Лаборатория)');
    for (const lt of analysis.labTaskStats) {
      composer.ensureSpace(46);
      drawRoundRect(composer.ctx, PAD_X, composer.y, CONTENT_W, 38, 10, COLORS.subtleBg, COLORS.softBorder, 1);
      composer.ctx.fillStyle = COLORS.ink;
      composer.ctx.font = '600 13.5px Manrope, system-ui, sans-serif';
      composer.ctx.fillText(
        `${lt.index}. ${lt.shortTitle}${lt.isOptional ? ' (PRO)' : ''}`,
        PAD_X + 14,
        composer.y + 11
      );
      composer.ctx.textAlign = 'right';
      composer.ctx.fillStyle = lt.errors > 0 ? COLORS.coral : COLORS.mint;
      composer.ctx.font = '600 13px Manrope, system-ui, sans-serif';
      composer.ctx.fillText(
        `${lt.completed ? 'Готово' : 'В работе'} · Запусков: ${lt.attempts} · Ошибок: ${lt.errors} (${lt.errorRatePct}%)${lt.topErrorType ? ` · ${lt.topErrorType}` : ''}${lt.maxHintLevel > 0 ? ` · Подск. Ур.${lt.maxHintLevel}` : ''} · ${formatDurationShort(lt.durationSec)}`,
        PAD_X + CONTENT_W - 14,
        composer.y + 11
      );
      composer.ctx.textAlign = 'left';
      composer.y += 44;
    }
  }

  // Skills summary
  const relevantSkills =
    analysis.primaryDomain === 'design'
      ? analysis.designSkills
      : analysis.primaryDomain === 'coding'
      ? analysis.codingSkills
      : [...analysis.codingSkills, ...analysis.designSkills];

  composer.y += 8;
  composer.drawSectionTitle('Оценка навыков');
  for (const sk of relevantSkills) {
    composer.ctx.font = '500 12.5px Manrope, system-ui, sans-serif';
    const evLines = wrapText(composer.ctx, sk.evidence, CONTENT_W - 32).slice(0, 2);
    const sh = 46 + evLines.length * 17;
    composer.ensureSpace(sh + 6);
    drawRoundRect(composer.ctx, PAD_X, composer.y, CONTENT_W, sh, 10, COLORS.subtleBg, COLORS.softBorder, 1);
    composer.ctx.fillStyle = COLORS.ink;
    composer.ctx.font = '700 13.5px Manrope, system-ui, sans-serif';
    composer.ctx.fillText(sk.label, PAD_X + 14, composer.y + 10);
    composer.ctx.textAlign = 'right';
    composer.ctx.fillStyle =
      sk.level === 'strong'
        ? COLORS.mint
        : sk.level === 'needs_support'
        ? COLORS.amber
        : COLORS.tealText;
    composer.ctx.fillText(
      `${sk.statusText}${sk.scorePct !== null ? ` · ${sk.scorePct}%` : ''}`,
      PAD_X + CONTENT_W - 14,
      composer.y + 10
    );
    composer.ctx.textAlign = 'left';

    drawRoundRect(composer.ctx, PAD_X + 14, composer.y + 32, CONTENT_W - 28, 6, 3, COLORS.softBorder);
    if (sk.scorePct !== null) {
      drawRoundRect(
        composer.ctx,
        PAD_X + 14,
        composer.y + 32,
        ((CONTENT_W - 28) * sk.scorePct) / 100,
        6,
        3,
        sk.level === 'strong'
          ? COLORS.mint
          : sk.level === 'needs_support'
          ? COLORS.amberBar
          : COLORS.teal
      );
    }
    composer.ctx.fillStyle = COLORS.muted;
    composer.ctx.font = '500 12.5px Manrope, system-ui, sans-serif';
    evLines.forEach((line, lIdx) => {
      composer.ctx.fillText(line, PAD_X + 14, composer.y + 44 + lIdx * 17);
    });
    composer.y += sh + 6;
  }

  // Oral notes if any
  if (p.mentorNotes.length > 0) {
    composer.y += 8;
    composer.drawSectionTitle('Заметки наставника (устные ответы)');
    for (const note of p.mentorNotes) {
      composer.ctx.font = '500 13px Manrope, system-ui, sans-serif';
      const qLines = wrapText(composer.ctx, `Вопрос: ${note.question}`, CONTENT_W - 28);
      const aLines = wrapText(composer.ctx, `Ответ: ${note.answerSummary}`, CONTENT_W - 28);
      const nh = 34 + (qLines.length + aLines.length) * 18;
      composer.ensureSpace(nh + 8);
      drawRoundRect(composer.ctx, PAD_X, composer.y, CONTENT_W, nh, 10, COLORS.softBg, COLORS.softBorder, 1);
      composer.ctx.fillStyle = COLORS.ink;
      composer.ctx.font = '700 13.5px Manrope, system-ui, sans-serif';
      composer.ctx.fillText(note.criterion, PAD_X + 14, composer.y + 10);
      composer.ctx.textAlign = 'right';
      composer.ctx.fillStyle = COLORS.tealText;
      composer.ctx.fillText(
        note.result === 'understood'
          ? 'Усвоено'
          : note.result === 'needs_practice'
          ? 'Нужна практика'
          : 'Мало данных',
        PAD_X + CONTENT_W - 14,
        composer.y + 10
      );
      composer.ctx.textAlign = 'left';

      composer.ctx.fillStyle = COLORS.ink;
      composer.ctx.font = '500 13px Manrope, system-ui, sans-serif';
      let ny = composer.y + 32;
      for (const l of qLines) {
        composer.ctx.fillText(l, PAD_X + 14, ny);
        ny += 18;
      }
      composer.ctx.fillStyle = COLORS.muted;
      for (const l of aLines) {
        composer.ctx.fillText(l, PAD_X + 14, ny);
        ny += 18;
      }
      composer.y += nh + 8;
    }
  }
}

export async function exportMentorPdfReport(
  participants: ImportedParticipant[],
  options?: { singleStudentName?: string }
): Promise<void> {
  if (!participants.length) return;
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // fallback fonts work cleanly
    }
  }

  const entries: AnalyzedEntry[] = participants.map((p) => ({
    participant: p,
    analysis: analyzeStudent(p),
  }));

  const title =
    entries.length === 1
      ? `Отчёт: ${entries[0].participant.profile.nickname}`
      : `Отчёт группы (${entries.length} уч.)`;

  const composer = new PdfComposer(title);

  if (entries.length > 1) {
    drawGroupSummaryPages(composer, entries);
    entries.forEach((entry, idx) => {
      drawStudentDetailPages(composer, entry, idx + 1, true);
    });
  } else {
    drawStudentDetailPages(composer, entries[0], 1, false);
  }

  const dateSlug = new Date().toISOString().slice(0, 10);
  const safeName = options?.singleStudentName
    ? options.singleStudentName.replace(/[^a-zA-Zа-яА-Я0-9_-]/g, '_')
    : '';
  const filename =
    entries.length === 1 && safeName
      ? `report-${safeName}-${dateSlug}.pdf`
      : `new-year-catcher-group-report-${dateSlug}.pdf`;

  composer.finalizeAndSave(filename);
}
