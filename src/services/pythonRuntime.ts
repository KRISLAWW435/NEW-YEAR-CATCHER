import { FriendlyPythonError } from '../types';
import { GameEngine, GameSprite } from './gameEngine';
import { translatePythonError } from './pythonErrors';

export type RuntimeMode = 'local' | 'loading-pyodide' | 'pyodide';

interface RunResult {
  ok: boolean;
  stdout: string[];
  hasUpdate: boolean;
  randomUsed: boolean;
  error?: FriendlyPythonError;
  mode: RuntimeMode;
}

type PyodideLike = {
  runPythonAsync: (code: string) => Promise<unknown>;
  globals: {
    get: (name: string) => unknown;
    set: (name: string, val: unknown) => void;
    delete?: (name: string) => void;
  };
  setStdout: (opts: { batched: (text: string) => void }) => void;
  setStderr: (opts: { batched: (text: string) => void }) => void;
  registerJsModule: (name: string, obj: Record<string, unknown>) => void;
};

declare global {
  interface Window {
    loadPyodide?: (config: { indexURL: string }) => Promise<PyodideLike>;
  }
}

const PYODIDE_INDEX = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';

export class PythonRuntime {
  private pyodide: PyodideLike | null = null;
  private pyodideLoadPromise: Promise<boolean> | null = null;
  private mode: RuntimeMode = 'local';
  private stdoutBuffer: string[] = [];
  private statusListeners: Set<(mode: RuntimeMode) => void> = new Set();

  getMode(): RuntimeMode {
    return this.mode;
  }

  subscribeMode(cb: (mode: RuntimeMode) => void): () => void {
    this.statusListeners.add(cb);
    cb(this.mode);
    return () => this.statusListeners.delete(cb);
  }

  private setMode(mode: RuntimeMode) {
    this.mode = mode;
    for (const l of this.statusListeners) l(mode);
  }

  /**
   * Attempts to lazily load Pyodide WebAssembly CPython in the background.
   * Never blocks or breaks the student if offline or behind a restricted firewall.
   */
  async ensurePyodideLoaded(): Promise<boolean> {
    if (this.pyodide) return true;
    if (this.pyodideLoadPromise) return this.pyodideLoadPromise;

    this.pyodideLoadPromise = new Promise<boolean>((resolve) => {
      if (typeof window === 'undefined') {
        resolve(false);
        return;
      }

      this.setMode('loading-pyodide');

      const timeoutId = window.setTimeout(() => {
        if (!this.pyodide) {
          this.setMode('local');
          resolve(false);
        }
      }, 15000);

      const boot = async () => {
        try {
          if (!window.loadPyodide) {
            throw new Error('Pyodide script unavailable');
          }
          const py = await window.loadPyodide({ indexURL: PYODIDE_INDEX });
          py.setStdout({
            batched: (text: string) => {
              this.stdoutBuffer.push(text);
            },
          });
          py.setStderr({
            batched: (text: string) => {
              this.stdoutBuffer.push(text);
            },
          });
          this.pyodide = py;
          window.clearTimeout(timeoutId);
          this.setMode('pyodide');
          resolve(true);
        } catch {
          window.clearTimeout(timeoutId);
          this.setMode('local');
          resolve(false);
        }
      };

      if (window.loadPyodide) {
        boot();
        return;
      }

      const script = document.createElement('script');
      script.src = `${PYODIDE_INDEX}pyodide.js`;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.onload = () => boot();
      script.onerror = () => {
        window.clearTimeout(timeoutId);
        this.setMode('local');
        resolve(false);
      };
      document.head.appendChild(script);
    });

    return this.pyodideLoadPromise;
  }

  /**
   * Executes a small diagnostic snippet (no game engine required).
   */
  async runSnippet(code: string): Promise<RunResult> {
    this.stdoutBuffer = [];
    const randomUsed = code.includes('random');

    if (this.pyodide) {
      try {
        await this.pyodide.runPythonAsync(code);
        return {
          ok: true,
          stdout: [...this.stdoutBuffer],
          hasUpdate: false,
          randomUsed,
          mode: 'pyodide',
        };
      } catch (err) {
        return {
          ok: false,
          stdout: [...this.stdoutBuffer],
          hasUpdate: false,
          randomUsed,
          error: translatePythonError(err),
          mode: 'pyodide',
        };
      }
    }

    // Fallback instant local interpreter
    const dummyEngine = new GameEngine();
    return this.runLocalPython(code, dummyEngine, false);
  }

