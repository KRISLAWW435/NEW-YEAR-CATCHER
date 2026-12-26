export interface PreRunWarning {
  line: number;
  headerLine?: number;
  fixKind?: 'empty_block' | 'indent' | 'colon';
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
        fixKind: 'colon',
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

    // Missing indentation or empty block after ':'
    if (codeTrim.endsWith(':')) {
      let foundNextCode = false;
      for (let j = i + 1; j < lines.length; j++) {
        const nxtRaw = lines[j];
        const nxtTrim = nxtRaw.trim();
        if (!nxtTrim || nxtTrim.startsWith('#')) continue;
        foundNextCode = true;
        const nxtIndent = nxtRaw.match(/^\s*/)?.[0].replace(/\t/g, '    ').length ?? 0;
        if (nxtIndent <= indent) {
          const isSiblingOrBlankSeparated =
            j > i + 1 || /^(?:if|elif|else|def|for)\b/.test(nxtTrim);
          if (isSiblingOrBlankSeparated) {
            const targetLine = Math.min(lines.length, lineNo + 1);
            warnings.push({
              line: targetLine,
              headerLine: lineNo,
              fixKind: 'empty_block',
              kind: 'indent',
              title: `Строки ${lineNo}–${targetLine}: нужен отступ после «:»`,
              tip: `После твоей строки ${lineNo} с «:» Python ждёт команду с отступом. Добавь строку ${targetLine} с отступом в 4 пробела (вспомни тему «Отступ» из разминки).`,
            });
          } else {
            warnings.push({
              line: j + 1,
              headerLine: lineNo,
              fixKind: 'indent',
              kind: 'indent',
              title: `Строка ${j + 1}: нужен отступ в 4 пробела`,
              tip: `После твоей строки ${lineNo} с «:» сдвинь строку ${j + 1} на 4 пробела вправо (вспомни тему «Отступ» из разминки).`,
            });
          }
        }
        break;
      }
      if (!foundNextCode) {
        const targetLine = lineNo + 1;
        warnings.push({
          line: targetLine,
          headerLine: lineNo,
          fixKind: 'empty_block',
          kind: 'indent',
          title: `Строки ${lineNo}–${targetLine}: нужен отступ после «:»`,
          tip: `После твоей строки ${lineNo} с «:» Python ждёт команду с отступом. Добавь строку ${targetLine} с отступом в 4 пробела (вспомни тему «Отступ» из разминки).`,
        });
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
  let inUpdate = false;
  let justSawColonIndent: number | null = null;
  let activeIfBodyIndent: number | null = null;
  let inBracketBlock = false;

  for (let i = 0; i < rawLines.length; i++) {
    const expanded = rawLines[i].replace(/\t/g, '    ');
    const trimmed = expanded.trim();

    if (!trimmed) {
      out.push('');
      justSawColonIndent = null;
      activeIfBodyIndent = null;
      continue;
    }

    const curIndent = expanded.match(/^\s*/)?.[0].length ?? 0;

    if (trimmed.startsWith('#')) {
      // Snap stray 0-indent comments right inside update body when helpful, otherwise keep tidy
      if (trimmed.startsWith('# ТВОЙ ШАГ') && inUpdate && curIndent === 0) {
        out.push('    ' + trimmed);
      } else {
        out.push(expanded);
      }
      if (justSawColonIndent === null) {
        activeIfBodyIndent = null;
      }
      continue;
    }

    const codeOnly = stripStringsAndComments(trimmed).trim();

    if (/^def\s+update\s*\(/.test(codeOnly)) {
      inUpdate = true;
      justSawColonIndent = 0;
      activeIfBodyIndent = null;
      out.push(trimmed);
      continue;
    }

    if (trimmed === ']') {
      inBracketBlock = false;
      out.push(trimmed);
      continue;
    }

    let nextIndent = curIndent;

    if (inBracketBlock) {
      nextIndent = Math.max(4, curIndent === 0 ? 4 : Math.round(curIndent / 4) * 4);
    } else if (justSawColonIndent !== null && curIndent <= justSawColonIndent) {
      nextIndent = justSawColonIndent + 4;
    } else if (
      inUpdate &&
      curIndent === 0 &&
      !/^(from|import|player|gift|bonus|hazard|gifts|score|lives|combo|speed|gift_speed|hazard_speed)\b/.test(codeOnly)
    ) {
      if (/^(if|elif|else|for)\b/.test(codeOnly)) {
        nextIndent = 4;
      } else {
        nextIndent = activeIfBodyIndent ?? 4;
      }
    } else if (inUpdate && activeIfBodyIndent !== null && curIndent === 0) {
      nextIndent = activeIfBodyIndent;
    } else if (curIndent % 4 !== 0) {
      nextIndent = Math.max(inUpdate ? 4 : 0, Math.round(curIndent / 4) * 4);
    }

    // Top-level 'if'/'for' blocks inside update(dt) always sit at 4 spaces unless nested inside 'for'
    if (inUpdate && /^(if|elif|else|for)\b/.test(codeOnly) && nextIndent === 0) {
      nextIndent = 4;
    }

    out.push(' '.repeat(nextIndent) + trimmed);

    if (codeOnly.endsWith('[')) {
      inBracketBlock = true;
    }

    if (codeOnly.endsWith(':')) {
      justSawColonIndent = nextIndent;
      activeIfBodyIndent = nextIndent + 4;
    } else {
      justSawColonIndent = null;
      if (inUpdate && nextIndent <= 4) {
        activeIfBodyIndent = null;
      }
    }
  }

  return out.join('\n');
}

/**
 * Inserts a properly indented placeholder line right below an empty ':' header
 * so the block stops failing with IndentationError and can be filled immediately.
 */
export function fixEmptyBlockAfterColon(code: string, headerLine: number): string {
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  const idx = headerLine - 1;
  if (idx < 0 || idx >= lines.length) return code;

  const headerRaw = lines[idx].replace(/\t/g, '    ');
  const headerIndent = headerRaw.match(/^\s*/)?.[0] ?? '';
  const bodyIndent = `${headerIndent}    `;
  const targetIdx = idx + 1;

  if (targetIdx < lines.length && lines[targetIdx].trim() === '') {
    lines[targetIdx] = `${bodyIndent}pass`;
  } else {
    lines.splice(targetIdx, 0, `${bodyIndent}pass`);
  }
  return lines.join('\n');
}
