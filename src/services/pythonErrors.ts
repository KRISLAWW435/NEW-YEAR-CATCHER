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
    return {
      type: 'IndentationError',
      title: 'Ошибка отступа',
      friendlyMessage: 'В Python отступы (4 пробела) показывают, какие строки находятся внутри условия if или функции def.',
      tip: 'Проверь пробелы в начале подсвеченной строки — после двоеточия «:» следующая строка всегда сдвигается вправо.',
      line,
      rawMessage: lastLine,
    };
  }

  if (/SyntaxError/i.test(rawStr)) {
    if (/expected ':'/i.test(rawStr) || /двоеточи/i.test(rawStr)) {
      return {
        type: 'SyntaxError',
        title: 'Не хватает двоеточия',
        friendlyMessage: 'Похоже, в конце строки с if, for или def не хватает двоеточия «:».',
        tip: 'Например: if game.overlaps(player, gift):',
        line,
        rawMessage: lastLine,
      };
    }
    if (/was never closed|unterminated|EOF/i.test(rawStr)) {
      return {
        type: 'SyntaxError',
        title: 'Не закрыта скобка или кавычка',
        friendlyMessage: 'Где-то открыта круглая скобка ( или кавычка ", но не закрыта до конца строки.',
        tip: 'Посчитай пары скобок () и кавычек "" в этой строке.',
        line,
        rawMessage: lastLine,
      };
    }
    return {
      type: 'SyntaxError',
      title: 'Синтаксическая ошибка',
      friendlyMessage: 'Python не смог прочитать команду — проверь знаки, двоеточие, скобки и кавычки.',
      tip: 'Сравни строку с подсказкой слева — часто дело в одном лишнем или пропущенном символе.',
      line,
      rawMessage: lastLine,
    };
  }

  if (/NameError/i.test(rawStr)) {
    const varMatch = rawStr.match(/name '([^']+)' is not defined/i);
    const varName = varMatch ? varMatch[1] : '';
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