  /**
   * Runs a full game script connected to GameEngine.
   * Uses real Pyodide WebAssembly if loaded; otherwise uses the built-in instant
   * Python-subset interpreter so students can ALWAYS run and test immediately.
   */
  async runGameCode(code: string, engine: GameEngine): Promise<RunResult> {
    engine.resetWorld();
    this.stdoutBuffer = [];
    const randomUsed = code.includes('random');

    if (this.pyodide) {
      try {
        const bridge = {
          width: engine.width,
          height: engine.height,
          create_sprite: (role: string, x = 300, y = 200, w?: number, h?: number) =>
            engine.createSprite(String(role), Number(x), Number(y), w ? Number(w) : undefined, h ? Number(h) : undefined),
          key_down: (key: string) => engine.keyDown(String(key)),
          overlaps: (a: GameSprite, b: GameSprite) => engine.overlaps(a, b),
          remove: (s: GameSprite | string) => engine.removeSprite(s),
          set_hud: (score?: number, lives?: number, combo?: number) => engine.setHud(score, lives, combo),
          popup: (text: string, x?: number, y?: number, color?: string) =>
            engine.popup(String(text), x !== undefined ? Number(x) : undefined, y !== undefined ? Number(y) : undefined, color ? String(color) : undefined),
          shake: (intensity?: number, duration?: number) =>
            engine.shake(intensity !== undefined ? Number(intensity) : undefined, duration !== undefined ? Number(duration) : undefined),
          play_sound: (kind: string) => engine.playSound(String(kind)),
          is_invulnerable: () => engine.isInvulnerable(),
          show_message: (msg: string) => engine.showMessage(String(msg)),
          end: (msg?: string) => engine.endGame(msg ? String(msg) : 'Игра окончена!'),
          win: (msg?: string) => engine.winGame(msg ? String(msg) : 'Победа! Молодец!'),
        };

        try {
          this.pyodide.globals.set('_nyc_bridge', bridge);
        } catch {
          // ignore
        }

        const preamble = `
import sys, types
_wg = types.ModuleType("winter_game")
class _GameProxy:
    @property
    def width(self):
        return int(_nyc_bridge.width)
    @property
    def height(self):
        return int(_nyc_bridge.height)
    def create_sprite(self, role, x=300, y=200, width=None, height=None):
        if width is not None and height is not None:
            return _nyc_bridge.create_sprite(role, x, y, width, height)
        return _nyc_bridge.create_sprite(role, x, y)
    def key_down(self, key):
        return bool(_nyc_bridge.key_down(key))
    def overlaps(self, a, b):
        return bool(_nyc_bridge.overlaps(a, b))
    def remove(self, s):
        _nyc_bridge.remove(s)
    def set_hud(self, score=None, lives=None, combo=None):
        _nyc_bridge.set_hud(score, lives, combo)
    def popup(self, text, x=None, y=None, color=None):
        _nyc_bridge.popup(str(text), x, y, color)
    def shake(self, intensity=7, duration=0.24):
        _nyc_bridge.shake(intensity, duration)
    def play_sound(self, kind):
        _nyc_bridge.play_sound(str(kind))
    def is_invulnerable(self):
        return bool(_nyc_bridge.is_invulnerable())
    def show_message(self, text):
        _nyc_bridge.show_message(str(text))
    def end(self, text="Игра окончена!"):
        _nyc_bridge.end(str(text))
    def win(self, text="Победа! Молодец!"):
        _nyc_bridge.win(str(text))
_wg.game = _GameProxy()
sys.modules["winter_game"] = _wg
if "update" in globals():
    del update
`;
        await this.pyodide.runPythonAsync(preamble);
        await this.pyodide.runPythonAsync(code);

        const pyUpdate = this.pyodide.globals.get('update') as ((dt: number) => void) | undefined;
        const hasUpdate = typeof pyUpdate === 'function';
        if (hasUpdate) {
          engine.setOnForceZeroLives(() => {
            try {
              this.pyodide?.globals.set('lives', 0);
            } catch {
              // ignore
            }
          });
          engine.setOnForceScoreTarget(() => {
            try {
              const t = this.pyodide?.globals.get('target');
              const goal = typeof t === 'number' && !Number.isNaN(t) ? t : 50;
              this.pyodide?.globals.set('score', goal);
              engine.syncScoreLives(goal, undefined);
            } catch {
              // ignore
            }
          });
          engine.startLoop((dt) => {
            pyUpdate(dt);
            try {
              const pyScore = this.pyodide?.globals.get('score');
              const pyLives = this.pyodide?.globals.get('lives');
              engine.syncScoreLives(
                typeof pyScore === 'number' ? pyScore : undefined,
                typeof pyLives === 'number' ? pyLives : undefined
              );
            } catch {
              // ignore
            }
          });
        } else {
          engine.render();
        }

        return {
          ok: true,
          stdout: [...this.stdoutBuffer],
          hasUpdate,
          randomUsed,
          mode: 'pyodide',
        };
      } catch (err) {
        return {
          ok: false,
          stdout: [...this.stdoutBuffer],
          hasUpdate: false,
          randomUsed,
          error: translatePythonError(err),
          mode: 'pyodide',
        };
      }
    }

    return this.runLocalPython(code, engine, true);
  }

