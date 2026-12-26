import React, { useEffect, useRef } from 'react';
import { EditorState, Compartment, StateField, StateEffect, Range } from '@codemirror/state';
import {
  EditorView,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  Decoration,
  DecorationSet,
  WidgetType,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { python } from '@codemirror/lang-python';
import { HighlightStyle, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';

export interface WriteSlotConfig {
  marker: string;
  prompt: string;
  fallbackAfter?: string;
  defaultIndent?: string;
}

const setErrorLineEffect = StateEffect.define<number | null>();
const setWriteSlotEffect = StateEffect.define<WriteSlotConfig | null>();
const setGhostHintEffect = StateEffect.define<{
  text: string;
  marker: string;
  fallbackAfter?: string;
  defaultIndent?: string;
  onFinished?: () => void;
} | null>();

const errorLineDecoration = Decoration.line({
  class: 'cm-nyc-error-line',
});

const writeZoneLineDecoration = Decoration.line({
  class: 'cm-nyc-write-zone',
});

const writeZoneFirstLineDecoration = Decoration.line({
  class: 'cm-nyc-write-zone cm-nyc-write-zone-first',
});

const errorLineField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decos, tr) {
    for (const e of tr.effects) {
      if (e.is(setErrorLineEffect)) {
        if (e.value === null || e.value < 1 || e.value > tr.state.doc.lines) {
          return Decoration.none;
        }
        const line = tr.state.doc.line(e.value);
        return Decoration.set([errorLineDecoration.range(line.from)]);
      }
    }
    return decos.map(tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});

interface WriteZoneInfo {
  startLineNo: number;
  endLineNo: number;
  promptLineNo: number;
  indent: string;
}

const SECTION_STOP_PATTERNS = [
  '# Удерживаем',
  '# Пропуск',
  '# Передай',
  'if player.x < 0',
  'if gift.y >',
  'gift.y = -40',
  'hazard.y = -',
  'bonus.y = -',
  'if hazard.y >',
  'if bonus.y >',
  'game.set_hud',
  'if lives <=',
  ']',
];

function findWriteZone(
  state: EditorState,
  marker: string,
  fallbackAfter?: string,
  defaultIndent = '    '
): WriteZoneInfo | null {
  const doc = state.doc;
  let anchorIdx = -1;
  let indent = defaultIndent;

  for (let i = 1; i <= doc.lines; i++) {
    const line = doc.line(i);
    if (line.text.includes(marker)) {
      indent = line.text.match(/^ */)?.[0] ?? defaultIndent;
      let lastCommentIdx = i;
      while (
        lastCommentIdx + 1 <= doc.lines &&
        doc.line(lastCommentIdx + 1).text.trim().startsWith('#')
      ) {
        lastCommentIdx += 1;
      }
      anchorIdx = lastCommentIdx;
      break;
    }
  }

  if (anchorIdx === -1 && fallbackAfter) {
    for (let i = 1; i <= doc.lines; i++) {
      if (doc.line(i).text.includes(fallbackAfter)) {
        anchorIdx = i;
        indent = defaultIndent;
        break;
      }
    }
  }

  if (anchorIdx === -1) return null;

  const startLineNo = Math.min(doc.lines, anchorIdx + 1);
  let endLineNo = startLineNo;

  for (let k = startLineNo; k <= Math.min(doc.lines, startLineNo + 5); k++) {
    const text = doc.line(k).text;
    const trimmed = text.trim();
    if (
      k > startLineNo &&
      (trimmed.startsWith('#') || SECTION_STOP_PATTERNS.some((p) => trimmed.startsWith(p)))
    ) {
      break;
    }
    if (
      k === startLineNo &&
      (trimmed.startsWith('#') || SECTION_STOP_PATTERNS.some((p) => trimmed.startsWith(p)))
    ) {
      // No blank line yet after anchor
      endLineNo = startLineNo;
      break;
    }
    endLineNo = k;
  }

  let promptLineNo = startLineNo;
  for (let k = startLineNo; k <= endLineNo; k++) {
    if (doc.line(k).text.trim().length === 0) {
      promptLineNo = k;
      break;
    }
  }

  return { startLineNo, endLineNo, promptLineNo, indent };
}

class WritePromptWidget extends WidgetType {
  constructor(
    readonly promptText: string,
    readonly isInlineSuffix: boolean
  ) {
    super();
  }

  eq(other: WritePromptWidget) {
    return other.promptText === this.promptText && other.isInlineSuffix === this.isInlineSuffix;
  }

  toDOM() {
    const span = document.createElement('span');
    span.className = this.isInlineSuffix ? 'cm-nyc-write-prompt-suffix' : 'cm-nyc-write-prompt';
    span.setAttribute('aria-hidden', 'true');
    span.textContent = this.promptText;
    return span;
  }

  ignoreEvent() {
    return true;
  }
}

const writeSlotConfigField = StateField.define<WriteSlotConfig | null>({
  create() {
    return null;
  },
  update(val, tr) {
    for (const e of tr.effects) {
      if (e.is(setWriteSlotEffect)) {
        return e.value;
      }
    }
    return val;
  },
});

class GhostHintWidget extends WidgetType {
  private timerId: number | null = null;

  constructor(
    readonly fullText: string,
    readonly onFinished?: () => void
  ) {
    super();
  }

  eq(other: GhostHintWidget) {
    return other.fullText === this.fullText;
  }

  toDOM() {
    const wrap = document.createElement('span');
    wrap.className = 'cm-nyc-ghost-hint';
    wrap.setAttribute('aria-hidden', 'true');

    const textNode = document.createTextNode('');
    const caret = document.createElement('span');
    caret.className = 'cm-nyc-ghost-caret';
    caret.textContent = '|';

    wrap.appendChild(textNode);
    wrap.appendChild(caret);

    const text = this.fullText;
    let len = 0;
    let phase: 'typing' | 'holding' | 'erasing' | 'done' = 'typing';

    const step = () => {
      if (phase === 'typing') {
        len += 1;
        textNode.textContent = text.slice(0, len);
        if (len >= text.length) {
          phase = 'holding';
          this.timerId = window.setTimeout(step, 2400);
        } else {
          const ch = text[len - 1];
          const delay = ch === ' ' ? 16 : ch === '\n' ? 120 : 42;
          this.timerId = window.setTimeout(step, delay);
        }
      } else if (phase === 'holding') {
        phase = 'erasing';
        this.timerId = window.setTimeout(step, 24);
      } else if (phase === 'erasing') {
        len = Math.max(0, len - 1);
        textNode.textContent = text.slice(0, len);
        if (len <= 0) {
          phase = 'done';
          caret.remove();
          this.onFinished?.();
        } else {
          const ch = text[len];
          const delay = ch === ' ' ? 10 : 20;
          this.timerId = window.setTimeout(step, delay);
        }
      }
    };

    this.timerId = window.setTimeout(step, 60);
    return wrap;
  }

  destroy() {
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  ignoreEvent() {
    return true;
  }
}

function findGhostAnchor(
  state: EditorState,
  marker: string,
  fallbackAfter?: string,
  defaultIndent = '    '
): { pos: number; prefix: string } {
  const zone = findWriteZone(state, marker, fallbackAfter, defaultIndent);
  if (zone) {
    const promptLine = state.doc.line(zone.promptLineNo);
    if (promptLine.text.trim().length === 0) {
      return {
        pos: promptLine.to,
        prefix: promptLine.text.length === 0 ? zone.indent : '',
      };
    }
    const anchorLine = state.doc.line(Math.max(1, zone.startLineNo - 1));
    return {
      pos: anchorLine.to,
      prefix: `\n${zone.indent}`,
    };
  }
  const head = state.selection.main.head;
  const line = state.doc.lineAt(head);
  return {
    pos: line.to,
    prefix:
      line.text.trim().length === 0 && line.text.length === 0
        ? defaultIndent
        : line.text.length > 0
        ? `\n${defaultIndent}`
        : '',
  };
}

const ghostHintField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decos, tr) {
    let next = tr.docChanged || Boolean(tr.selection) ? Decoration.none : decos;
    for (const e of tr.effects) {
      if (e.is(setGhostHintEffect)) {
        if (!e.value || !e.value.text.trim()) {
          return Decoration.none;
        }
        const { pos, prefix } = findGhostAnchor(
          tr.state,
          e.value.marker,
          e.value.fallbackAfter,
          e.value.defaultIndent
        );
        const widget = Decoration.widget({
          widget: new GhostHintWidget(`${prefix}${e.value.text}`, e.value.onFinished),
          side: 1,
        });
        return Decoration.set([widget.range(pos)]);
      }
    }
    return next;
  },
  provide: (f) => EditorView.decorations.from(f),
});

