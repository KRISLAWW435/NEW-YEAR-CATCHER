import { AssetRecord, AssetSlotId, DEFAULT_IMAGES } from '../types';
import { soundEffects, SoundEffectKind } from './soundEffects';

export const GAME_WIDTH = 700;
export const GAME_HEIGHT = 520;

export interface GameSprite {
  id: string;
  role: string;
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
  startX: number;
  startY: number;
  moved: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

interface SnowFlake {
  x: number;
  y: number;
  r: number;
  speed: number;
  drift: number;
  alpha: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface GameEngineSnapshot {
  running: boolean;
  paused: boolean;
  ended: boolean;
  endWon: boolean;
  endMessage: string;
  score: number;
  lives: number;
  combo: number;
  maxCombo: number;
  soundEnabled: boolean;
  message: string;
  sprites: GameSprite[];
  hudCalls: number;
  overlapsChecked: boolean;
  keysChecked: string[];
  scoreChanged: boolean;
  livesChanged: boolean;
  playerMoved: boolean;
  giftMoved: boolean;
  hazardHits: number;
  popupCalls: number;
  shakeCalls: number;
  rightInputActive?: boolean;
  giftRespawns: number[];
}

/**
 * Flood-fills pure/near-white pixels connected to the image edges to turn default
 * white-background JPG game sprites into crisp alpha-masked canvases.
 * Custom PNG/WebP images with alpha are kept completely untouched.
 */
function createProcessedSpriteCanvas(img: HTMLImageElement, isDefaultWhiteBg: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const maxDim = 256;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 128) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || 128) * scale));
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.drawImage(img, 0, 0, w, h);

  if (!isDefaultWhiteBg) return c;

  try {
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const visited = new Uint8Array(w * h);
    const queue: number[] = [];

    const isNearWhite = (idx: number) => {
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      return r > 235 && g > 235 && b > 235;
    };

    const push = (x: number, y: number) => {
      const p = y * w + x;
      if (visited[p]) return;
      if (isNearWhite(p * 4)) {
        visited[p] = 1;
        queue.push(p);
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
    while (head < queue.length) {
      const p = queue[head++];
      const x = p % w;
      const y = (p - x) / w;
      data[p * 4 + 3] = 0;
      if (x > 0) push(x - 1, y);
      if (x < w - 1) push(x + 1, y);
      if (y > 0) push(x, y - 1);
      if (y < h - 1) push(x, y + 1);
    }

    // Soften 1px halo adjacent to removed pixels
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (visited[p]) continue;
        if (visited[p - 1] || visited[p + 1] || visited[p - w] || visited[p + w]) {
          const i = p * 4;
          const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
          if (lum > 215) {
            data[i + 3] = Math.min(data[i + 3], 90);
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Ignore CORS errors on tainted canvases gracefully
  }
  return c;
}

export class GameEngine {
  readonly width = GAME_WIDTH;
  readonly height = GAME_HEIGHT;

  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private rafId: number | null = null;
  private lastTime = 0;

  private sprites: Map<string, GameSprite> = new Map();
  private spriteCounter = 0;
  private keysDown: Set<string> = new Set();
  private virtualKeys: Set<string> = new Set();
  private particles: Particle[] = [];
  private snowflakes: SnowFlake[] = [];

  private score = 0;
  private initialScore = 0;
  private lives = 3;
  private initialLives = 3;
  private combo = 0;
  private maxCombo = 0;
  private hudVisible = false;
  private hudCalls = 0;
  private overlapsChecked = false;
  private keysChecked: Set<string> = new Set();
  private message = '';
  private messageTimer = 0;
  private floatingTexts: FloatingText[] = [];
  private invulnTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hitFlashTimer = 0;
  private hazardHits = 0;
  private popupCalls = 0;
  private shakeCalls = 0;

  private running = false;
  private paused = false;
  private ended = false;
  private endWon = false;
  private endMessage = '';
  private scoreChanged = false;
  private livesChanged = false;
  private playerMoved = false;
  private giftMoved = false;
  private giftRespawns: number[] = [];
  private lastGiftYById: Map<string, number> = new Map();
  private soundsPlayed: string[] = [];
  private silent = false;

  private updateCallback: ((dt: number) => void) | null = null;
  private onForceZeroLives: (() => void) | null = null;
  private onForceScoreTarget: (() => void) | null = null;
  private errorCallback: ((err: unknown) => void) | null = null;
  private stateChangeCallback: ((snapshot: GameEngineSnapshot) => void) | null = null;

  private images: Map<string, HTMLImageElement | HTMLCanvasElement> = new Map();
  private assetMeta: Map<string, { scale: number; offsetY: number }> = new Map();
  private loadedUrls: Map<string, string> = new Map();
  private lastNotify = 0;

  constructor(initialAssets?: AssetRecord[]) {
    this.initSnow();
    const provided = new Set<AssetSlotId>();
    if (initialAssets && initialAssets.length > 0) {
      for (const a of initialAssets) {
        if (a.dataUrl) provided.add(a.slotId);
      }
      this.syncAssets(initialAssets);
    }
    this.loadDefaultImages(provided);
  }

  private initSnow() {
    this.snowflakes = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 97) % GAME_WIDTH,
      y: (i * 71) % GAME_HEIGHT,
      r: 1.5 + (i % 3) * 1.1,
      speed: 22 + (i % 5) * 9,
      drift: (i % 2 === 0 ? 1 : -1) * (8 + (i % 4) * 4),
      alpha: 0.25 + (i % 3) * 0.16,
    }));
  }

  private loadDefaultImages(skipSlots?: Set<AssetSlotId>) {
    if (!skipSlots?.has('background')) {
      this.loadImageForSlot('background', DEFAULT_IMAGES.background, false, 1, 0);
    }
    if (!skipSlots?.has('player')) {
      this.loadImageForSlot('player', DEFAULT_IMAGES.player, true, 1, 0);
    }
    if (!skipSlots?.has('gift')) {
      this.loadImageForSlot('gift', DEFAULT_IMAGES.gift, true, 1, 0);
    }
    if (!skipSlots?.has('bonus')) {
      this.loadImageForSlot('bonus', DEFAULT_IMAGES.bonus, true, 1, 0);
    }
    if (!skipSlots?.has('hazard')) {
      this.loadImageForSlot('hazard', DEFAULT_IMAGES.hazard, true, 1, 0);
    }
  }

  syncAssets(assets: AssetRecord[]) {
    for (const a of assets) {
      if (!a.dataUrl) continue;
      const needsKeying = !a.isCustom && a.slotId !== 'background';
      this.loadImageForSlot(a.slotId, a.dataUrl, needsKeying, a.scale || 1, a.offsetY || 0);
    }
  }

  private loadImageForSlot(slot: AssetSlotId, url: string, keyWhite: boolean, scale: number, offsetY: number) {
    this.assetMeta.set(slot, { scale, offsetY });
    const cacheKey = `${url}::${keyWhite ? 'k' : 'raw'}`;
    if (this.loadedUrls.get(slot) === cacheKey) return;
    this.loadedUrls.set(slot, cacheKey);

    const img = new Image();
    if (!url.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      // Ignore stale loads (e.g. default preview finishing after a custom student asset)
      if (this.loadedUrls.get(slot) !== cacheKey) return;
      if (keyWhite) {
        this.images.set(slot, createProcessedSpriteCanvas(img, true));
      } else {
        this.images.set(slot, img);
      }
      this.render();
    };
    img.onerror = () => {
      // Fallback vector art is drawn if image fails
    };
    img.src = url;
  }

  attachCanvas(canvas: HTMLCanvasElement | null) {
    this.canvas = canvas;
    if (canvas) {
      this.ctx = canvas.getContext('2d');
      this.setupCanvasDpr();
      this.render();
    } else {
      this.ctx = null;
      this.stopLoop();
    }
  }

  private setupCanvasDpr() {
    if (!this.canvas || !this.ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = GAME_WIDTH * dpr;
    this.canvas.height = GAME_HEIGHT * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  onStateChange(cb: (snapshot: GameEngineSnapshot) => void) {
    this.stateChangeCallback = cb;
  }

  onRuntimeError(cb: (err: unknown) => void) {
    this.errorCallback = cb;
  }

  setKeyDown(key: string, down: boolean) {
    const normalized = this.normalizeKey(key);
    if (down) this.keysDown.add(normalized);
    else this.keysDown.delete(normalized);
  }

  setVirtualKey(key: string, down: boolean) {
    const normalized = this.normalizeKey(key);
    if (down) this.virtualKeys.add(normalized);
    else this.virtualKeys.delete(normalized);
  }

  private normalizeKey(key: string): string {
    const k = key.toUpperCase();
    if (k === 'ARROWLEFT' || k === 'A' || k === 'Ф') return 'LEFT';
    if (k === 'ARROWRIGHT' || k === 'D' || k === 'В') return 'RIGHT';
    if (k === 'ARROWUP' || k === 'W' || k === 'Ц') return 'UP';
    if (k === 'ARROWDOWN' || k === 'S' || k === 'Ы') return 'DOWN';
    if (k === ' ') return 'SPACE';
    return k;
  }

  resetWorld() {
    this.sprites.clear();
    this.spriteCounter = 0;
    this.particles = [];
    this.floatingTexts = [];
    this.score = 0;
    this.initialScore = 0;
    this.lives = 3;
    this.initialLives = 3;
    this.combo = 0;
    this.maxCombo = 0;
    this.hudVisible = false;
    this.hudCalls = 0;
    this.overlapsChecked = false;
    this.keysChecked.clear();
    this.message = '';
    this.messageTimer = 0;
    this.invulnTimer = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.hitFlashTimer = 0;
    this.hazardHits = 0;
    this.popupCalls = 0;
    this.shakeCalls = 0;
    this.ended = false;
    this.endWon = false;
    this.endMessage = '';
    this.paused = false;
    this.scoreChanged = false;
    this.livesChanged = false;
    this.playerMoved = false;
    this.giftMoved = false;
    this.giftRespawns = [];
    this.lastGiftYById.clear();
    this.soundsPlayed = [];
    this.updateCallback = null;
    this.onForceZeroLives = null;
    this.onForceScoreTarget = null;
    this.emitState(true);
    this.render();
  }

  setSilent(silent: boolean) {
    this.silent = silent;
  }

  getSoundsPlayed(): string[] {
    return [...this.soundsPlayed];
  }

  syncScoreLives(score?: number, lives?: number) {
    if (typeof score === 'number' && !Number.isNaN(score)) {
      this.score = score;
    }
    if (typeof lives === 'number' && !Number.isNaN(lives)) {
      this.lives = lives;
    }
  }

  setOnForceZeroLives(cb: (() => void) | null) {
    this.onForceZeroLives = cb;
  }

  forceZeroLives() {
    if (this.onForceZeroLives) {
      this.onForceZeroLives();
    }
    this.lives = 0;
    this.livesChanged = true;
    this.paused = false;
    // Execute one tick immediately so the student's `if lives <= 0: game.end(...)` fires right away
    if (this.updateCallback && !this.ended) {
      try {
        this.updateCallback(0.016);
      } catch (err) {
        this.errorCallback?.(err);
      }
    }
    this.emitState(true);
    this.render();
  }

  setOnForceScoreTarget(cb: (() => void) | null) {
    this.onForceScoreTarget = cb;
  }

  forceScoreTarget() {
    if (this.onForceScoreTarget) {
      this.onForceScoreTarget();
    }
    this.scoreChanged = true;
    this.paused = false;
    if (this.updateCallback && !this.ended) {
      try {
        this.updateCallback(0.016);
      } catch (err) {
        this.errorCallback?.(err);
      }
    }
    this.emitState(true);
    this.render();
  }

  alignSpritesForOverlap(roleA: string, roleB: string): boolean {
    const a = this.getSpritesByRole(roleA)[0];
    const b = this.getSpritesByRole(roleB)[0];
    if (!a || !b) return false;
    b.x = a.x + Math.max(4, Math.round((a.width - b.width) / 2));
    b.y = a.y + Math.max(4, Math.round((a.height - b.height) / 2));
    return true;
  }

  getSpritesByRole(role: string): GameSprite[] {
    return Array.from(this.sprites.values()).filter((s) => s.role === role);
  }

  setSpritesY(role: string, y: number) {
    for (const s of this.sprites.values()) {
      if (s.role === role) s.y = y;
    }
  }

  createSprite(role: string, x = 300, y = 200, width?: number, height?: number): GameSprite {
    const defaults: Record<string, { w: number; h: number }> = {
      player: { w: 86, h: 96 },
      gift: { w: 54, h: 54 },
      bonus: { w: 50, h: 50 },
      hazard: { w: 50, h: 50 },
    };
    const meta = this.assetMeta.get(role);
    const scale = meta?.scale ?? 1;
    const baseW = width ?? defaults[role]?.w ?? 56;
    const baseH = height ?? defaults[role]?.h ?? 56;
    const id = `${role}_${++this.spriteCounter}`;
    const sprite: GameSprite = {
      id,
      role,
      x,
      y,
      width: Math.round(baseW * scale),
      height: Math.round(baseH * scale),
      visible: true,
      startX: x,
      startY: y,
      moved: false,
    };
    this.sprites.set(id, sprite);
    this.render();
    return sprite;
  }

  removeSprite(spriteOrId: GameSprite | string) {
    const id = typeof spriteOrId === 'string' ? spriteOrId : spriteOrId?.id;
    if (id) this.sprites.delete(id);
  }

  keyDown(key: string): boolean {
    const norm = this.normalizeKey(key);
    this.keysChecked.add(norm);
    return this.keysDown.has(norm) || this.virtualKeys.has(norm);
  }

  overlaps(a: GameSprite, b: GameSprite): boolean {
    this.overlapsChecked = true;
    if (!a || !b || !a.visible || !b.visible) return false;
    // Slight forgiving hitbox padding for better arcade feel
    const padX = Math.min(a.width, b.width) * 0.12;
    const padY = Math.min(a.height, b.height) * 0.12;
    const hit =
      a.x + padX < b.x + b.width - padX &&
      a.x + a.width - padX > b.x + padX &&
      a.y + padY < b.y + b.height - padY &&
      a.y + a.height - padY > b.y + padY;

    if (hit) {
      const color = b.role === 'hazard' ? '#E66C6C' : b.role === 'bonus' ? '#F4C914' : '#06B8BE';
      if (b.role === 'hazard') {
        this.hazardHits++;
      }
      this.spawnBurst(b.x + b.width / 2, b.y + b.height / 2, color);
    }
    return hit;
  }

  popup(text: string, x = GAME_WIDTH / 2, y = GAME_HEIGHT / 2 - 40, color?: string) {
    this.popupCalls++;
    const label = String(text);
    const resolvedColor =
      color ||
      (label.includes('-') || label.includes('−')
        ? '#E65353'
        : label.includes('+3') || label.includes('Комбо') || label.includes('×')
        ? '#E6B200'
        : '#04898E');
    this.floatingTexts.push({
      x: Math.max(46, Math.min(GAME_WIDTH - 46, Number(x) || GAME_WIDTH / 2)),
      y: Math.max(54, Math.min(GAME_HEIGHT - 36, Number(y) || GAME_HEIGHT / 2)),
      text: label,
      color: resolvedColor,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  shake(intensity = 7, duration = 0.24) {
    this.shakeCalls++;
    this.hitFlashTimer = Math.max(this.hitFlashTimer, 0.22);
    this.invulnTimer = Math.max(this.invulnTimer, 0.85);
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, Number(intensity) || 7);
    this.shakeTimer = Math.max(this.shakeTimer, Number(duration) || 0.24);
  }

  playSound(kind: string) {
    this.soundsPlayed.push(kind);
    if (this.silent) return;
    const allowed: SoundEffectKind[] = ['catch', 'bonus', 'hit', 'end'];
    if (allowed.includes(kind as SoundEffectKind)) {
      soundEffects.play(kind as SoundEffectKind);
    }
  }

  setSoundEnabled(enabled: boolean) {
    soundEffects.setEnabled(enabled);
    this.emitState(true);
  }

  isInvulnerable(): boolean {
    return this.invulnTimer > 0;
  }

  setHud(score?: number, lives?: number, combo?: number) {
    this.hudVisible = true;
    this.hudCalls++;
    if (typeof score === 'number' && !Number.isNaN(score)) {
      if (this.hudCalls === 1) this.initialScore = score;
      else if (score !== this.initialScore) this.scoreChanged = true;
      this.score = score;
    }
    if (typeof lives === 'number' && !Number.isNaN(lives)) {
      if (this.hudCalls === 1) this.initialLives = lives;
      else if (lives !== this.initialLives) this.livesChanged = true;
      this.lives = lives;
    }
    if (typeof combo === 'number' && !Number.isNaN(combo)) {
      this.combo = Math.max(0, Math.floor(combo));
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    }
  }

  showMessage(text: string) {
    this.message = String(text);
    this.messageTimer = 1.6;
  }

  endGame(text = 'Игра окончена!') {
    if (!this.ended) {
      soundEffects.play('end');
    }
    this.ended = true;
    this.endWon = false;
    this.endMessage = String(text);
    this.running = false;
    this.emitState(true);
    this.render();
  }

  winGame(text = 'Победа! Молодец!') {
    if (!this.ended) {
      soundEffects.play('levelUp');
    }
    this.ended = true;
    this.endWon = true;
    this.endMessage = String(text);
    this.running = false;
    this.emitState(true);
    this.render();
  }

  startLoop(updateFn: ((dt: number) => void) | null) {
    this.updateCallback = updateFn;
    this.running = true;
    this.paused = false;
    this.ended = false;
    this.endWon = false;
    this.lastTime = performance.now();
    this.stopLoop();
    this.emitState(true);
    const tick = (now: number) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      if (!this.paused && this.running && !this.ended) {
        this.stepSnow(dt);
        this.stepParticles(dt);
        this.stepFloatingTexts(dt);
        if (this.messageTimer > 0) {
          this.messageTimer = Math.max(0, this.messageTimer - dt);
        }
        if (this.invulnTimer > 0) {
          this.invulnTimer = Math.max(0, this.invulnTimer - dt);
        }
        if (this.shakeTimer > 0) {
          this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        }
        if (this.hitFlashTimer > 0) {
          this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
        }
        if (this.updateCallback) {
          try {
            this.updateCallback(dt);
          } catch (err) {
            this.running = false;
            this.emitState(true);
            this.errorCallback?.(err);
            return;
          }
        }
        // Track motion & gift respawns
        for (const s of this.sprites.values()) {
          if (Math.abs(s.x - s.startX) > 2 || Math.abs(s.y - s.startY) > 2) {
            s.moved = true;
            if (s.role === 'player') this.playerMoved = true;
            if (s.role === 'gift') this.giftMoved = true;
          }
          if (s.role === 'gift') {
            const prevY = this.lastGiftYById.get(s.id);
            if (prevY !== undefined && prevY > this.height - 20 && s.y <= 0) {
              this.giftRespawns.push(Math.round(s.x));
            }
            this.lastGiftYById.set(s.id, s.y);
          }
        }
      } else {
        this.stepSnow(dt * 0.4);
      }

      this.render();
      if (now - this.lastNotify > 120) {
        this.emitState(false);
        this.lastNotify = now;
      }

      if (this.canvas) {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    this.emitState(true);
  }

  private stepSnow(dt: number) {
    for (const f of this.snowflakes) {
      f.y += f.speed * dt;
      f.x += f.drift * dt;
      if (f.y > GAME_HEIGHT + 8) {
        f.y = -8;
        f.x = Math.random() * GAME_WIDTH;
      }
      if (f.x > GAME_WIDTH + 8) f.x = -8;
      if (f.x < -8) f.x = GAME_WIDTH + 8;
    }
  }

  private spawnBurst(x: number, y: number, color: string) {
    for (let k = 0; k < 10; k++) {
      const a = (Math.PI * 2 * k) / 10;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * (48 + Math.random() * 58),
        vy: Math.sin(a) * (48 + Math.random() * 58) - 18,
        life: 0.45,
        maxLife: 0.45,
        color: k % 2 === 0 ? color : '#FFFFFF',
      });
    }
  }

  private stepParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  private stepFloatingTexts(dt: number) {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      f.y -= 42 * dt;
    }
  }

  getSnapshot(): GameEngineSnapshot {
    return {
      running: this.running,
      paused: this.paused,
      ended: this.ended,
      endWon: this.endWon,
      endMessage: this.endMessage,
      score: this.score,
      lives: this.lives,
      combo: this.combo,
      maxCombo: this.maxCombo,
      soundEnabled: soundEffects.isEnabled(),
      message: this.messageTimer > 0 ? this.message : '',
      sprites: Array.from(this.sprites.values()).map((s) => ({ ...s })),
      hudCalls: this.hudCalls,
      overlapsChecked: this.overlapsChecked,
      keysChecked: Array.from(this.keysChecked),
      scoreChanged: this.scoreChanged,
      livesChanged: this.livesChanged,
      playerMoved: this.playerMoved,
      giftMoved: this.giftMoved,
      hazardHits: this.hazardHits,
      popupCalls: this.popupCalls,
      shakeCalls: this.shakeCalls,
      rightInputActive: this.keysDown.has('RIGHT') || this.virtualKeys.has('RIGHT'),
      giftRespawns: [...this.giftRespawns],
    };
  }

  private emitState(force: boolean) {
    if (!this.stateChangeCallback) return;
    if (force) this.lastNotify = performance.now();
    this.stateChangeCallback(this.getSnapshot());
  }

  render() {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;

    ctx.save();
    if (this.shakeTimer > 0) {
      const mag = this.shakeIntensity * (this.shakeTimer / 0.24);
      const sx = (Math.random() - 0.5) * 2 * mag;
      const sy = (Math.random() - 0.5) * 2 * mag;
      ctx.translate(sx, sy);
    }

    // 1. Background sky / user landscape
    const bg = this.images.get('background');
    if (bg) {
      this.drawCoverImage(ctx, bg, 0, 0, GAME_WIDTH, GAME_HEIGHT);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
      grad.addColorStop(0, '#DCEBF5');
      grad.addColorStop(0.75, '#EEF5FA');
      grad.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }

    // Gentle snow ground strip for clear grounding
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(0, GAME_HEIGHT - 36, GAME_WIDTH, 36);

    // 2. Ambient snowflakes inside canvas
    for (const f of this.snowflakes) {
      ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha + 0.2})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Sprites
    for (const s of this.sprites.values()) {
      if (!s.visible) continue;
      const img = this.images.get(s.role);
      const offsetY = this.assetMeta.get(s.role)?.offsetY ?? 0;

      // Soft ground shadow for player
      if (s.role === 'player') {
        ctx.fillStyle = 'rgba(38, 49, 59, 0.14)';
        ctx.beginPath();
        ctx.ellipse(s.x + s.width / 2, s.y + s.height - 4 + offsetY, s.width * 0.34, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Simple blink on player during brief invulnerability after hazard hit
      if (s.role === 'player' && this.invulnTimer > 0 && Math.floor(this.invulnTimer * 14) % 2 === 0) {
        ctx.globalAlpha = 0.45;
      }

      if (img) {
        this.drawContainImage(ctx, img, s.x, s.y + offsetY, s.width, s.height);
      } else {
        this.drawVectorFallback(ctx, s.role, s.x, s.y + offsetY, s.width, s.height);
      }
      ctx.globalAlpha = 1;
    }

    // 4. Simple particles matching the Screen 1 preview
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 4b. Floating score/damage popups (+1, +3, −1)
    for (const f of this.floatingTexts) {
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.4);
      ctx.font = '700 18px Rubik, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(255,255,255,0.94)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.textAlign = 'left';
    }
    ctx.globalAlpha = 1;

    // 4c. Subtle coral flash when struck by hazard
    if (this.hitFlashTimer > 0) {
      ctx.fillStyle = `rgba(230, 108, 108, ${(this.hitFlashTimer / 0.22) * 0.22})`;
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }

    ctx.restore();

    // 5. Empty scene hint
    if (this.sprites.size === 0 && !this.ended) {
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      this.roundRect(ctx, GAME_WIDTH / 2 - 170, GAME_HEIGHT / 2 - 42, 340, 84, 16);
      ctx.fill();
      ctx.strokeStyle = '#D5E0E8';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#26313B';
      ctx.font = '600 17px Manrope, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Сцена ждёт твой код', GAME_WIDTH / 2, GAME_HEIGHT / 2 - 6);
      ctx.fillStyle = '#566875';
      ctx.font = '500 14px Manrope, sans-serif';
      ctx.fillText('Нажми «Запустить код», чтобы начать', GAME_WIDTH / 2, GAME_HEIGHT / 2 + 20);
      ctx.textAlign = 'left';
    }

    // 6. Floating HUD
    if (this.hudVisible) {
      const scoreW = this.combo >= 2 ? 196 : 138;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      this.roundRect(ctx, 16, 16, scoreW, 46, 12);
      ctx.fill();
      ctx.strokeStyle = '#D5E0E8';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#566875';
      ctx.font = '600 12px Manrope, sans-serif';
      ctx.fillText('Очки', 30, 34);
      ctx.fillStyle = '#26313B';
      ctx.font = '700 20px Rubik, sans-serif';
      ctx.fillText(String(this.score), 30, 54);
      if (this.combo >= 2) {
        ctx.fillStyle = '#9E7B00';
        ctx.font = '700 14px Rubik, sans-serif';
        ctx.fillText(`×${this.combo} комбо`, 104, 45);
      }

      // Lives hearts on top-right
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      this.roundRect(ctx, GAME_WIDTH - 142, 16, 126, 46, 12);
      ctx.fill();
      ctx.strokeStyle = '#D5E0E8';
      ctx.stroke();
      ctx.fillStyle = '#566875';
      ctx.font = '600 12px Manrope, sans-serif';
      ctx.fillText('Жизни', GAME_WIDTH - 128, 34);
      for (let i = 0; i < Math.max(3, this.lives); i++) {
        ctx.fillStyle = i < this.lives ? '#E66C6C' : '#DCE5EC';
        this.drawHeart(ctx, GAME_WIDTH - 118 + i * 24, 47, 7);
      }
    }

    // 7. Transient show_message banner
    if (this.messageTimer > 0 && this.message && !this.ended) {
      const w = Math.min(340, ctx.measureText(this.message).width + 64);
      ctx.fillStyle = 'rgba(38, 49, 59, 0.88)';
      this.roundRect(ctx, GAME_WIDTH / 2 - w / 2, 74, w, 38, 12);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 15px Manrope, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.message, GAME_WIDTH / 2, 98);
      ctx.textAlign = 'left';
    }

    // 8. Pause or Game Over overlay
    if (this.ended) {
      ctx.fillStyle = this.endWon ? 'rgba(4, 137, 142, 0.44)' : 'rgba(38, 49, 59, 0.56)';
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      ctx.fillStyle = '#FFFFFF';
      const boxH = this.maxCombo >= 2 ? 196 : 170;
      const boxY = GAME_HEIGHT / 2 - boxH / 2;
      this.roundRect(ctx, GAME_WIDTH / 2 - 195, boxY, 390, boxH, 20);
      ctx.fill();
      if (this.endWon) {
        ctx.fillStyle = '#06B8BE';
        this.roundRect(ctx, GAME_WIDTH / 2 - 195, boxY, 390, 10, 20);
        ctx.fill();
        ctx.fillRect(GAME_WIDTH / 2 - 195, boxY + 5, 390, 5);
      }
      ctx.fillStyle = this.endWon ? '#026468' : '#26313B';
      ctx.font = '700 26px Rubik, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        this.endMessage || (this.endWon ? 'Победа!' : 'Игра окончена!'),
        GAME_WIDTH / 2,
        boxY + 58
      );
      ctx.fillStyle = '#4C5F6E';
      ctx.font = '600 18px Manrope, sans-serif';
      ctx.fillText(`Итоговый счёт: ${this.score}`, GAME_WIDTH / 2, boxY + 98);
      if (this.maxCombo >= 2) {
        ctx.fillStyle = '#9E7B00';
        ctx.font = '600 15px Manrope, sans-serif';
        ctx.fillText(`Лучшая серия: ×${this.maxCombo}`, GAME_WIDTH / 2, GAME_HEIGHT / 2 - boxH / 2 + 122);
      }
      ctx.fillStyle = '#04898E';
      ctx.font = '600 14px Manrope, sans-serif';
      ctx.fillText('Нажми «Заново» ниже, чтобы сыграть ещё раз', GAME_WIDTH / 2, GAME_HEIGHT / 2 + boxH / 2 - 26);
      ctx.textAlign = 'left';
    } else if (this.paused) {
      ctx.fillStyle = 'rgba(244, 248, 251, 0.65)';
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      ctx.fillStyle = '#26313B';
      ctx.font = '700 26px Rubik, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Пауза', GAME_WIDTH / 2, GAME_HEIGHT / 2);
      ctx.textAlign = 'left';
    }
  }

  private drawCoverImage(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement | HTMLCanvasElement,
    x: number,
    y: number,
    w: number,
    h: number
  ) {
    const iw = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
    const ih = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
    if (!iw || !ih) return;
    const scale = Math.max(w / iw, h / ih);
    const sw = w / scale;
    const sh = h / scale;
    const sx = (iw - sw) / 2;
    const sy = (ih - sh) / 2;
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }

  private drawContainImage(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement | HTMLCanvasElement,
    x: number,
    y: number,
    w: number,
    h: number
  ) {
    const iw = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
    const ih = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
    if (!iw || !ih) return;
    const scale = Math.min(w / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  private drawVectorFallback(ctx: CanvasRenderingContext2D, role: string, x: number, y: number, w: number, h: number) {
    if (role === 'player') {
      ctx.fillStyle = '#06B8BE';
      this.roundRect(ctx, x + 8, y + 18, w - 16, h - 24, 14);
      ctx.fill();
      ctx.fillStyle = '#26313B';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + 20, 18, 0, Math.PI * 2);
      ctx.fill();
    } else if (role === 'gift') {
      ctx.fillStyle = '#06B8BE';
      this.roundRect(ctx, x + 4, y + 8, w - 8, h - 10, 8);
      ctx.fill();
      ctx.fillStyle = '#F4C914';
      ctx.fillRect(x + w / 2 - 4, y + 8, 8, h - 10);
      ctx.fillRect(x + 4, y + h / 2 - 4, w - 8, 8);
    } else if (role === 'bonus') {
      ctx.fillStyle = '#F4C914';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, w * 0.42, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#E66C6C';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, w * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 0.9);
    ctx.bezierCurveTo(cx - r * 1.4, cy + r * 0.1, cx - r * 1.4, cy - r * 1.1, cx, cy - r * 0.3);
    ctx.bezierCurveTo(cx + r * 1.4, cy - r * 1.1, cx + r * 1.4, cy + r * 0.1, cx, cy + r * 0.9);
    ctx.fill();
  }

  private roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