  /**
   * Simulates multiple gift drops below the bottom of the screen to verify
   * that gift.y resets back above y=0 and gift.x spawns in varying positions.
   */
  probeGiftRespawns(
    code: string,
    count = 16
  ): { sampled: boolean; respawnXs: number[]; didReset: boolean } {
    try {
      const probeEngine = new GameEngine();
      probeEngine.setSilent(true);
      const respawnXs: number[] = [];
      let didReset = true;
      let sampled = false;

      const res = this.runLocalPython(code, probeEngine, false, (stepFn) => {
        const gifts = probeEngine.getSpritesByRole('gift');
        if (gifts.length === 0) return;
        sampled = true;
        for (let i = 0; i < count; i++) {
          probeEngine.setSpritesY('gift', probeEngine.height + 12);
          stepFn(0.016);
          const g = probeEngine.getSpritesByRole('gift')[0];
          if (!g) break;
          if (g.y > 0) {
            didReset = false;
          }
          respawnXs.push(Math.round(g.x));
        }
      });

      if (!res.ok) {
        return { sampled: false, respawnXs: [], didReset: true };
      }
      return { sampled, respawnXs, didReset };
    } catch {
      return { sampled: false, respawnXs: [], didReset: true };
    }
  }

  /**
   * Simulates overlapping player and gift twice in a silent headless engine
   * to verify score growth, popup feedback, catch sound, and that gifts do not cost lives.
   */
  probeGiftOverlapEffects(code: string): {
    sampled: boolean;
    scoreGrew: boolean;
    popupShown: boolean;
    catchSoundPlayed: boolean;
    livesDropped: boolean;
  } {
    try {
      const probeEngine = new GameEngine();
      probeEngine.setSilent(true);
      let sampled = false;
      let scoreGrew = false;
      let popupShown = false;
      let catchSoundPlayed = false;
      let livesDropped = false;

      const res = this.runLocalPython(code, probeEngine, false, (stepFn) => {
        if (!probeEngine.alignSpritesForOverlap('player', 'gift')) return;
        sampled = true;
        // Move hazard safely out of the way so hazard overlap doesn't interfere
        probeEngine.setSpritesY('hazard', -500);
        const startSnap = probeEngine.getSnapshot();
        stepFn(0.016);
        const afterFirst = probeEngine.getSnapshot();
        probeEngine.alignSpritesForOverlap('player', 'gift');
        probeEngine.setSpritesY('hazard', -500);
        stepFn(0.016);
        const afterSecond = probeEngine.getSnapshot();

        scoreGrew = afterFirst.score > startSnap.score && afterSecond.score > afterFirst.score;
        popupShown = afterSecond.popupCalls > 0;
        catchSoundPlayed = probeEngine.getSoundsPlayed().includes('catch');
        livesDropped = afterSecond.lives < startSnap.lives;
      });

      if (!res.ok) {
        return { sampled: false, scoreGrew: false, popupShown: false, catchSoundPlayed: false, livesDropped: false };
      }
      return { sampled, scoreGrew, popupShown, catchSoundPlayed, livesDropped };
    } catch {
      return { sampled: false, scoreGrew: false, popupShown: false, catchSoundPlayed: false, livesDropped: false };
    }
  }

  /**
   * Simulates pressing LEFT and RIGHT virtual keys in a silent headless engine
   * to verify player.x actually moves left and right.
   */
  probeMovementControls(code: string): {
    sampled: boolean;
    movesLeft: boolean;
    movesRight: boolean;
    hasPlayer: boolean;
  } {
    try {
      const probeEngine = new GameEngine();
      probeEngine.setSilent(true);
      let sampled = false;
      let hasPlayer = false;
      let movesLeft = false;
      let movesRight = false;

      const res = this.runLocalPython(code, probeEngine, false, (stepFn) => {
        const player = probeEngine.getSpritesByRole('player')[0];
        if (!player) return;
        hasPlayer = true;
        sampled = true;
        // Place player comfortably in the middle so clamps don't block movement
        player.x = 300;
        const startX = player.x;
        probeEngine.setVirtualKey('LEFT', true);
        probeEngine.setVirtualKey('RIGHT', false);
        stepFn(0.016);
        movesLeft = player.x < startX - 0.5;

        player.x = 300;
        const rightStartX = player.x;
        probeEngine.setVirtualKey('LEFT', false);
        probeEngine.setVirtualKey('RIGHT', true);
        stepFn(0.016);
        movesRight = player.x > rightStartX + 0.5;

        probeEngine.setVirtualKey('LEFT', false);
        probeEngine.setVirtualKey('RIGHT', false);
      });

      if (!res.ok) {
        return { sampled: false, movesLeft: false, movesRight: false, hasPlayer: false };
      }
      return { sampled, movesLeft, movesRight, hasPlayer };
    } catch {
      return { sampled: false, movesLeft: false, movesRight: false, hasPlayer: false };
    }
  }

