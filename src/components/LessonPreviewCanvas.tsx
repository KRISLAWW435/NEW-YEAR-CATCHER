import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { DEFAULT_IMAGES } from '../types';
import { soundEffects } from '../services/soundEffects';

interface FallingItem {
  x: number;
  y: number;
  speedBonus: number;
  role: 'gift' | 'bonus' | 'hazard';
  size: number;
}

interface Burst {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

interface FloatingLabel {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

function keyOutWhite(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const maxDim = 200;
  const s = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 100) * s));
  const h = Math.max(1, Math.round((img.naturalHeight || 100) * s));
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.drawImage(img, 0, 0, w, h);
  try {
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;
    const vis = new Uint8Array(w * h);
    const q: number[] = [];
    const nearW = (i: number) => d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235;
    const push = (x: number, y: number) => {
      const p = y * w + x;
      if (!vis[p] && nearW(p * 4)) {
        vis[p] = 1;
        q.push(p);
      }
    };
    for (let x = 0; x < w; x++) {
      push(x, 0);
      push(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      push(0, y);
      push(w - 1, y);
    }
    let head = 0;
    while (head < q.length) {
      const p = q[head++];
      const x = p % w;
      const y = (p - x) / w;
      d[p * 4 + 3] = 0;
      if (x > 0) push(x - 1, y);
      if (x < w - 1) push(x + 1, y);
      if (y > 0) push(x, y - 1);
      if (y < h - 1) push(x, y + 1);
    }
    ctx.putImageData(id, 0, 0);
  } catch {
    // ignore
  }
  return c;
}

function drawHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.9);
  ctx.bezierCurveTo(cx - r * 1.4, cy + r * 0.1, cx - r * 1.4, cy - r * 1.1, cx, cy - r * 0.3);
  ctx.bezierCurveTo(cx + r * 1.4, cy - r * 1.1, cx + r * 1.4, cy + r * 0.1, cx, cy + r * 0.9);
  ctx.fill();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export const LessonPreviewCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetXRef = useRef<number | null>(null);
  const resetFnRef = useRef<(() => void) | null>(null);
  const [soundOn, setSoundOn] = useState<boolean>(() => soundEffects.isEnabled());
  const [gameOverState, setGameOverState] = useState<{ score: number; maxCombo: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 560;
    const H = 350;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const imgs: {
      bg?: HTMLImageElement;
      player?: HTMLCanvasElement;
      gift?: HTMLCanvasElement;
      bonus?: HTMLCanvasElement;
      hazard?: HTMLCanvasElement;
    } = {};

    const bg = new Image();
    bg.onload = () => { imgs.bg = bg; };
    bg.src = DEFAULT_IMAGES.background;

    const pl = new Image();
    pl.onload = () => { imgs.player = keyOutWhite(pl); };
    pl.src = DEFAULT_IMAGES.player;

    const gf = new Image();
    gf.onload = () => { imgs.gift = keyOutWhite(gf); };
    gf.src = DEFAULT_IMAGES.gift;

    const bn = new Image();
    bn.onload = () => { imgs.bonus = keyOutWhite(bn); };
    bn.src = DEFAULT_IMAGES.bonus;

    const hz = new Image();
    hz.onload = () => { imgs.hazard = keyOutWhite(hz); };
    hz.src = DEFAULT_IMAGES.hazard;

    const playerW = 72;
    const playerH = 80;
    const playerY = H - playerH - 10;

    let playerX = W / 2 - playerW / 2;
    let score = 0;
    let lives = 3;
    let combo = 0;
    let maxCombo = 0;
    let ended = false;
    let invuln = 0;
    let shakeTimer = 0;
    let flashTimer = 0;
    let items: FallingItem[] = [];
    const bursts: Burst[] = [];
    const labels: FloatingLabel[] = [];

    const createItems = (): FallingItem[] => [
      { x: 90, y: -30, speedBonus: 0, role: 'gift', size: 40 },
      { x: 260, y: -150, speedBonus: 18, role: 'bonus', size: 36 },
      { x: 400, y: -230, speedBonus: 8, role: 'hazard', size: 38 },
      { x: 180, y: -320, speedBonus: -4, role: 'gift', size: 40 },
    ];

    items = createItems();

    const resetPreview = () => {
      score = 0;
      lives = 3;
      combo = 0;
      maxCombo = 0;
      ended = false;
      invuln = 0;
      shakeTimer = 0;
      flashTimer = 0;
      bursts.length = 0;
      labels.length = 0;
      items = createItems();
      setGameOverState(null);
    };
    resetFnRef.current = resetPreview;

    const snow = Array.from({ length: 22 }, (_, i) => ({
      x: (i * 83) % W,
      y: (i * 57) % H,
      r: 1.5 + (i % 3) * 0.9,
      spd: 20 + (i % 4) * 9,
      drift: (i % 2 === 0 ? 1 : -1) * 10,
    }));

    const spawnBurst = (cx: number, cy: number, color: string) => {
      for (let k = 0; k < 10; k++) {
        const a = (Math.PI * 2 * k) / 10;
        bursts.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * (48 + Math.random() * 58),
          vy: Math.sin(a) * (48 + Math.random() * 58) - 18,
          life: 0.45,
          color: k % 2 === 0 ? color : '#FFFFFF',
        });
      }
    };

    const spawnLabel = (text: string, x: number, y: number, color: string) => {
      labels.push({
        x: Math.max(46, Math.min(W - 46, x)),
        y: Math.max(48, Math.min(H - 28, y)),
        text,
        color,
        life: 0.8,
        maxLife: 0.8,
      });
    };

    let rafId = 0;
    let last = performance.now();

    const drawContain = (el: HTMLCanvasElement, x: number, y: number, w: number, h: number) => {
      const sc = Math.min(w / el.width, h / el.height);
      const dw = el.width * sc;
      const dh = el.height * sc;
      ctx.drawImage(el, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    };

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      const userPlaying = targetXRef.current !== null;
      const baseSpeed = Math.min(180, 92 + score * 3.5);

      if (!ended) {
        if (invuln > 0) invuln = Math.max(0, invuln - dt);
        if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
        if (flashTimer > 0) flashTimer = Math.max(0, flashTimer - dt);

        // Autopilot dodges nearby hazards and chases lowest gift/bonus when cursor is away
        let desiredX = targetXRef.current;
        if (desiredX === null) {
          const goodItems = items.filter((i) => i.role !== 'hazard');
          const target = goodItems.reduce((a, b) => (a.y > b.y ? a : b));
          desiredX = target.x + target.size / 2 - playerW / 2;

          // Sidestep close falling hazard
          const danger = items.find((i) => i.role === 'hazard' && i.y > playerY - 120 && i.y < playerY + playerH);
          if (danger) {
            const dangerCenter = danger.x + danger.size / 2;
            const myCenter = desiredX + playerW / 2;
            if (Math.abs(dangerCenter - myCenter) < 62) {
              desiredX = dangerCenter < W / 2 ? dangerCenter + 66 : dangerCenter - 66 - playerW;
            }
          }
        }
        desiredX = Math.max(6, Math.min(W - playerW - 6, desiredX));
        playerX += (desiredX - playerX) * Math.min(1, dt * (userPlaying ? 10 : 6.2));

        for (const it of items) {
          it.y += (baseSpeed + it.speedBonus) * dt;
          const hit =
            playerX + 10 < it.x + it.size - 6 &&
            playerX + playerW - 10 > it.x + 6 &&
            playerY + 14 < it.y + it.size - 6 &&
            playerY + playerH > it.y + 8;

          if (hit) {
            const cx = it.x + it.size / 2;
            const cy = it.y + it.size / 2;
            if (it.role === 'hazard') {
              // Lives lost ONLY on hazard hit
              if (userPlaying && invuln <= 0) {
                lives -= 1;
                combo = 0;
                invuln = 0.85;
                flashTimer = 0.22;
                if (!reducedMotion) shakeTimer = 0.22;
                spawnBurst(cx, cy, '#E66C6C');
                spawnLabel('−1 жизнь', cx, cy - 8, '#D94848');
                soundEffects.play('hit');
                if (lives <= 0) {
                  ended = true;
                  soundEffects.play('end');
                  setGameOverState({ score, maxCombo });
                }
              } else if (!userPlaying) {
                spawnBurst(cx, cy, '#E66C6C');
              }
              it.y = -110 - Math.random() * 110;
              it.x = 24 + Math.random() * (W - 78);
            } else {
              const pts = it.role === 'bonus' ? 3 : 1;
              spawnBurst(cx, cy, it.role === 'bonus' ? '#F4C914' : '#06B8BE');
              if (userPlaying) {
                combo += 1;
                if (combo > maxCombo) maxCombo = combo;
                score += pts;
                spawnLabel(
                  combo >= 3 ? `+${pts} ×${combo}` : `+${pts}`,
                  cx,
                  cy - 8,
                  it.role === 'bonus' ? '#C79600' : '#03767A'
                );
                soundEffects.play(it.role === 'bonus' ? 'bonus' : 'catch');
              }
              it.y = -45 - Math.random() * 100;
              it.x = 24 + Math.random() * (W - 78);
            }
          } else if (it.y > H + 10) {
            // Missing a gift does NOT cost a life — only resets combo
            if (userPlaying && it.role === 'gift') {
              combo = 0;
            }
            it.y = it.role === 'hazard' ? -130 - Math.random() * 90 : -45 - Math.random() * 80;
            it.x = 24 + Math.random() * (W - 78);
          }
        }
      }

      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.life -= dt;
        if (b.life <= 0) { bursts.splice(i, 1); continue; }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }

      for (let i = labels.length - 1; i >= 0; i--) {
        const l = labels[i];
        l.life -= dt;
        if (l.life <= 0) { labels.splice(i, 1); continue; }
        l.y -= 40 * dt;
      }

      for (const s of snow) {
        s.y += s.spd * dt;
        s.x += s.drift * dt;
        if (s.y > H + 4) { s.y = -4; s.x = Math.random() * W; }
      }

      // Render
      ctx.save();
      if (shakeTimer > 0) {
        const mag = 6 * (shakeTimer / 0.22);
        ctx.translate((Math.random() - 0.5) * 2 * mag, (Math.random() - 0.5) * 2 * mag);
      }

      ctx.clearRect(0, 0, W, H);
      if (imgs.bg && imgs.bg.naturalWidth > 0 && imgs.bg.naturalHeight > 0) {
        const bgScale = Math.max(W / imgs.bg.naturalWidth, H / imgs.bg.naturalHeight);
        const bw = imgs.bg.naturalWidth * bgScale;
        const bh = imgs.bg.naturalHeight * bgScale;
        ctx.drawImage(imgs.bg, (W - bw) / 2, (H - bh) / 2, bw, bh);
      } else {
        ctx.fillStyle = '#E5F2F8';
        ctx.fillRect(0, 0, W, H);
      }

      for (const s of snow) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const it of items) {
        const sprite = it.role === 'bonus' ? imgs.bonus : it.role === 'hazard' ? imgs.hazard : imgs.gift;
        if (sprite) drawContain(sprite, it.x, it.y, it.size, it.size);
      }

      if (imgs.player) {
        if (invuln > 0 && Math.floor(invuln * 14) % 2 === 0) ctx.globalAlpha = 0.45;
        drawContain(imgs.player, playerX, playerY, playerW, playerH);
        ctx.globalAlpha = 1;
      }

      for (const b of bursts) {
        ctx.globalAlpha = Math.max(0, b.life / 0.45);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (const l of labels) {
        ctx.globalAlpha = Math.min(1, (l.life / l.maxLife) * 1.4);
        ctx.font = '700 16px Rubik, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(255,255,255,0.94)';
        ctx.strokeText(l.text, l.x, l.y);
        ctx.fillStyle = l.color;
        ctx.fillText(l.text, l.x, l.y);
        ctx.textAlign = 'left';
      }
      ctx.globalAlpha = 1;

      if (flashTimer > 0) {
        ctx.fillStyle = `rgba(230, 108, 108, ${(flashTimer / 0.22) * 0.22})`;
        ctx.fillRect(0, 0, W, H);
      }

      ctx.restore();

      // Always show subtle crisp HUD inside preview with safe inner padding
      ctx.font = '700 14px Rubik, sans-serif';
      const scoreText = `Очки: ${score}`;
      const scoreW = ctx.measureText(scoreText).width;
      const comboText = combo >= 2 ? `×${combo}` : '';
      ctx.font = '700 13px Rubik, sans-serif';
      const comboW = comboText ? ctx.measureText(comboText).width + 10 : 0;
      const hudW = Math.ceil(scoreW + comboW + 24);

      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      roundRect(ctx, 14, 14, hudW, 34, 10);
      ctx.fill();
      ctx.fillStyle = '#26313B';
      ctx.font = '700 14px Rubik, sans-serif';
      ctx.fillText(scoreText, 26, 36);
      if (comboText) {
        ctx.fillStyle = '#9E7B00';
        ctx.font = '700 13px Rubik, sans-serif';
        ctx.fillText(comboText, 26 + scoreW + 10, 36);
      }

      // Hearts (lives lost only from hazard)
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      roundRect(ctx, W - 100, 14, 86, 34, 10);
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < lives ? '#E66C6C' : '#DCE5EC';
        drawHeart(ctx, W - 80 + i * 22, 31, 6.2);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rel = ((e.clientX - rect.left) / rect.width) * 560;
    targetXRef.current = rel - 36;
  };

  const handleToggleSound = () => {
    const next = soundEffects.toggle();
    setSoundOn(next);
  };

  return (
    <div className="flex flex-col justify-center gap-2.5 h-full">
      <div className="relative w-full aspect-[16/10] rounded-2xl overflow-hidden border border-[#D4E6F0] bg-[#E5F2F8] shadow-[0_8px_24px_rgba(38,68,90,0.08)]">
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => {
            targetXRef.current = null;
          }}
          className="w-full h-full block"
          aria-label="Интерактивное превью новогодней игры с подарками, звездой, опасной льдиной и жизнями"
        />

        {/* Sound toggle button inside preview */}
        <button
          type="button"
          onClick={handleToggleSound}
          aria-label={soundOn ? 'Выключить звук превью' : 'Включить звук превью'}
          title={soundOn ? 'Выключить звук' : 'Включить звук'}
          className="absolute bottom-3 right-3 h-9 w-9 rounded-xl bg-white/88 hover:bg-white text-[#26313B] flex items-center justify-center shadow-sm cursor-pointer transition-colors"
        >
          {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} className="text-[#6B7E8C]" />}
        </button>

        {/* Game Over overlay */}
        {gameOverState && (
          <div className="absolute inset-0 bg-[#26313B]/55 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl px-6 py-5 text-center shadow-lg max-w-[280px] w-full">
              <div className="text-[20px] font-bold text-[#26313B] mb-1">Игра окончена!</div>
              <div className="text-[14.5px] text-[#4C5F6E] tabular-nums mb-1">
                Счёт: <strong className="text-[#26313B]">{gameOverState.score}</strong>
              </div>
              {gameOverState.maxCombo >= 2 && (
                <div className="text-[13px] font-semibold text-[#9E7B00] tabular-nums mb-3">
                  Лучшая серия: ×{gameOverState.maxCombo}
                </div>
              )}
              <button
                type="button"
                onClick={() => resetFnRef.current?.()}
                className="frost-btn frost-btn-accent mt-2 h-10 px-5 rounded-xl text-white font-semibold text-[14px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={15} className="relative z-10" />
                <span className="relative z-10">Сыграть ещё раз</span>
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="text-[13px] text-[#566875] text-center">
        Поводи курсором: лови подарки и звёзды, уворачивайся от льдины
      </div>
    </div>
  );
};
