import { FriendlyPythonError } from '../types';

export function translatePythonError(raw: unknown, fallbackLine?: number): FriendlyPythonError {
  const rawStr = typeof raw === 'string' ? raw : raw instanceof Error ? raw.message : String(raw);

  // Extract line number from Python traceback or custom messages
  let line = fallbackLine;
  const lineMatch =
    rawStr.match(/<exec>",\s*line\s*(\d+)/i) ||
    rawStr.match(/File\s*"[^"]*",\s*line\s*(\d+)/i) ||
    rawStr.match(/строк[еаи]\s*(\d+)/i) ||
    rawStr.match(/line\s*(\d+)/i);
  if (lineMatch) {
    line = parseInt(lineMatch[1], 10);
  }

  // Last meaningful line of traceback
  const lines = rawStr.trim().split('\n').filter(Boolean);
  const lastLine = lines[lines.length - 1] ?? rawStr;

  if (/IndentationError/i.test(rawStr) || /unexpected indent|expected an indented block/i.test(rawStr)) {
    const isEmptyBlock = /expected an indented block/i.test(rawStr);
    const headerMatch =
      rawStr.match(/after\s+['"]?[\w]+['"]?\s+statement\s+on\s+line\s*(\d+)/i) ||
      rawStr.match(/expected an indented block after line\s*(\d+)/i);
    const headerLine = headerMatch ? parseInt(headerMatch[1], 10) : undefined;
    const resolvedLine = isEmptyBlock && headerLine ? headerLine + 1 : line;

    return {
      type: 'IndentationError',
      title: isEmptyBlock ? 'Нужен отступ после «:»' : 'Ошибка отступа',
      friendlyMessage: isEmptyBlock
        ? headerLine
          ? `После твоей строки ${headerLine} с «:» Python ждёт команду с отступом. Добавь строку ${headerLine + 1} с отступом в 4 пробела (вспомни тему «Отступ» из разминки).`
          : 'После двоеточия «:» Python ждёт команду с отступом в 4 пробела — блок не может быть пустым (вспомни тему «Отступ» из разминки).'
        : 'В Python отступы (4 пробела) показывают, какие строки находятся внутри условия if или функции def (вспомни тему «Отступ» из разминки).',
      tip: isEmptyBlock
        ? 'Нажми клавишу Tab (или поставь 4 пробела) на строке ниже «:» — или воспользуйся быстрой кнопкой ниже.'
        : 'Нажми клавишу Tab (или поставь 4 пробела) в начале строки после двоеточия «:».',
      line: resolvedLine,
      headerLine,
      isEmptyBlock,
      rawMessage: lastLine,
    };
  }

  if (/[«»“”„‘’]/.test(rawStr)) {
    return {
      type: 'SyntaxError',
      title: 'Кавычки должны быть прямыми',
      friendlyMessage: 'Кавычки должны быть прямыми: " или \' — вот такие (не ёлочки «»).',
      tip: 'Напиши обычные прямые кавычки: print("Ура!") или print(\'Ура!\').',
      line,
      rawMessage: lastLine,
    };
  }

  if (/SyntaxError/i.test(rawStr)) {
    if (/Missing parentheses in call to 'print'/i.test(rawStr)) {
      return {
        type: 'SyntaxError',
        title: 'Забыты скобки у print',
        friendlyMessage: 'После print обязательно нужны круглые скобки: print("Ура!").',
        tip: 'Поставь открывающую ( после print и закрывающую ) в конце.',
        line,
        rawMessage: lastLine,
      };
    }
    if (/expected ':'/i.test(rawStr) || /двоеточи/i.test(rawStr)) {
      return {
        type: 'SyntaxError',
        title: 'Не хватает двоеточия',
        friendlyMessage: 'Похоже, в конце строки с if, for или def не хватает двоеточия «:».',
        tip: 'Например: if lives <= 0:',
        line,
        rawMessage: lastLine,
      };
    }
    if (/was never closed|unterminated|EOF/i.test(rawStr)) {
      return {
        type: 'SyntaxError',
        title: 'Не закрыта скобка или кавычка',
        friendlyMessage: 'Где-то открыта круглая скобка ( или кавычка ", но не закрыта до конца строки.',
        tip: 'Посчитай пары скобок () и кавычек "" (или \'\') в этой строке.',
        line,
        rawMessage: lastLine,
      };
    }
    return {
      type: 'SyntaxError',
      title: 'Синтаксическая ошибка',
      friendlyMessage: 'Python не смог прочитать команду — проверь знаки, двоеточие, скобки и кавычки.',
      tip: 'Проверь: прямые кавычки " или \', круглые скобки () и отсутствие лишних символов.',
      line,
      rawMessage: lastLine,
    };
  }

  if (/NameError/i.test(rawStr)) {
    const varMatch = rawStr.match(/name '([^']+)' is not defined/i);
    const varName = varMatch ? varMatch[1] : '';
    if (varName === 'Print') {
      return {
        type: 'NameError',
        title: 'Команда Print с большой буквы',
        friendlyMessage: 'Команда Print написана с заглавной буквы — в Python команда пишется со строчной: print("Ура!").',
        tip: 'Замени Print на маленькое print.',
        line,
        rawMessage: lastLine,
      };
    }
    if (varName === 'If') {
      return {
        type: 'NameError',
        title: 'Слово If с большой буквы',
        friendlyMessage: 'Слово If написано с заглавной буквы — в Python условие пишется со строчной: if.',
        tip: 'Замени If на маленькое if.',
        line,
        rawMessage: lastLine,
      };
    }
    return {
      type: 'NameError',
      title: varName ? `Неизвестное имя «${varName}»` : 'Неизвестное имя переменной',
      friendlyMessage: varName
        ? `Переменная или команда «${varName}» ещё не создана (или в ней опечатка).`
        : 'Ты используешь переменную, которую Python ещё не встречал.',
      tip: 'Проверь правильность написания (регистр букв важен!) и убедись, что переменная создана выше.',
      line,
      rawMessage: lastLine,
    };
  }

  if (/UnboundLocalError/i.test(rawStr)) {
    return {
      type: 'UnboundLocalError',
      title: 'Нужно слово global',
      friendlyMessage: 'Внутри функции update(dt) ты меняешь переменную, созданную снаружи (например, score или lives).',
      tip: 'В первой строке внутри def update(dt): добавь: global score, lives',
      line,
      rawMessage: lastLine,
    };
  }

  if (/TypeError/i.test(rawStr)) {
    return {
      type: 'TypeError',
      title: 'Неподходящие типы данных',
      friendlyMessage: 'Нельзя смешивать несовместимые значения — например, складывать текст и число или передать неверное число аргументов.',
      tip: 'Проверь, что передаёшь числа для координат (x=310, y=410) и строки в кавычках для имён ("player").',
      line,
      rawMessage: lastLine,
    };
  }

  if (/AttributeError/i.test(rawStr)) {
    return {
      type: 'AttributeError',
      title: 'Нет такого свойства или метода',
      friendlyMessage: 'У этого объекта нет команды с таким названием.',
      tip: 'Доступные свойства спрайта: x, y, width, height, visible. Методы game: create_sprite, key_down, overlaps, set_hud, show_message, end.',
      line,
      rawMessage: lastLine,
    };
  }

  if (/ZeroDivisionError/i.test(rawStr)) {
    return {
      type: 'ZeroDivisionError',
      title: 'Деление на ноль',
      friendlyMessage: 'В математике и Python нельзя делить число на 0.',
      tip: 'Проверь делитель — возможно, переменная пока равна 0.',
      line,
      rawMessage: lastLine,
    };
  }

  if (/TIMEOUT|Бесконечный цикл|лимит/i.test(rawStr)) {
    return {
      type: 'TimeoutError',
      title: 'Слишком долгий код',
      friendlyMessage: 'Программа выполнялась слишком долго — возможно, получился бесконечный цикл.',
      tip: 'Мы остановили выполнение, чтобы страница не зависла. Проверь условия циклов while / for.',
      line,
      rawMessage: lastLine,
    };
  }

  return {
    type: 'RuntimeError',
    title: 'Ошибка при выполнении',
    friendlyMessage: 'Команда не сработала. Не переживай — ошибки это нормальная часть разработки игр!',
    tip: 'Посмотри строку с ошибкой, проверь исходное сообщение ниже и попробуй исправить.',
    line,
    rawMessage: lastLine,
  };
}