  /**
   * Simulates overlapping player and hazard (with gift out of the way)
   * to verify lives actually decrease on collision with the hazard.
   */
  probeHazardCollision(code: string): {
    sampled: boolean;
    hasHazard: boolean;
    livesDropped: boolean;
    hudCalled: boolean;
    syntaxOk: boolean;
  } {
    try {
      const probeEngine = new GameEngine();
      probeEngine.setSilent(true);
      let sampled = false;
      let hasHazard = false;
      let livesDropped = false;
      let hudCalled = false;

      const res = this.runLocalPython(code, probeEngine, false, (stepFn) => {
        const hazards = probeEngine.getSpritesByRole('hazard');
        hasHazard = hazards.length > 0;
        // Run one calm step first to observe baseline HUD calls
        probeEngine.setSpritesY('gift', -500);
        probeEngine.setSpritesY('hazard', -500);
        stepFn(0.016);
        hudCalled = probeEngine.getSnapshot().hudCalls > 0;

        if (!hasHazard) return;
        if (!probeEngine.alignSpritesForOverlap('player', 'hazard')) return;
        sampled = true;
        probeEngine.setSpritesY('gift', -500);
        const startLives = probeEngine.getSnapshot().lives;
        stepFn(0.016);
        const after = probeEngine.getSnapshot();
        livesDropped = after.lives < startLives;
        hudCalled = hudCalled || after.hudCalls > 0;
      });

      if (!res.ok) {
        return { sampled: false, hasHazard: false, livesDropped: false, hudCalled: false, syntaxOk: false };
      }
      return { sampled, hasHazard, livesDropped, hudCalled, syntaxOk: true };
    } catch {
      return { sampled: false, hasHazard: false, livesDropped: false, hudCalled: false, syntaxOk: false };
    }
  }

