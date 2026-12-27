import JSZip from 'jszip';
import {
  APP_VERSION,
  AssetRecord,
  AssetSlotTemplate,
  AttemptRecord,
  ImportedParticipant,
  ImportReportItem,
  LearningEvent,
  MentorNote,
  Profile,
  ProgressRecord,
  ProjectRecord,
  SCHEMA_VERSION,
  SessionRecord,
} from '../types';
import { normalizeImageToTargetSize } from './imageNormalizeService';
import { analyzeStudent } from './knowledgeAnalyzer';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function dataUrlOrPathToBase64(url: string): Promise<{ ext: string; base64: string; mime: string } | null> {
  try {
    if (url.startsWith('data:')) {
      const [meta, b64] = url.split(',');
      const mime = meta.match(/data:([^;]+)/)?.[1] || 'image/png';
      const ext = mime.includes('jpeg') ? 'jpg' : mime.includes('webp') ? 'webp' : 'png';
      return { ext, base64: b64, mime };
    }
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    const mime = blob.type || 'image/jpeg';
    const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
    const buf = await blob.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
    return { ext, base64: btoa(binary), mime };
  } catch {
    return null;
  }
}

function buildPlayableHtml(
  projectTitle: string,
  creatorName: string,
  assetDataUrls: Record<string, string>,
  mainCode: string,
  hasBonus: boolean,
  hasHazard: boolean
): string {
  const safeAssetsJson = JSON.stringify(assetDataUrls);
  const safeCode = mainCode.replace(/<\/script>/gi, '<\\/script>');
  const safeTitle = projectTitle.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeCreator = creatorName.replace(/</g, '&lt;').replace(/>/g, '&gt;');

  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0; min-height: 100vh; display: flex; flex-direction: column;
      align-items: center; justify-content: center; gap: 14px;
      background: #F4F8FB; color: #26313B; font-family: system-ui, -apple-system, sans-serif;
      padding: 20px;
    }
    h1 { margin: 0; font-size: 26px; }
    .meta { color: #566875; font-size: 14px; }
    canvas {
      max-width: 100%; height: auto; border-radius: 18px;
      border: 1px solid #D5E0E8; background: #fff;
      box-shadow: 0 12px 30px rgba(38, 49, 59, 0.08);
    }
    .bar { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; justify-content: center; }
    button {
      background: #04898E; color: #fff; border: 0; border-radius: 12px;
      padding: 10px 20px; font-size: 15px; font-weight: 600; cursor: pointer;
    }
    button:hover { background: #03767A; }
    button.ghost { background: #E5EDF2; color: #26313B; }
    button.ghost:hover { background: #D7E3EB; }
    .note { max-width: 680px; text-align: center; font-size: 13px; color: #657783; line-height: 1.5; }
  </style>
</head>
<body>
  <h1>${safeTitle}</h1>
  <div class="meta">Создатель: ${safeCreator} · Управление: стрелки ← и → (или A / D) · Жизни уходят только от льдины</div>
  <canvas id="game" width="700" height="520"></canvas>
  <div class="bar">
    <button id="restart">Играть ещё раз</button>
    <button id="muteBtn" class="ghost" type="button">Звук: вкл</button>
    <button id="leftBtn" class="ghost" type="button">← Влево</button>
    <button id="rightBtn" class="ghost" type="button">Вправо →</button>
  </div>
  <div class="note">
    Автономная HTML-версия работает без интернета и повторяет все правила урока (опасная льдина, жизни только от удара, комбо, ускорение, всплывающие +1/+3/−1 и звук). Исходный Python-код сохранён внутри файла и в папке code/main.py архива.
  </div>
  <script type="text/plain" id="python-source">${safeCode}</script>
  <script>
    const ASSETS = ${safeAssetsJson};
    const HAS_BONUS = ${hasBonus ? 'true' : 'false'};
    const HAS_HAZARD = ${hasHazard ? 'true' : 'false'};
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');
    const W = 700, H = 520;
    const keys = new Set();
    let soundOn = true;
    let audioCtx = null;
    function tone(type, f1, f2, delay, dur, gainPeak) {
      if (!soundOn) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const t = audioCtx.currentTime + delay;
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(f1, t);
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(gainPeak, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(g); g.connect(audioCtx.destination);
        osc.start(t); osc.stop(t + dur + 0.02);
      } catch (e) {}
    }
    function playSound(k) {
      if (k === 'catch') { tone('sine', 660, 880, 0, 0.11, 0.09); tone('triangle', 990, 1175, 0.05, 0.12, 0.06); }
      else if (k === 'bonus') { tone('triangle', 587, 587, 0, 0.1, 0.08); tone('triangle', 784, 784, 0.06, 0.12, 0.08); tone('sine', 1046, 1318, 0.12, 0.2, 0.1); }
      else if (k === 'hit') { tone('sawtooth', 195, 78, 0, 0.18, 0.09); tone('sine', 130, 62, 0.02, 0.2, 0.1); }
      else if (k === 'end') { tone('triangle', 523, 494, 0, 0.16, 0.08); tone('triangle', 392, 349, 0.15, 0.2, 0.08); }
    }
    window.addEventListener('keydown', e => { keys.add(e.key.toLowerCase()); });
    window.addEventListener('keyup', e => { keys.delete(e.key.toLowerCase()); });
    const leftBtn = document.getElementById('leftBtn');
    const rightBtn = document.getElementById('rightBtn');
    const muteBtn = document.getElementById('muteBtn');
    muteBtn.addEventListener('click', () => {
      soundOn = !soundOn;
      muteBtn.textContent = soundOn ? 'Звук: вкл' : 'Звук: выкл';
    });
    leftBtn.addEventListener('pointerdown', () => keys.add('arrowleft'));
    leftBtn.addEventListener('pointerup', () => keys.delete('arrowleft'));
    leftBtn.addEventListener('pointerleave', () => keys.delete('arrowleft'));
    rightBtn.addEventListener('pointerdown', () => keys.add('arrowright'));
    rightBtn.addEventListener('pointerup', () => keys.delete('arrowright'));
    rightBtn.addEventListener('pointerleave', () => keys.delete('arrowright'));

    const imgs = {};
    for (const [k, src] of Object.entries(ASSETS)) {
      const im = new Image();
      im.src = src;
      imgs[k] = im;
    }

    let player, gifts, bonus, hazard, score, lives, combo, maxCombo, ended, lastTime, invuln, shake, flash, labels;
    function reset() {
      player = { x: 305, y: 410, w: 86, h: 96 };
      gifts = [{ x: 140, y: -40, w: 54, h: 54 }, { x: 460, y: -220, w: 54, h: 54 }];
      bonus = HAS_BONUS ? { x: 300, y: -380, w: 50, h: 50 } : null;
      hazard = HAS_HAZARD ? { x: 220, y: -260, w: 50, h: 50 } : null;
      score = 0; lives = 3; combo = 0; maxCombo = 0; ended = false;
      invuln = 0; shake = 0; flash = 0; labels = [];
      lastTime = performance.now();
    }
    function overlaps(a, b) {
      return a.x + 8 < b.x + b.w - 8 && a.x + a.w - 8 > b.x + 8 && a.y + 8 < b.y + b.h - 8 && a.y + a.h - 8 > b.y + 8;
    }
    function popup(text, x, y, color) {
      labels.push({ text, x, y, color, life: 0.85, max: 0.85 });
    }
    function drawContain(im, x, y, w, h, fallbackColor) {
      if (im && im.complete && im.naturalWidth > 0) {
        const s = Math.min(w / im.naturalWidth, h / im.naturalHeight);
        const dw = im.naturalWidth * s, dh = im.naturalHeight * s;
        ctx.drawImage(im, x + (w - dw)/2, y + (h - dh)/2, dw, dh);
      } else {
        ctx.fillStyle = fallbackColor;
        ctx.fillRect(x, y, w, h);
      }
    }
    function tick(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (!ended) {
        if (invuln > 0) invuln = Math.max(0, invuln - dt);
        if (shake > 0) shake = Math.max(0, shake - dt);
        if (flash > 0) flash = Math.max(0, flash - dt);
        if (keys.has('arrowleft') || keys.has('a')) player.x -= 320 * dt;
        if (keys.has('arrowright') || keys.has('d')) player.x += 320 * dt;
        player.x = Math.max(0, Math.min(W - player.w, player.x));
        const spd = Math.min(340, 195 + score * 4);
        for (const g of gifts) {
          g.y += spd * dt;
          if (overlaps(player, g)) {
            combo += 1; if (combo > maxCombo) maxCombo = combo;
            score += 1;
            popup(combo >= 3 ? '+1 ×' + combo : '+1', g.x + 27, g.y, '#03767A');
            playSound('catch');
            g.y = -40; g.x = 20 + Math.random() * (W - 80);
          }
          if (g.y > H) { combo = 0; g.y = -40; g.x = 20 + Math.random() * (W - 80); }
        }
        if (bonus) {
          bonus.y += (spd + 35) * dt;
          if (overlaps(player, bonus)) {
            combo += 1; if (combo > maxCombo) maxCombo = combo;
            score += 3;
            popup('+3', bonus.x + 25, bonus.y, '#C79600');
            playSound('bonus');
            bonus.y = -340; bonus.x = 20 + Math.random() * (W - 80);
          }
          if (bonus.y > H) { bonus.y = -340; bonus.x = 20 + Math.random() * (W - 80); }
        }
        if (hazard) {
          hazard.y += (spd + 15) * dt;
          if (overlaps(player, hazard) && invuln <= 0) {
            lives -= 1; combo = 0; invuln = 0.85; shake = 0.24; flash = 0.22;
            popup('−1 жизнь', hazard.x + 25, hazard.y, '#D94848');
            playSound('hit');
            hazard.y = -240; hazard.x = 20 + Math.random() * (W - 80);
          }
          if (hazard.y > H) { hazard.y = -200; hazard.x = 20 + Math.random() * (W - 80); }
        }
        if (lives <= 0) { ended = true; playSound('end'); }
      }
      for (let i = labels.length - 1; i >= 0; i--) {
        labels[i].life -= dt; labels[i].y -= 44 * dt;
        if (labels[i].life <= 0) labels.splice(i, 1);
      }
      ctx.save();
      if (shake > 0) ctx.translate((Math.random()-0.5)*12*(shake/0.24), (Math.random()-0.5)*12*(shake/0.24));
      ctx.clearRect(0, 0, W, H);
      if (imgs.background && imgs.background.complete && imgs.background.naturalWidth > 0) {
        ctx.drawImage(imgs.background, 0, 0, W, H);
      } else {
        ctx.fillStyle = '#E5EDF2'; ctx.fillRect(0, 0, W, H);
      }
      if (invuln > 0 && Math.floor(invuln * 14) % 2 === 0) ctx.globalAlpha = 0.45;
      drawContain(imgs.player, player.x, player.y, player.w, player.h, '#06B8BE');
      ctx.globalAlpha = 1;
      for (const g of gifts) drawContain(imgs.gift, g.x, g.y, g.w, g.h, '#06B8BE');
      if (bonus) drawContain(imgs.bonus, bonus.x, bonus.y, bonus.w, bonus.h, '#F4C914');
      if (hazard) drawContain(imgs.hazard, hazard.x, hazard.y, hazard.w, hazard.h, '#E66C6C');
      for (const l of labels) {
        ctx.globalAlpha = Math.max(0, Math.min(1, l.life / l.max * 1.4));
        ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.strokeText(l.text, l.x, l.y);
        ctx.fillStyle = l.color; ctx.fillText(l.text, l.x, l.y);
        ctx.textAlign = 'left';
      }
      ctx.globalAlpha = 1;
      if (flash > 0) { ctx.fillStyle = 'rgba(230,108,108,' + (flash/0.22*0.22) + ')'; ctx.fillRect(0,0,W,H); }
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fillRect(14, 14, combo >= 2 ? 200 : 140, 42); ctx.fillRect(W-134, 14, 120, 42);
      ctx.fillStyle = '#26313B'; ctx.font = 'bold 18px sans-serif';
      ctx.fillText('Очки: ' + score + (combo >= 2 ? ' ×' + combo : ''), 26, 41);
      ctx.fillText('Жизни: ' + lives, W-122, 41);
      if (ended) {
        ctx.fillStyle = 'rgba(38,49,59,0.58)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff'; ctx.fillRect(W/2-180, H/2-82, 360, 164);
        ctx.fillStyle = '#26313B'; ctx.textAlign = 'center'; ctx.font = 'bold 26px sans-serif';
        ctx.fillText('Игра окончена!', W/2, H/2 - 26);
        ctx.font = '18px sans-serif'; ctx.fillText('Твой счёт: ' + score, W/2, H/2 + 12);
        if (maxCombo >= 2) { ctx.fillStyle = '#9E7B00'; ctx.font = 'bold 15px sans-serif'; ctx.fillText('Лучшая серия: ×' + maxCombo, W/2, H/2 + 42); }
        ctx.textAlign = 'left';
      }
      requestAnimationFrame(tick);
    }
    document.getElementById('restart').addEventListener('click', reset);
    reset();
    requestAnimationFrame(tick);
  </script>
</body>
</html>`;
}

export async function exportStandaloneHtml(
  profile: Profile,
  project: ProjectRecord,
  assets: AssetRecord[]
) {
  const assetDataUrls: Record<string, string> = {};
  for (const a of assets) {
    const converted = await dataUrlOrPathToBase64(a.dataUrl);
    if (converted) {
      assetDataUrls[a.slotId] = `data:${converted.mime};base64,${converted.base64}`;
    }
  }
  const hasBonus = project.mainCode.includes('"bonus"');
  const hasHazard = project.mainCode.includes('"hazard"');
  const html = buildPlayableHtml(
    project.settings.gameTitle || project.title,
    profile.nickname,
    assetDataUrls,
    project.mainCode,
    hasBonus,
    hasHazard
  );
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const slug = profile.nickname.replace(/[^a-zA-Zа-яА-Я0-9_-]/g, '_') || 'game';
  triggerDownload(blob, `new-year-catcher-${slug}.html`);
}

export async function exportProjectZip(
  profile: Profile,
  project: ProjectRecord,
  assets: AssetRecord[]
) {
  const zip = new JSZip();
  zip.file(
    'project.json',
    JSON.stringify(
      {
        schemaVersion: SCHEMA_VERSION,
        appVersion: APP_VERSION,
        title: project.title,
        creator: profile.nickname,
        participantId: profile.id,
        settings: project.settings,
        updatedAt: project.updatedAt,
      },
      null,
      2
    )
  );
  zip.file('code/main.py', project.mainCode);

  const assetDataUrls: Record<string, string> = {};
  for (const a of assets) {
    const converted = await dataUrlOrPathToBase64(a.dataUrl);
    if (converted) {
      zip.file(`assets/${a.slotId}.${converted.ext}`, converted.base64, { base64: true });
      assetDataUrls[a.slotId] = `data:${converted.mime};base64,${converted.base64}`;
    }
  }

  const hasBonus = project.mainCode.includes('"bonus"');
  const hasHazard = project.mainCode.includes('"hazard"');
  zip.file(
    'game/index.html',
    buildPlayableHtml(
      project.settings.gameTitle || project.title,
      profile.nickname,
      assetDataUrls,
      project.mainCode,
      hasBonus,
      hasHazard
    )
  );
  zip.file(
    'game/README.txt',
    `NEW YEAR CATCHER — Экспортированный проект\n\nСоздатель: ${profile.nickname}\n\nКак запустить:\n1. Распакуй архив.\n2. Открой game/index.html в современном браузере.\n3. Исходный Python-код находится в code/main.py, а все картинки — в папке assets/.\n`
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(blob, 'new-year-catcher-project.zip');
}

export async function exportSingleAssetPng(
  asset: AssetRecord | undefined,
  template: AssetSlotTemplate
) {
  const sourceUrl = asset?.dataUrl || template.defaultImage;
  const normalized = await normalizeImageToTargetSize(
    sourceUrl,
    template.targetWidth,
    template.targetHeight,
    template.fitMode,
    asset?.scale ?? 1,
    asset?.offsetY ?? 0
  );
  const resp = await fetch(normalized.dataUrl);
  const blob = await resp.blob();
  const filename = `${template.slotId}-${template.targetWidth}x${template.targetHeight}.png`;
  triggerDownload(blob, filename);
}

export async function exportAssetsZip(assets: AssetRecord[]) {
  const zip = new JSZip();
  for (const a of assets) {
    const converted = await dataUrlOrPathToBase64(a.dataUrl);
    if (converted) {
      zip.file(`${a.slotId}.${converted.ext}`, converted.base64, { base64: true });
    }
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(blob, 'new-year-catcher-assets.zip');
}

export async function importAssetsZip(
  file: File
): Promise<{ slotId: AssetRecord['slotId']; fileName: string; dataUrl: string }[]> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const validSlots: AssetRecord['slotId'][] = [
    'background',
    'player',
    'gift',
    'hazard',
    'bonus',
    'ui_badge',
  ];
  const results: { slotId: AssetRecord['slotId']; fileName: string; dataUrl: string }[] = [];

  for (const entryPath of Object.keys(zip.files)) {
    const entry = zip.files[entryPath];
    if (entry.dir) continue;
    const baseName = entryPath.split('/').pop() || entryPath;
    if (!/\.(png|jpg|jpeg|webp)$/i.test(baseName)) continue;

    const lower = baseName.toLowerCase();
    let matchedSlot = validSlots.find((s) => lower.startsWith(s));
    if (!matchedSlot) {
      if (lower.includes('bg') || lower.includes('фон') || lower.includes('back')) matchedSlot = 'background';
      else if (lower.includes('hero') || lower.includes('герой') || lower.includes('перс')) matchedSlot = 'player';
      else if (lower.includes('подар')) matchedSlot = 'gift';
      else if (lower.includes('льдин') || lower.includes('опас') || lower.includes('icicle')) matchedSlot = 'hazard';
      else if (lower.includes('бонус')) matchedSlot = 'bonus';
      else if (lower.includes('знач') || lower.includes('logo') || lower.includes('badge')) matchedSlot = 'ui_badge';
    }
    if (!matchedSlot) continue;

    const ext = lower.endsWith('.jpg') || lower.endsWith('.jpeg')
      ? 'image/jpeg'
      : lower.endsWith('.webp')
      ? 'image/webp'
      : 'image/png';
    const b64 = await entry.async('base64');
    results.push({
      slotId: matchedSlot,
      fileName: baseName,
      dataUrl: `data:${ext};base64,${b64}`,
    });
  }

  return results;
}

export async function exportParticipantZip(data: {
  profile: Profile;
  session: SessionRecord;
  progress: ProgressRecord;
  project: ProjectRecord;
  attempts: AttemptRecord[];
  events: LearningEvent[];
  assets: AssetRecord[];
  mentorNotes: MentorNote[];
}) {
  const zip = new JSZip();
  zip.file(
    'manifest.json',
    JSON.stringify(
      {
        schemaVersion: SCHEMA_VERSION,
        appVersion: APP_VERSION,
        participantId: data.profile.id,
        sessionId: data.session.id,
        exportedAt: new Date().toISOString(),
        type: 'participant-export',
      },
      null,
      2
    )
  );
  zip.file('profile.json', JSON.stringify(data.profile, null, 2));
  zip.file('session.json', JSON.stringify(data.session, null, 2));
  zip.file('progress.json', JSON.stringify(data.progress, null, 2));
  zip.file('attempts.json', JSON.stringify(data.attempts, null, 2));
  zip.file('events.json', JSON.stringify(data.events, null, 2));
  zip.file('mentor-notes.json', JSON.stringify(data.mentorNotes, null, 2));
  zip.file('project/project.json', JSON.stringify(data.project, null, 2));
  zip.file('project/main.py', data.project.mainCode);

  for (const a of data.assets) {
    if (!a.isCustom) continue;
    const converted = await dataUrlOrPathToBase64(a.dataUrl);
    if (converted) {
      zip.file(`project/assets/${a.slotId}.${converted.ext}`, converted.base64, { base64: true });
    }
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const slug = data.profile.nickname.replace(/[^a-zA-Zа-яА-Я0-9_-]/g, '_') || 'participant';
  triggerDownload(blob, `participant-export-${slug}.zip`);
}

export async function importMentorArchives(
  files: FileList | File[],
  existing: ImportedParticipant[]
): Promise<{
  participants: ImportedParticipant[];
  report: ImportReportItem[];
}> {
  const map = new Map<string, ImportedParticipant>();
  for (const p of existing) map.set(p.participantId, p);
  const report: ImportReportItem[] = [];

  for (const file of Array.from(files)) {
    const warnings: string[] = [];
    try {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const readJson = async <T,>(path: string): Promise<T | null> => {
        const f = zip.file(path);
        if (!f) return null;
        return JSON.parse(await f.async('text')) as T;
      };

      const manifest = await readJson<{ schemaVersion?: number; participantId?: string }>('manifest.json');
      const profile = await readJson<Profile>('profile.json');
      if (!profile || !profile.id) {
        report.push({
          fileName: file.name,
          status: 'error',
          message: 'В архиве не найден корректный файл profile.json.',
          warnings,
        });
        continue;
      }

      if (!manifest) warnings.push('Отсутствует manifest.json — использована версия схемы 1.');
      if (manifest?.schemaVersion && manifest.schemaVersion > SCHEMA_VERSION) {
        warnings.push(`Более новая версия схемы (${manifest.schemaVersion}). Некоторые поля могут не отобразиться.`);
      }

      const progress = await readJson<ProgressRecord>('progress.json');
      const session = await readJson<SessionRecord>('session.json');
      const project = await readJson<ProjectRecord>('project/project.json');
      const attempts = (await readJson<AttemptRecord[]>('attempts.json')) ?? [];
      const events = (await readJson<LearningEvent[]>('events.json')) ?? [];
      const mentorNotes = (await readJson<MentorNote[]>('mentor-notes.json')) ?? [];
      const mainPy = await zip.file('project/main.py')?.async('text');

      if (!progress) warnings.push('Файл progress.json отсутствует — создан пустой прогресс.');
      if (!project) warnings.push('Файл project/project.json отсутствует — использован базовый шаблон.');

      // Extract custom assets
      const assets: AssetRecord[] = [];
      for (const path of Object.keys(zip.files)) {
        if (path.startsWith('project/assets/') && !zip.files[path].dir) {
          const fname = path.split('/').pop() || 'asset.png';
          const slotId = fname.split('.')[0] as AssetRecord['slotId'];
          const ext = fname.split('.').pop()?.toLowerCase() || 'png';
          const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : 'image/png';
          const b64 = await zip.files[path].async('base64');
          assets.push({
            id: `${profile.id}_${slotId}`,
            participantId: profile.id,
            slotId,
            name: slotId,
            fileName: fname,
            mimeType: mime,
            dataUrl: `data:${mime};base64,${b64}`,
            isCustom: true,
            sizeBytes: Math.round((b64.length * 3) / 4),
            width: 0,
            height: 0,
            scale: 1,
            offsetY: 0,
            status: 'in_use',
            warnings: [],
            updatedAt: new Date().toISOString(),
          });
        }
      }

      const record: ImportedParticipant = {
        participantId: profile.id,
        sourceFileName: file.name,
        importedAt: new Date().toISOString(),
        schemaVersion: manifest?.schemaVersion ?? 1,
        warnings,
        profile,
        session: session ?? {
          id: 'unknown',
          participantId: profile.id,
          groupCode: profile.participantCode || 'WINTER-LAB',
          startedAt: profile.createdAt,
          lastActiveAt: profile.updatedAt,
          activeSeconds: 0,
          paused: false,
        },
        progress: progress ?? {
          participantId: profile.id,
          completedStages: [],
          completedTasks: [],
          diagnosticAnswers: {},
          diagnosticCompleted: false,
          reviewCompleted: false,
          assemblyChecksPassed: [],
          projectCompleted: false,
          snowflakes: 0,
          currentStageId: 'stage-diagnostic',
          currentTaskId: 'task-1',
          updatedAt: profile.updatedAt,
        },
        project: project ?? {
          id: 'imported',
          participantId: profile.id,
          title: `Проект ${profile.nickname}`,
          settings: {
            gameTitle: `New Year Catcher: ${profile.nickname}`,
            playerSpeed: 290,
            giftSpeed: 205,
            initialLives: 3,
            soundEnabled: false,
            accentColor: '#06B8BE',
            showGridHint: false,
          },
          taskCode: {},
          mainCode: mainPy || '',
          updatedAt: profile.updatedAt,
          schemaVersion: SCHEMA_VERSION,
        },
        attempts,
        events,
        assets,
        mentorNotes,
      };

      const prev = map.get(profile.id);
      if (prev) {
        if (prev.progress.updatedAt === record.progress.updatedAt) {
          report.push({
            fileName: file.name,
            status: 'duplicate',
            participantId: profile.id,
            nickname: profile.nickname,
            message: 'Найден дубликат того же снимка данных — пропущен.',
            warnings,
          });
        } else {
          map.set(profile.id, record);
          report.push({
            fileName: file.name,
            status: 'updated',
            participantId: profile.id,
            nickname: profile.nickname,
            message: 'Данные участника обновлены более свежей версией.',
            warnings,
          });
        }
      } else {
        map.set(profile.id, record);
        report.push({
          fileName: file.name,
          status: warnings.length > 0 ? 'partial' : 'imported',
          participantId: profile.id,
          nickname: profile.nickname,
          message: warnings.length > 0 ? 'Архив импортирован частично.' : 'Успешно импортировано.',
          warnings,
        });
      }
    } catch {
      report.push({
        fileName: file.name,
        status: 'error',
        message: 'Не удалось открыть файл как ZIP-архив. Проверь, что файл не повреждён.',
        warnings,
      });
    }
  }

  return { participants: Array.from(map.values()), report };
}

export async function restoreParticipantFromZip(file: File): Promise<{
  ok: boolean;
  participant?: ImportedParticipant;
  message: string;
}> {
  const res = await importMentorArchives([file], []);
  const item = res.report[0];
  if (!item || item.status === 'error' || res.participants.length === 0) {
    return {
      ok: false,
      message: item?.message || 'Не удалось прочитать архив. Выбери файл participant-export-*.zip.',
    };
  }
  return {
    ok: true,
    participant: res.participants[0],
    message: `Добро пожаловать обратно, ${res.participants[0].profile.nickname}!`,
  };
}

export function exportMentorReport(participants: ImportedParticipant[], format: 'json' | 'csv' | 'html') {
  const analyzed = participants.map((p) => ({ participant: p, analysis: analyzeStudent(p) }));

  if (format === 'json') {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            participants: analyzed.map(({ participant, analysis }) => ({
              ...participant,
              analysis,
            })),
          },
          null,
          2
        ),
      ],
      {
        type: 'application/json;charset=utf-8',
      }
    );
    triggerDownload(blob, 'mentor-report.json');
    return;
  }

  if (format === 'csv') {
    const headers = [
      'ID',
      'Никнейм',
      'Трек',
      'Общий статус',
      'Разминка (с 1-й попытки)',
      'Ошибок в разминке',
      'Точность разминки (%)',
      'Навыки Python (%)',
      'Навыки дизайна (%)',
      'Заданий выполнено',
      'Завершил проект',
      'Активных минут',
      'Запусков кода',
      'Ошибок в коде',
      'Своих изображений',
      'Больше всего ошибок',
      'Точки внимания',
    ];
    const rows = analyzed.map(({ participant: p, analysis }) => {
      const errors = p.attempts.filter((a) => !a.success).length;
      const diffText = analysis.difficulties.map((d) => d.title).join('; ');
      return [
        p.participantId,
        `"${p.profile.nickname.replace(/"/g, '""')}"`,
        `"${analysis.trackLabel}"`,
        `"${analysis.overallLabel}"`,
        `${analysis.warmupStats.firstTryCount}/${analysis.warmupStats.totalAvailable}`,
        analysis.warmupStats.totalMistakes,
        analysis.warmupStats.accuracyPct ?? '',
        analysis.codingScorePct ?? '',
        analysis.designScorePct ?? '',
        p.progress.completedTasks.length,
        p.progress.projectCompleted ? 'Да' : 'Нет',
        Math.round(p.session.activeSeconds / 60),
        p.attempts.length,
        errors,
        p.assets.filter((a) => a.isCustom && a.origin !== 'library').length,
        `"${(analysis.overallStats.mostProblematicArea || '').replace(/"/g, '""')}"`,
        `"${diffText.replace(/"/g, '""')}"`,
      ].join(',');
    });
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    triggerDownload(blob, 'mentor-report.csv');
    return;
  }

  const esc = (str: string) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const total = participants.length;
  const done = participants.filter((p) => p.progress.projectCompleted).length;
  const html = `<!doctype html>
<html lang="ru">
<head><meta charset="utf-8"><title>Отчёт наставника — NEW YEAR CATCHER</title>
<style>
  body { font-family: system-ui, sans-serif; background: #F4F8FB; color: #26313B; padding: 32px; max-width: 1120px; margin: 0 auto; }
  h1, h2 { color: #26313B; }
  .card { background: #fff; border: 1px solid #D5E0E8; border-radius: 16px; padding: 20px; margin-bottom: 18px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 10px; border-bottom: 1px solid #E5EDF2; font-size: 13.5px; vertical-align: top; }
</style></head>
<body>
  <h1>Отчёт по занятию NEW YEAR CATCHER</h1>
  <div class="card">
    <h2>1. Общая картина</h2>
    <p>Всего участников: <b>${total}</b> · Завершили проект: <b>${done}</b></p>
  </div>
  <div class="card">
    <h2>2. Статистика учеников</h2>
    <table>
      <thead><tr><th>Никнейм</th><th>Трек</th><th>Статус</th><th>Разминка</th><th>Ошибок в разминке</th><th>Код</th><th>Дизайн</th><th>Где больше всего ошибок</th></tr></thead>
      <tbody>
        ${analyzed
          .map(
            ({ participant: p, analysis }) =>
              `<tr><td><b>${esc(p.profile.nickname)}</b></td><td>${esc(analysis.trackLabel)}</td><td>${esc(analysis.overallLabel)}</td><td>${analysis.warmupStats.firstTryCount}/${analysis.warmupStats.totalAvailable} (${analysis.warmupStats.accuracyPct !== null ? analysis.warmupStats.accuracyPct + '%' : '—'})</td><td>${analysis.warmupStats.totalMistakes}</td><td>${analysis.codingScorePct !== null ? analysis.codingScorePct + '%' : '—'}</td><td>${analysis.designScorePct !== null ? analysis.designScorePct + '%' : '—'}</td><td>${esc(analysis.overallStats.mostProblematicArea || 'Без ошибок')}</td></tr>`
          )
          .join('')}
      </tbody>
    </table>
  </div>
</body></html>`;
  triggerDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), 'mentor-report.html');
}
