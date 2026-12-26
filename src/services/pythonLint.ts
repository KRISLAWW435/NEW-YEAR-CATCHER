export interface PreRunWarning {
  line: number;
  title: string;
  tip: string;
  kind: 'colon' | 'indent' | 'equals' | 'cyrillic' | 'global' | 'quote';
}

const CYRILLIC_LOOKALIKES = /[аАеЕоОсСрРхХуУкКмМтТвВ]/;

function stripStringsAndComments(line: string): string {
  let out = '';
  let quote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === '\\') {
        i++;
      } else if (ch === quote) {
        quote = null;
        out += '""';
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '#') break;
    out += ch;
  }
  return out;
}

/**
 * Quiet static checker that spots the 5 most common beginner Python mistakes
 * while students type — BEFORE they even press "Запустить код".
 */
export function lintPythonBeforeRun(code: string): PreRunWarning[] {
  const warnings: PreRunWarning[] = [];
  const lines = code.replace(/\r\n/g, '\n').split('\n');

  let insideUpdate = false;
  let updateIndent = 0;
  let declaredGlobals = new Set<string>();
  const topLevelVars = new Set<string>();

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const indent = raw.match(/^\s*/)?.[0].replace(/\t/g, '    ').length ?? 0;

    // Smart/Russian quotes anywhere outside comments
    const withoutComment = raw.split('#')[0];
    if (/[«»“”]/.test(withoutComment)) {
      warnings.push({
        line: lineNo,
        kind: 'quote',
        title: `Строка ${lineNo}: русские кавычки вместо английских`,
        tip: 'Замени « » или “ ” на обычные двойные кавычки " ".',
      });
    }

    const codeOnly = stripStringsAndComments(raw);
    const codeTrim = codeOnly.trim();
    if (!codeTrim) continue;

    // Cyrillic lookalikes in identifiers/keywords
    if (CYRILLIC_LOOKALIKES.test(codeTrim)) {
      warnings.push({
        line: lineNo,
        kind: 'cyrillic',
        title: `Строка ${lineNo}: русская буква в коде`,
        tip: 'Вне кавычек имена переменных (score, lives, player, x) должны быть на английской раскладке.',
      });
    }

    // Track top-level assigned variables
    if (indent === 0) {
      const m = codeTrim.match(/^([a-zA-Z_]\w*)\s*=/);
      if (m && !codeTrim.startsWith('def ') && !codeTrim.startsWith('if ')) {
        topLevelVars.add(m[1]);
      }
    }

    // Track def update(dt) scope for global checks
    if (/^def\s+update\s*\(/.test(codeTrim)) {
      insideUpdate = true;
      updateIndent = indent;
      declaredGlobals = new Set<string>();
    } else if (insideUpdate && indent <= updateIndent) {
      insideUpdate = false;
    }

    if (insideUpdate && codeTrim.startsWith('global ')) {
      codeTrim
        .slice(7)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((n) => declaredGlobals.add(n));
    }

    if (insideUpdate && indent > updateIndent) {
      const mod = codeTrim.match(/^([a-zA-Z_]\w*)\s*(\+=|-=|\*=|\/=)/);
      if (mod) {
        const varName = mod[1];
        if (topLevelVars.has(varName) && !declaredGlobals.has(varName)) {
          warnings.push({
            line: lineNo,
            kind: 'global',
            title: `Строка ${lineNo}: переменная «${varName}» не указана в global`,
            tip: `Добавь «${varName}» в строку global ... в начале функции update(dt).`,
          });
        }
      }
    }

    // Missing colon after if / elif / else / def / for
    if (/^(if|elif|else|def|for)\b/.test(codeTrim) && !codeTrim.endsWith(':')) {
      warnings.push({
        line: lineNo,
        kind: 'colon',
        title: `Строка ${lineNo}: забыто двоеточие «:» в конце`,
        tip: 'После условий if / elif / else, циклов for и def всегда ставится двоеточие «:».',
      });
    }

    // Single '=' inside if / elif condition
    const ifMatch = codeTrim.match(/^(?:if|elif)\s+(.+?):?$/);
    if (ifMatch) {
      const cond = ifMatch[1];
      if (/(?<![=!<>])=(?!=)/.test(cond)) {
        warnings.push({
          line: lineNo,
          kind: 'equals',
          title: `Строка ${lineNo}: в условии if нужно «==» вместо «=»`,
          tip: 'Один знак «=» сохраняет значение, а два знака «==» сравнивают.',
        });
      }
    }

    // Missing indentation on the next non-empty code line after ':'
    if (codeTrim.endsWith(':')) {
      for (let j = i + 1; j < lines.length; j++) {
        const nxtRaw = lines[j];
        const nxtTrim = nxtRaw.trim();
        if (!nxtTrim || nxtTrim.startsWith('#')) continue;
        const nxtIndent = nxtRaw.match(/^\s*/)?.[0].replace(/\t/g, '    ').length ?? 0;
        if (nxtIndent <= indent) {
          warnings.push({
            line: j + 1,
            kind: 'indent',
            title: `Строка ${j + 1}: нужен отступ в 4 пробела`,
            tip: `Команда после строки ${lineNo} («:») должна быть сдвинута вправо на 4 пробела.`,
          });
        }
        break;
      }
    }

    if (warnings.length >= 3) break;
  }

  return warnings;
}

/**
 * Normalizes tabs to 4 spaces and indents lines immediately following a ':' header
 * when a beginner forgot to indent a single block line.
 */
export function autoFixIndentation(code: string): string {
  const rawLines = code.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let prevHeaderIndent: number | null = null;

  for (let i = 0; i < rawLines.length; i++) {
    const expanded = rawLines[i].replace(/\t/g, '    ');
    const trimmed = expanded.trim();
    if (!trimmed) {
      out.push('');
      continue;
    }

    const curIndent = expanded.match(/^\s*/)?.[0].length ?? 0;
    // Keep comment alignment tidy relative to header
    if (trimmed.startsWith('#')) {
      out.push(expanded);
      continue;
    }

    let nextIndent = curIndent;
    if (prevHeaderIndent !== null && curIndent <= prevHeaderIndent) {
      nextIndent = prevHeaderIndent + 4;
    } else if (curIndent % 4 === 2 || curIndent % 4 === 3) {
      // Snap 2-3 space accidental indent to nearest 4
      nextIndent = Math.round(curIndent / 4) * 4;
    }

    out.push(' '.repeat(nextIndent) + trimmed);

    const codeOnly = stripStringsAndComments(trimmed).trim();
    if (codeOnly.endsWith(':')) {
      prevHeaderIndent = nextIndent;
    } else {
      prevHeaderIndent = null;
    }
  }

  return out.join('\n');
}