  /**
   * Reliable built-in Python-subset interpreter tailored for NEW YEAR CATCHER curriculum.
   * Supports variables, arithmetic (+=, -=, *=, /=), lists, if/elif/else, for-in loops,
   * def update(dt), global, print(), random.randint(), winter_game.game API, and real
   * SyntaxError / IndentationError / NameError detection with exact line numbers.
   */
  private runLocalPython(
    code: string,
    engine: GameEngine,
    startLoop: boolean,
    onUpdateReady?: (stepFn: (dt: number) => void) => void
  ): RunResult {
    const stdout: string[] = [];
    const randomUsed = code.includes('random');

    // Join multiline bracketed expressions cleanly while keeping original line numbers
    const rawLines = code.replace(/\r\n/g, '\n').split('\n');
    const logicalLines: { lineNo: number; indent: number; text: string }[] = [];

    let acc = '';
    let accLine = 0;
    let accIndent = 0;
    let depth = 0;

    for (let i = 0; i < rawLines.length; i++) {
      const lineNo = i + 1;
      const raw = rawLines[i];
      // Strip comments outside quotes
      const strippedComment = stripComment(raw);
      if (depth === 0) {
        if (!strippedComment.trim()) continue;
        accIndent = raw.match(/^\s*/)?.[0].replace(/\t/g, '    ').length ?? 0;
        accLine = lineNo;
        acc = strippedComment.trim();
      } else {
        acc += ' ' + strippedComment.trim();
      }
      depth += countBracketDelta(strippedComment);
      if (depth < 0) {
        return {
          ok: false,
          stdout,
          hasUpdate: false,
          randomUsed,
          mode: 'local',
          error: translatePythonError(`SyntaxError: unmatched ')' on line ${lineNo}`, lineNo),
        };
      }
      if (depth === 0) {
        logicalLines.push({ lineNo: accLine, indent: accIndent, text: acc });
        acc = '';
      }
    }

    if (depth > 0) {
      return {
        ok: false,
        stdout,
        hasUpdate: false,
        randomUsed,
        mode: 'local',
        error: translatePythonError(`SyntaxError: '(' was never closed on line ${accLine}`, accLine),
      };
    }

    // Build AST blocks
    type Stmt =
      | { kind: 'noop'; lineNo: number }
      | { kind: 'import'; lineNo: number }
      | { kind: 'global'; lineNo: number; names: string[] }
      | { kind: 'def'; lineNo: number; name: string; params: string[]; body: Stmt[] }
      | { kind: 'if'; lineNo: number; branches: { cond: string | null; body: Stmt[] }[] }
      | { kind: 'for'; lineNo: number; varName: string; iterExpr: string; body: Stmt[] }
      | { kind: 'assign'; lineNo: number; target: string; op: string; expr: string }
      | { kind: 'expr'; lineNo: number; expr: string };

    let pos = 0;

    const parseBlock = (expectedIndent: number): Stmt[] => {
      const stmts: Stmt[] = [];
      while (pos < logicalLines.length) {
        const cur = logicalLines[pos];
        if (cur.indent < expectedIndent) break;
        if (cur.indent > expectedIndent) {
          throw new LocalPyError(`IndentationError: unexpected indent on line ${cur.lineNo}`, cur.lineNo);
        }

        const t = cur.text;
        const lineNo = cur.lineNo;

        if (t.startsWith('import ') || t.startsWith('from ')) {
          pos++;
          stmts.push({ kind: 'import', lineNo });
          continue;
        }
        if (t === 'pass') {
          pos++;
          stmts.push({ kind: 'noop', lineNo });
          continue;
        }
        if (t.startsWith('global ')) {
          pos++;
          const names = t
            .slice(7)
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          stmts.push({ kind: 'global', lineNo, names });
          continue;
        }
        if (t.startsWith('def ')) {
          const m = t.match(/^def\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)\s*:$/);
          if (!m) {
            if (!t.endsWith(':')) throw new LocalPyError(`SyntaxError: expected ':' on line ${lineNo}`, lineNo);
            throw new LocalPyError(`SyntaxError: invalid syntax on line ${lineNo}`, lineNo);
          }
          pos++;
          if (pos >= logicalLines.length || logicalLines[pos].indent <= cur.indent) {
            throw new LocalPyError(`IndentationError: expected an indented block after line ${lineNo}`, lineNo + 1);
          }
          const body = parseBlock(logicalLines[pos].indent);
          stmts.push({
            kind: 'def',
            lineNo,
            name: m[1],
            params: m[2]
              .split(',')
              .map((p) => p.trim())
              .filter(Boolean),
            body,
          });
          continue;
        }
        if (t.startsWith('for ')) {
          const m = t.match(/^for\s+([a-zA-Z_]\w*)\s+in\s+(.+):$/);
          if (!m) {
            if (!t.endsWith(':')) throw new LocalPyError(`SyntaxError: expected ':' on line ${lineNo}`, lineNo);
            throw new LocalPyError(`SyntaxError: invalid syntax on line ${lineNo}`, lineNo);
          }
          pos++;
          if (pos >= logicalLines.length || logicalLines[pos].indent <= cur.indent) {
            throw new LocalPyError(`IndentationError: expected an indented block after line ${lineNo}`, lineNo + 1);
          }
          const body = parseBlock(logicalLines[pos].indent);
          stmts.push({ kind: 'for', lineNo, varName: m[1], iterExpr: m[2].trim(), body });
          continue;
        }
        if (t.startsWith('if ')) {
          if (!t.endsWith(':')) throw new LocalPyError(`SyntaxError: expected ':' on line ${lineNo}`, lineNo);
          const branches: { cond: string | null; body: Stmt[] }[] = [];
          const cond = t.slice(3, -1).trim();
          pos++;
          if (pos >= logicalLines.length || logicalLines[pos].indent <= cur.indent) {
            throw new LocalPyError(`IndentationError: expected an indented block after line ${lineNo}`, lineNo + 1);
          }
          branches.push({ cond, body: parseBlock(logicalLines[pos].indent) });

          while (pos < logicalLines.length && logicalLines[pos].indent === cur.indent) {
            const nxt = logicalLines[pos];
            if (nxt.text.startsWith('elif ')) {
              if (!nxt.text.endsWith(':')) throw new LocalPyError(`SyntaxError: expected ':' on line ${nxt.lineNo}`, nxt.lineNo);
              const eCond = nxt.text.slice(5, -1).trim();
              pos++;
              if (pos >= logicalLines.length || logicalLines[pos].indent <= cur.indent) {
                throw new LocalPyError(`IndentationError: expected an indented block after line ${nxt.lineNo}`, nxt.lineNo + 1);
              }
              branches.push({ cond: eCond, body: parseBlock(logicalLines[pos].indent) });
            } else if (nxt.text === 'else:') {
              pos++;
              if (pos >= logicalLines.length || logicalLines[pos].indent <= cur.indent) {
                throw new LocalPyError(`IndentationError: expected an indented block after line ${nxt.lineNo}`, nxt.lineNo + 1);
              }
              branches.push({ cond: null, body: parseBlock(logicalLines[pos].indent) });
              break;
            } else {
              break;
            }
          }
          stmts.push({ kind: 'if', lineNo, branches });
          continue;
        }

        // Assignment check (outside parens/brackets/quotes)
        const assignMatch = matchAssignment(t);
        if (assignMatch) {
          pos++;
          stmts.push({
            kind: 'assign',
            lineNo,
            target: assignMatch.target,
            op: assignMatch.op,
            expr: assignMatch.expr,
          });
          continue;
        }

        pos++;
        stmts.push({ kind: 'expr', lineNo, expr: t });
      }
      return stmts;
    };

    const gameProxy = {
      width: engine.width,
      height: engine.height,
      create_sprite: (role: string, x = 300, y = 200, width?: number, height?: number) =>
        engine.createSprite(String(role), Number(x), Number(y), width, height),
      key_down: (key: string) => engine.keyDown(String(key)),
      overlaps: (a: GameSprite, b: GameSprite) => engine.overlaps(a, b),
      remove: (s: GameSprite | string) => engine.removeSprite(s),
      set_hud: (score?: number, lives?: number, combo?: number) => engine.setHud(score, lives, combo),
      popup: (text: string, x?: number, y?: number, color?: string) => engine.popup(String(text), x, y, color),
      shake: (intensity?: number, duration?: number) => engine.shake(intensity, duration),
      play_sound: (kind: string) => engine.playSound(String(kind)),
      is_invulnerable: () => engine.isInvulnerable(),
      show_message: (msg: string) => engine.showMessage(String(msg)),
      end: (msg?: string) => engine.endGame(msg ? String(msg) : 'Игра окончена!'),
      win: (msg?: string) => engine.winGame(msg ? String(msg) : 'Победа! Молодец!'),
    };