function buildWriteSlotDecorations(state: EditorState): DecorationSet {
  const config = state.field(writeSlotConfigField);
  if (!config) return Decoration.none;

  const zone = findWriteZone(state, config.marker, config.fallbackAfter, config.defaultIndent);
  if (!zone) return Decoration.none;

  const ranges: Range<Decoration>[] = [];
  for (let ln = zone.startLineNo; ln <= zone.endLineNo; ln++) {
    const line = state.doc.line(ln);
    const deco = ln === zone.startLineNo ? writeZoneFirstLineDecoration : writeZoneLineDecoration;
    ranges.push(deco.range(line.from));
  }

  const ghostActive = state.field(ghostHintField).size > 0;
  const cursorLineNo = state.doc.lineAt(state.selection.main.head).number;
  const cursorInZone = cursorLineNo >= zone.startLineNo && cursorLineNo <= zone.endLineNo;

  // Hide the inline prompt as soon as the student puts their cursor in the target zone
  if (!cursorInZone && !ghostActive) {
    const promptLine = state.doc.line(zone.promptLineNo);
    const trimmed = promptLine.text.trim();
    if (trimmed.length === 0) {
      const pad = promptLine.text.length === 0 ? zone.indent : '';
      ranges.push(
        Decoration.widget({
          widget: new WritePromptWidget(`${pad}▸ ${config.prompt}`, false),
          side: 1,
        }).range(promptLine.to)
      );
    } else if (trimmed.includes('= 200')) {
      ranges.push(
        Decoration.widget({
          widget: new WritePromptWidget(`   ← ${config.prompt}`, true),
          side: 1,
        }).range(promptLine.to)
      );
    }
  }

  return Decoration.set(ranges, true);
}