    const randomProxy = {
      randint: (a: number, b: number) => Math.floor(Math.random() * (b - a + 1)) + Math.ceil(a),
      random: () => Math.random(),
      choice: <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)],
    };

    const globalScope: Record<string, unknown> = {
      game: gameProxy,
      random: randomProxy,
      True: true,
      False: false,
      None: null,
      print: (...args: unknown[]) => {
        stdout.push(args.map((a) => (a === null || a === undefined ? 'None' : String(a))).join(' '));
      },
      len: (x: unknown) => (Array.isArray(x) || typeof x === 'string' ? x.length : 0),
      int: (x: unknown) => Math.trunc(Number(x)),
      float: (x: unknown) => Number(x),
      str: (x: unknown) => String(x),
      abs: (x: unknown) => Math.abs(Number(x)),
      min: (...args: number[]) => Math.min(...args),
      max: (...args: number[]) => Math.max(...args),
      range: (a: number, b?: number) => {
        const start = b === undefined ? 0 : a;
        const end = b === undefined ? a : b;
        const out: number[] = [];
        for (let i = start; i < end && out.length < 500; i++) out.push(i);
        return out;
      },
    };

    const funcs = new Map<string, { params: string[]; body: Stmt[] }>();
    let stepGuard = 0;

    const evalExpr = (rawExpr: string, locals: Record<string, unknown>, globalsSet: Set<string>, lineNo: number): unknown => {
      stepGuard++;
      if (stepGuard > 15000) {
        throw new LocalPyError('TimeoutError: Бесконечный цикл — достигнут лимит шагов', lineNo);
      }
      const trimmed = rawExpr.trim();
      if (trimmed === '') return null;

      // Safe recursive-descent / JS expression compiler for Python expressions
      const jsExpr = compilePyExpr(trimmed);
      const getVar = (name: string) => {
        if (!globalsSet.has(name) && name in locals) return locals[name];
        if (name in globalScope) return globalScope[name];
        throw new LocalPyError(`NameError: name '${name}' is not defined`, lineNo);
      };

      const callHelper = (fn: unknown, args: unknown[], kwargs: Record<string, unknown>) => {
        if (fn === gameProxy.create_sprite) {
          const role = kwargs.role ?? args[0];
          const x = kwargs.x ?? args[1] ?? 300;
          const y = kwargs.y ?? args[2] ?? 200;
          const w = kwargs.width ?? args[3];
          const h = kwargs.height ?? args[4];
          return gameProxy.create_sprite(String(role), Number(x), Number(y), w !== undefined ? Number(w) : undefined, h !== undefined ? Number(h) : undefined);
        }
        if (fn === gameProxy.set_hud) {
          const sc = kwargs.score ?? args[0];
          const lv = kwargs.lives ?? args[1];
          const cb = kwargs.combo ?? args[2];
          return gameProxy.set_hud(
            sc !== undefined ? Number(sc) : undefined,
            lv !== undefined ? Number(lv) : undefined,
            cb !== undefined ? Number(cb) : undefined
          );
        }
        if (fn === gameProxy.popup) {
          const txt = kwargs.text ?? args[0] ?? '';
          const x = kwargs.x ?? args[1];
          const y = kwargs.y ?? args[2];
          const color = kwargs.color ?? args[3];
          return gameProxy.popup(
            String(txt),
            x !== undefined ? Number(x) : undefined,
            y !== undefined ? Number(y) : undefined,
            color !== undefined ? String(color) : undefined
          );
        }
        if (typeof fn === 'function') {
          return (fn as (...a: unknown[]) => unknown)(...args);
        }
        throw new LocalPyError(`TypeError: object is not callable`, lineNo);
      };

      try {
        const compiled = new Function('_g', '_c', `return (${jsExpr});`);
        return compiled(getVar, callHelper);
      } catch (e) {
        if (e instanceof LocalPyError) throw e;
        throw new LocalPyError(e instanceof Error ? e.message : String(e), lineNo);
      }
    };

    const execStmts = (stmts: Stmt[], locals: Record<string, unknown>, isGlobal: boolean, globalsSet: Set<string>) => {
      for (const s of stmts) {
        stepGuard++;
        if (stepGuard > 15000) {
          throw new LocalPyError('TimeoutError: Бесконечный цикл — достигнут лимит шагов', s.lineNo);
        }
        if (s.kind === 'noop' || s.kind === 'import') continue;
        if (s.kind === 'global') {
          for (const n of s.names) globalsSet.add(n);
          continue;
        }
        if (s.kind === 'def') {
          funcs.set(s.name, { params: s.params, body: s.body });
          globalScope[s.name] = (...args: unknown[]) => {
            const fnLocals: Record<string, unknown> = {};
            const fnGlobals = new Set<string>();
            s.params.forEach((p, idx) => {
              fnLocals[p] = args[idx];
            });
            execStmts(s.body, fnLocals, false, fnGlobals);
          };
          continue;
        }
        if (s.kind === 'if') {
          for (const br of s.branches) {
            if (br.cond === null || Boolean(evalExpr(br.cond, locals, globalsSet, s.lineNo))) {
              execStmts(br.body, locals, isGlobal, globalsSet);
              break;
            }
          }
          continue;
        }
        if (s.kind === 'for') {
          const iterable = evalExpr(s.iterExpr, locals, globalsSet, s.lineNo);
          if (!Array.isArray(iterable)) {
            throw new LocalPyError(`TypeError: object is not iterable on line ${s.lineNo}`, s.lineNo);
          }
          for (const item of iterable) {
            if (isGlobal || globalsSet.has(s.varName)) globalScope[s.varName] = item;
            else locals[s.varName] = item;
            execStmts(s.body, locals, isGlobal, globalsSet);
          }
          continue;
        }
        if (s.kind === 'assign') {
          const val = evalExpr(s.expr, locals, globalsSet, s.lineNo);
          const dotIdx = s.target.indexOf('.');
          if (dotIdx > 0) {
            const objName = s.target.slice(0, dotIdx).trim();
            const prop = s.target.slice(dotIdx + 1).trim();
            const obj = evalExpr(objName, locals, globalsSet, s.lineNo) as Record<string, unknown>;
            if (!obj || typeof obj !== 'object') {
              throw new LocalPyError(`AttributeError: cannot set '${prop}' on line ${s.lineNo}`, s.lineNo);
            }
            const cur = Number(obj[prop] ?? 0);
            const next = applyOp(cur, s.op, val);
            obj[prop] = next;
          } else {
            const name = s.target.trim();
            const scope = isGlobal || globalsSet.has(name) ? globalScope : locals;
            if (s.op === '=') {
              scope[name] = val;
            } else {
              if (!(name in scope)) {
                if (!isGlobal && name in globalScope && !globalsSet.has(name)) {
                  throw new LocalPyError(`UnboundLocalError: local variable '${name}' referenced before assignment`, s.lineNo);
                }
                throw new LocalPyError(`NameError: name '${name}' is not defined`, s.lineNo);
              }
              scope[name] = applyOp(scope[name], s.op, val);
            }
          }
          continue;
        }
        if (s.kind === 'expr') {
          evalExpr(s.expr, locals, globalsSet, s.lineNo);
        }
      }
    };

    try {
      const topStmts = parseBlock(0);
      execStmts(topStmts, globalScope, true, new Set());
      const updateDef = funcs.get('update');
      const hasUpdate = Boolean(updateDef);

      const stepFn = (dt: number) => {
        stepGuard = 0;
        const fnLocals: Record<string, unknown> = { dt };
        const fnGlobals = new Set<string>();
        execStmts(updateDef!.body, fnLocals, false, fnGlobals);
        engine.syncScoreLives(
          typeof globalScope.score === 'number' ? globalScope.score : undefined,
          typeof globalScope.lives === 'number' ? globalScope.lives : undefined
        );
      };

      if (updateDef && onUpdateReady) {
        onUpdateReady(stepFn);
      }

      if (startLoop && updateDef) {
        engine.setOnForceZeroLives(() => {
          globalScope.lives = 0;
        });
        engine.setOnForceScoreTarget(() => {
          const goal = typeof globalScope.target === 'number' && !Number.isNaN(globalScope.target)
            ? globalScope.target
            : 50;
          globalScope.score = goal;
          engine.syncScoreLives(goal, undefined);
        });
        engine.startLoop(stepFn);
      } else if (startLoop) {
        engine.render();
      }

      return {
        ok: true,
        stdout,
        hasUpdate,
        randomUsed,
        mode: 'local',
      };
    } catch (err) {
      const line = err instanceof LocalPyError ? err.lineNo : undefined;
      return {
        ok: false,
        stdout,
        hasUpdate: false,
        randomUsed,
        mode: 'local',
        error: translatePythonError(err, line),
      };
    }
  }
}