const writeSlotDecorationsField = StateField.define<DecorationSet>({
  create(state) {
    return buildWriteSlotDecorations(state);
  },
  update(_decos, tr) {
    return buildWriteSlotDecorations(tr.state);
  },
  provide: (f) => EditorView.decorations.from(f),
});

const winterHighlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword], color: '#03767A', fontWeight: '600' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: '#1F5F8B', fontWeight: '600' },
  { tag: [tags.string], color: '#1E8261' },
  { tag: [tags.number], color: '#A36B00' },
  { tag: [tags.bool, tags.null], color: '#B83A3A', fontWeight: '600' },
  { tag: [tags.comment], color: '#7D909D', fontStyle: 'italic' },
  { tag: [tags.operator, tags.punctuation], color: '#455966' },
  { tag: [tags.variableName], color: '#26313B' },
]);

const winterTheme = EditorView.theme({
  '&': {
    fontSize: '15.5px',
    fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
    backgroundColor: '#FFFFFF',
    color: '#26313B',
    height: '100%',
  },
  '.cm-scroller': {
    overflow: 'auto',
    lineHeight: '1.65',
    padding: '10px 0',
  },
  '.cm-content': {
    padding: '0 12px 0 0',
    minHeight: '100%',
  },
  '.cm-gutters': {
    backgroundColor: '#F4F8FB',
    color: '#7A8C98',
    borderRight: '1px solid #E5EDF2',
    paddingRight: '6px',
    minWidth: '40px',
  },
  '.cm-lineNumbers .cm-gutterElement': {
    padding: '0 8px 0 10px',
    fontSize: '13.5px',
    fontVariantNumeric: 'tabular-nums',
  },
  '.cm-line': {
    padding: '0 10px 0 9px',
  },
  '.cm-activeLine': {
    backgroundColor: 'rgba(6, 184, 190, 0.06)',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'rgba(6, 184, 190, 0.12)',
    color: '#03767A',
    fontWeight: '600',
  },
  '.cm-nyc-write-zone': {
    backgroundColor: 'rgba(6, 184, 190, 0.10)',
    borderLeft: '3px solid #04898E',
    paddingLeft: '6px !important',
  },
  '.cm-nyc-write-zone-first': {
    borderTopLeftRadius: '4px',
  },
  '.cm-nyc-write-prompt': {
    color: '#027377',
    opacity: '0.88',
    fontStyle: 'italic',
    whiteSpace: 'pre-wrap',
    pointerEvents: 'none',
    userSelect: 'none',
  },
  '.cm-nyc-write-prompt-suffix': {
    color: '#027377',
    opacity: '0.85',
    fontStyle: 'italic',
    fontSize: '13.5px',
    whiteSpace: 'pre-wrap',
    pointerEvents: 'none',
    userSelect: 'none',
  },
  '.cm-nyc-error-line': {
    backgroundColor: 'rgba(230, 108, 108, 0.18) !important',
    borderRadius: '4px',
  },
  '.cm-nyc-ghost-hint': {
    color: '#6E889C',
    opacity: '0.92',
    fontStyle: 'italic',
    whiteSpace: 'pre',
    pointerEvents: 'none',
    userSelect: 'none',
  },
  '.cm-nyc-ghost-caret': {
    color: '#04898E',
    fontStyle: 'normal',
    fontWeight: '700',
    marginLeft: '1px',
    animation: 'ghost-caret-blink 0.8s steps(2, start) infinite',
  },
  '.cm-cursor': {
    borderLeftColor: '#04898E',
    borderLeftWidth: '2px',
  },
  '&.cm-focused': {
    outline: 'none',
  },
});

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  errorLine?: number | null;
  readOnly?: boolean;
  minHeight?: string;
  lineNumberOffset?: number;
  borderless?: boolean;
  ghostHint?: string | null;
  ghostTargetMarker?: string;
  ghostIdleMs?: number;
  writeSlot?: WriteSlotConfig | null;
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  value,
  onChange,
  errorLine = null,
  readOnly = false,
  minHeight = '320px',
  lineNumberOffset = 0,
  borderless = false,
  ghostHint = null,
  ghostTargetMarker = '# ТВОЙ ШАГ',
  ghostIdleMs = 10000,
  writeSlot = null,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const readOnlyComp = useRef(new Compartment());
  const ghostHintRef = useRef<string | null>(ghostHint);
  const ghostMarkerRef = useRef<string>(ghostTargetMarker);
  const ghostIdleMsRef = useRef<number>(ghostIdleMs);
  const writeSlotRef = useRef<WriteSlotConfig | null>(writeSlot);
  const ghostTimerRef = useRef<number | null>(null);

  onChangeRef.current = onChange;
  ghostHintRef.current = ghostHint;
  ghostMarkerRef.current = ghostTargetMarker;
  ghostIdleMsRef.current = ghostIdleMs;
  writeSlotRef.current = writeSlot;

  const scheduleGhostHint = (view: EditorView) => {
    if (ghostTimerRef.current !== null) {
      window.clearTimeout(ghostTimerRef.current);
      ghostTimerRef.current = null;
    }
    if (!ghostHintRef.current) return;

    ghostTimerRef.current = window.setTimeout(() => {
      if (!viewRef.current || !ghostHintRef.current) return;
      const currentView = viewRef.current;
      currentView.dispatch({
        effects: setGhostHintEffect.of({
          text: ghostHintRef.current,
          marker: ghostMarkerRef.current,
          fallbackAfter: writeSlotRef.current?.fallbackAfter,
          defaultIndent: writeSlotRef.current?.defaultIndent,
          onFinished: () => {
            if (!viewRef.current) return;
            window.setTimeout(() => {
              if (!viewRef.current) return;
              viewRef.current.dispatch({
                effects: setGhostHintEffect.of(null),
              });
              scheduleGhostHint(viewRef.current);
            }, 0);
          },
        }),
      });
    }, ghostIdleMsRef.current);
  };

  useEffect(() => {
    if (!containerRef.current) return;

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers({
          formatNumber: (lineNo) => String(lineNo + lineNumberOffset),
        }),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        history(),
        python(),
        indentUnit.of('    '),
        syntaxHighlighting(winterHighlight),
        winterTheme,
        writeSlotConfigField,
        errorLineField,
        ghostHintField,
        writeSlotDecorationsField,
        readOnlyComp.current.of(EditorState.readOnly.of(readOnly)),
        keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
          if (update.docChanged || update.selectionSet || update.focusChanged) {
            scheduleGhostHint(update.view);
          }
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: containerRef.current,
    });
    if (writeSlot) {
      view.dispatch({ effects: setWriteSlotEffect.of(writeSlot) });
    }
    viewRef.current = view;
    scheduleGhostHint(view);

    return () => {
      if (ghostTimerRef.current !== null) {
        window.clearTimeout(ghostTimerRef.current);
        ghostTimerRef.current = null;
      }
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  // Sync external value changes (e.g. task switch or reset)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
        effects: setGhostHintEffect.of(null),
      });
      scheduleGhostHint(view);
    }
  }, [value]);

  // Sync writeSlot config
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: setWriteSlotEffect.of(writeSlot ?? null),
    });
  }, [writeSlot]);

  // Reset / hide ghost timer when ghostHint prop changes (e.g. task changed or completed)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: setGhostHintEffect.of(null),
    });
    scheduleGhostHint(view);
  }, [ghostHint, ghostTargetMarker]);

  // Sync error line highlight
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: setErrorLineEffect.of(errorLine ?? null),
    });
  }, [errorLine]);

  // Sync readOnly
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: readOnlyComp.current.reconfigure(EditorState.readOnly.of(readOnly)),
    });
  }, [readOnly]);

  return (
    <div
      ref={containerRef}
      style={{ minHeight }}
      className={`w-full h-full overflow-hidden bg-white ${
        borderless ? '' : 'rounded-xl border border-[#D5E0E8]'
      }`}
    />
  );
};