class LocalPyError extends Error {
  constructor(message: string, public lineNo: number) {
    super(message);
  }
}

function stripComment(line: string): string {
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
}

function countBracketDelta(line: string): number {
  let delta = 0;
  let quote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = null;
    } else {
      if (ch === '"' || ch === "'") quote = ch;
      else if (ch === '(' || ch === '[') delta++;
      else if (ch === ')' || ch === ']') delta--;
    }
  }
  return delta;
}

function matchAssignment(text: string): { target: string; op: string; expr: string } | null {
  let quote: string | null = null;
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(' || ch === '[') {
      depth++;
      continue;
    }
    if (ch === ')' || ch === ']') {
      depth--;
      continue;
    }
    if (depth > 0) continue;

    const two = text.slice(i, i + 2);
    if (two === '+=' || two === '-=' || two === '*=' || two === '/=') {
      return { target: text.slice(0, i).trim(), op: two, expr: text.slice(i + 2).trim() };
    }
    if (ch === '=' && text[i + 1] !== '=' && text[i - 1] !== '!' && text[i - 1] !== '<' && text[i - 1] !== '>') {
      return { target: text.slice(0, i).trim(), op: '=', expr: text.slice(i + 1).trim() };
    }
  }
  return null;
}

function applyOp(left: unknown, op: string, right: unknown): unknown {
  if (op === '=') return right;
  if (op === '+=') {
    if (typeof left === 'string' || typeof right === 'string') return String(left) + String(right);
    return Number(left) + Number(right);
  }
  if (op === '-=') return Number(left) - Number(right);
  if (op === '*=') return Number(left) * Number(right);
  if (op === '/=') {
    if (Number(right) === 0) throw new Error('ZeroDivisionError: division by zero');
    return Number(left) / Number(right);
  }
  return right;
}

/**
 * Compiles a Python expression into a safe JS expression using `_g("var")` lookups
 * and `_c(fn, [args], {kwargs})` calls so Python kwargs like `x=310, y=410` work cleanly.
 */
function compilePyExpr(expr: string): string {
  // Handle simple top-level boolean keywords outside quotes
  let out = '';
  let i = 0;
  const n = expr.length;

  while (i < n) {
    const ch = expr[i];
    // Strings
    if (ch === '"' || ch === "'") {
      const q = ch;
      let str = q;
      i++;
      while (i < n) {
        str += expr[i];
        if (expr[i] === '\\' && i + 1 < n) {
          i++;
          str += expr[i];
        } else if (expr[i] === q) {
          i++;
          break;
        }
        i++;
      }
      out += str;
      continue;
    }

    // Identifiers and calls
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < n && /[a-zA-Z0-9_]/.test(expr[i])) {
        id += expr[i++];
      }
      if (id === 'and') {
        out += '&&';
        continue;
      }
      if (id === 'or') {
        out += '||';
        continue;
      }
      if (id === 'not') {
        out += '!';
        continue;
      }
      if (id === 'True') {
        out += 'true';
        continue;
      }
      if (id === 'False') {
        out += 'false';
        continue;
      }
      if (id === 'None') {
        out += 'null';
        continue;
      }

      // Check property access chain: obj.prop.method(...)
      let fullExpr = `_g(${JSON.stringify(id)})`;
      while (i < n && expr[i] === '.') {
        i++;
        let prop = '';
        while (i < n && /[a-zA-Z0-9_]/.test(expr[i])) {
          prop += expr[i++];
        }
        if (prop === 'append' && expr[i] === '(') {
          prop = 'push';
        }
        fullExpr += `.${prop}`;
      }

      // Skip spaces before '('
      let j = i;
      while (j < n && expr[j] === ' ') j++;

      if (expr[j] === '(') {
        // Parse call arguments separating positional args and keyword args
        const { content, endIdx } = readBalanced(expr, j);
        const parts = splitTopLevel(content, ',');
        const posArgs: string[] = [];
        const kwArgs: string[] = [];
        for (const p of parts) {
          const pt = p.trim();
          if (!pt) continue;
          const kw = pt.match(/^([a-zA-Z_]\w*)\s*=\s*([^=].*)$/);
          if (kw) {
            kwArgs.push(`${JSON.stringify(kw[1])}: (${compilePyExpr(kw[2])})`);
          } else {
            posArgs.push(`(${compilePyExpr(pt)})`);
          }
        }
        i = endIdx + 1;
        // Direct JS method call for array.push
        if (fullExpr.endsWith('.push')) {
          out += `${fullExpr}(${posArgs.join(',')})`;
        } else {
          out += `_c(${fullExpr}, [${posArgs.join(',')}], {${kwArgs.join(',')}})`;
        }
        continue;
      }

      out += fullExpr;
      continue;
    }

    // List literals
    if (ch === '[') {
      const { content, endIdx } = readBalanced(expr, i);
      const parts = splitTopLevel(content, ',').map((p) => p.trim()).filter(Boolean);
      out += `[${parts.map((p) => compilePyExpr(p)).join(', ')}]`;
      i = endIdx + 1;
      continue;
    }

    // Parenthesized sub-expression
    if (ch === '(') {
      const { content, endIdx } = readBalanced(expr, i);
      out += `(${compilePyExpr(content)})`;
      i = endIdx + 1;
      continue;
    }

    out += ch;
    i++;
  }

  return out;
}

function readBalanced(str: string, start: number): { content: string; endIdx: number } {
  const open = str[start];
  const close = open === '(' ? ')' : ']';
  let depth = 0;
  let quote: string | null = null;
  for (let i = start; i < str.length; i++) {
    const ch = str[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) {
        return { content: str.slice(start + 1, i), endIdx: i };
      }
    }
  }
  throw new LocalPyError(`SyntaxError: '${open}' was never closed`, 1);
}

function splitTopLevel(str: string, sep: string): string[] {
  const res: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let start = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (ch === sep && depth === 0) {
      res.push(str.slice(start, i));
      start = i + 1;
    }
  }
  res.push(str.slice(start));
  return res;
}

export const sharedPythonRuntime = new PythonRuntime();
