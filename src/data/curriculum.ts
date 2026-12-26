import {
  AssetSlotTemplate,
  DEFAULT_IMAGES,
  DiagnosticTaskDef,
  LabTaskDef,
  MapStageDef,
} from '../types';

export interface LessonBlockDef {
  id: string;
  timeRange: string;
  duration: string;
  title: string;
  description: string;
  role: 'all' | 'code' | 'design';
  optional?: boolean;
}

export const LESSON_TIMELINE: LessonBlockDef[] = [
  {
    id: 'b-warmup',
    timeRange: '0–5 мин',
    duration: '5 мин',
    title: 'Старт и разминка Python',
    description: 'Смотрим живое превью игры и отвечаем на 4 быстрых вопроса: вывод, переменные, += и отступы.',
    role: 'all',
  },
  {
    id: 'b-core',
    timeRange: '5–30 мин',
    duration: '25 мин',
    title: 'Основной код: 5 коротких шагов',
    description: 'В каждом шаге дописываем по 1–2 понятные строки: движение, падение подарка, очки, опасная льдина с жизнями и финал.',
    role: 'code',
  },
  {
    id: 'b-design',
    timeRange: '30–42 мин',
    duration: '12 мин',
    title: 'Графика и читаемость (параллельно в паре)',
    description: 'Дизайнеры загружают свои картинки или настраивают масштаб героя, подарка, опасной льдины и зимнего фона.',
    role: 'design',
  },
  {
    id: 'b-pro',
    timeRange: '42–50 мин',
    duration: '8 мин',
    title: 'Уровень PRO (по желанию)',
    description: 'Кто идёт быстрее — добавляет золотой бонус +3, ускорение с комбо-серией и несколько подарков циклом for.',
    role: 'code',
    optional: true,
  },
  {
    id: 'b-test',
    timeRange: '50–60 мин',
    duration: '10 мин',
    title: 'Тестирование и экспорт',
    description: 'Проходим игру до конца, проверяем удар о льдину и перезапуск, скачиваем готовый HTML или ZIP-архив.',
    role: 'all',
  },
];

export const MAP_STAGES: MapStageDef[] = [
  {
    id: 'stage-diagnostic',
    index: 1,
    title: 'Разминка Python',
    subtitle: '5 наглядных шагов: print(), переменные, +=, if и отступы',
    screen: 'diagnostic',
    durationLabel: '5 мин',
    snowflakesReward: 30,
  },
  {
    id: 'stage-core-1',
    index: 2,
    title: 'Герой, подарок и очки',
    subtitle: 'Шаги 1–3: движение, падение и поимка подарка',
    screen: 'lab',
    taskId: 'task-1',
    durationLabel: '15 мин',
    snowflakesReward: 50,
  },
  {
    id: 'stage-core-2',
    index: 3,
    title: 'Опасная льдина и финал',
    subtitle: 'Шаги 4–5: жизни только от удара, HUD и Game Over',
    screen: 'lab',
    taskId: 'task-4',
    durationLabel: '10 мин',
    snowflakesReward: 60,
  },
  {
    id: 'stage-assets',
    index: 4,
    title: 'Мастерская графики',
    subtitle: 'Загрузи свои картинки и проверь контраст на фоне',
    screen: 'assets',
    durationLabel: '12 мин',
    snowflakesReward: 40,
  },
  {
    id: 'stage-assembly',
    index: 5,
    title: 'Проверка игры',
    subtitle: 'Сыграй до финала и убедись, что всё работает',
    screen: 'assembly',
    durationLabel: '6 мин',
    snowflakesReward: 40,
  },
  {
    id: 'stage-final',
    index: 6,
    title: 'Экспорт проекта',
    subtitle: 'Скачай свою игру (HTML/ZIP) и архив для наставника',
    screen: 'final',
    durationLabel: '4 мин',
    snowflakesReward: 50,
  },
];

export const DIAGNOSTIC_TASKS: DiagnosticTaskDef[] = [
  {
    id: 'diag-1',
    index: 1,
    title: 'Вывод текста: print()',
    topic: 'Команда print()',
    kind: 'choice',
    demoKind: 'print',
    lesson:
      'Команда print() просит компьютер показать сообщение на экране. Текст обязательно пишется в кавычках внутри круглых скобок — так Python понимает, что это именно слова, а не команда.',
    analogy: 'Как громкоговоритель: всё, что положишь в скобки, программа скажет вслух в консоли.',
    keyRule: 'Текст всегда ставим в кавычки внутри круглых скобок',
    keyCode: 'print("Привет!")',
    keyCodeAnnotatedLines: [
      {
        tokens: [
          { code: 'print', label: 'Напечатай', tone: 'keyword' },
          { code: '("Привет!")', label: 'текст в скобках и кавычках', tone: 'value' },
        ],
      },
    ],
    keyCodeTranslation: 'Как прочитать вслух: «Напечатай на экране слово «Привет!»»',
    keyCodeParts: [
      { token: 'print', meaning: 'напечатай на экране' },
      { token: '("Привет!")', meaning: 'текст в скобках и кавычках' },
    ],
    code: 'print("С Новым годом!")',
    question: 'Какая команда аккуратно напечатает на экране слово «Привет!»?',
    selectionMode: 'single',
    modeLabel: 'Выбери 1 верный вариант',
    isCodeOptions: true,
    options: [
      {
        id: 'a',
        label: 'print(Привет!)',
        isCorrect: false,
        reason: 'Забыты кавычки вокруг текста — без них Python подумает, что Привет это имя переменной.',
      },
      {
        id: 'b',
        label: 'print("Привет!")',
        isCorrect: true,
        reason: 'Строчное print, круглые скобки и парные кавычки вокруг текста — всё написано верно.',
      },
      {
        id: 'c',
        label: 'print "Привет!"',
        isCorrect: false,
        reason: 'Забыты круглые скобки — в современном Python после print они обязательны.',
      },
      {
        id: 'd',
        label: 'Print("Привет!")',
        isCorrect: false,
        reason: 'Python различает большие и маленькие буквы: команда пишется со строчной — print.',
      },
      {
        id: 'e',
        label: 'print("Привет!)',
        isCorrect: false,
        reason: 'Открыта первая кавычка, но забыта закрывающая кавычка в конце текста.',
      },
    ],
    hint: 'Проверь сразу три детали: строчная буква print, круглые скобки и две кавычки вокруг текста.',
    explanation: 'Всё верно! В print("Привет!") соблюдены регистр, скобки и парные кавычки.',
    successOutput: 'Привет!',
  },
  {
    id: 'diag-2',
    index: 2,
    title: 'Переменная — коробочка',
    topic: 'Переменные',
    kind: 'choice',
    demoKind: 'variable',
    lesson:
      'Переменная — это подписанная коробочка в памяти компьютера, где хранится число очков или жизней. Знак = кладёт значение внутрь коробочки.',
    analogy: 'Наклейка на коробочке — имя score, а число внутри меняется по ходу игры.',
    keyRule: 'Слева имя коробочки, справа — что в неё кладём',
    keyCode: 'score = 10   lives = 3',
    keyCodeAnnotatedLines: [
      {
        tokens: [
          { code: 'score', label: 'коробочка очки', tone: 'object' },
          { code: '=', label: 'положи внутрь', tone: 'operator' },
          { code: '10', label: 'число 10', tone: 'value' },
          { code: 'lives', label: 'коробочка жизни', tone: 'object' },
          { code: '=', label: 'положи внутрь', tone: 'operator' },
          { code: '3', label: 'число 3', tone: 'value' },
        ],
      },
    ],
    keyCodeTranslation:
      'Как прочитать вслух: «В коробочку score положи 10, а в коробочку lives положи 3»',
    keyCodeParts: [
      { token: 'score', meaning: 'имя коробочки (очки)' },
      { token: '=', meaning: 'положи внутрь' },
      { token: '10', meaning: 'новое число' },
      { token: 'lives = 3', meaning: 'в коробочку жизней положи 3' },
    ],
    code: 'score = 0\nlives = 3',
    question: 'Отметь все утверждения о строке score = 10, которые НЕВЕРНЫ:',
    selectionMode: 'multi',
    findIncorrect: true,
    modeLabel: 'Выбери все неверные утверждения (их несколько)',
    options: [
      {
        id: 'a',
        label: 'Проверяет, равно ли score числу 10',
        isCorrect: true,
        reason: 'Для сравнения в Python пишут два знака ==, а один знак = именно записывает значение.',
      },
      {
        id: 'b',
        label: 'Кладёт число 10 в коробочку с именем score',
        isCorrect: false,
        reason: 'Это правда: знак = сохраняет число 10 в переменную score.',
      },
      {
        id: 'c',
        label: 'Прибавляет 10 к прошлому значению score',
        isCorrect: true,
        reason: 'Чтобы прибавить, нужно написать += 10. Простое = полностью заменяет старое значение.',
      },
      {
        id: 'd',
        label: 'Печатает число 10 на экране',
        isCorrect: true,
        reason: 'На экран выводит только команда print(), а = молча сохраняет число в памяти.',
      },
      {
        id: 'e',
        label: 'Если раньше в score был 0, теперь там станет 10',
        isCorrect: false,
        reason: 'Это правда: новое значение заменяет старое содержимое коробочки.',
      },
    ],
    hint: 'Вспомни: одиночный знак = только кладёт новое число в коробочку — не сравнивает, не прибавляет и не печатает.',
    explanation: 'Отлично! Ты точно отличил настоящую работу знака = от частых заблуждений.',
    successOutput: 'score = 10',
  },
  {
    id: 'diag-3',
    index: 3,
    title: 'Прибавить и отнять: += и -=',
    topic: 'Операторы += и -=',
    kind: 'choice',
    demoKind: 'plusminus',
    lesson:
      'Во время игры числа постоянно меняются. Запись += прибавляет число к тому, что уже лежит в коробочке, а -= отнимает.',
    analogy: 'Поймал подарок — положил в копилку (+= 1). Задел опасную льдину — потерял сердечко (-= 1).',
    keyRule: '+= прибавляет число к переменной, -= отнимает',
    keyCode: 'score += 1     lives -= 1',
    keyCodeAnnotatedLines: [
      {
        tokens: [
          { code: 'score', label: 'очки', tone: 'object' },
          { code: '+=', label: 'прибавить к ним', tone: 'operator' },
          { code: '1', label: 'одно очко', tone: 'value' },
          { code: 'lives', label: 'жизни', tone: 'object' },
          { code: '-=', label: 'отнять от них', tone: 'operator' },
          { code: '1', label: 'одну жизнь', tone: 'value' },
        ],
      },
    ],
    keyCodeTranslation:
      'Как прочитать вслух: «Прибавь 1 к score; отними 1 от lives»',
    keyCodeParts: [
      { token: 'score += 1', meaning: 'очков стало на 1 больше' },
      { token: 'lives -= 1', meaning: 'жизней стало на 1 меньше' },
    ],
    code: 'score += 1   # прибавить 1\nlives -= 1   # отнять 1',
    question: 'Отметь все строки, которые увеличат переменную score на 1 при поимке подарка:',
    selectionMode: 'multi',
    modeLabel: 'Выбери все верные варианты (их несколько)',
    isCodeOptions: true,
    options: [
      {
        id: 'a',
        label: 'score += 1',
        isCorrect: true,
        reason: 'Короткая запись: прибавляет 1 к текущему значению score и сразу сохраняет результат.',
      },
      {
        id: 'b',
        label: 'score = +1',
        isCorrect: false,
        reason: 'Здесь порядок знаков другой: = +1 просто положит число 1 в коробочку и сотрёт все прошлые очки.',
      },
      {
        id: 'c',
        label: 'score = score + 1',
        isCorrect: true,
        reason: 'Полная запись: берёт прошлое значение score, прибавляет 1 и сохраняет обратно в score.',
      },
      {
        id: 'd',
        label: 'score -= 1',
        isCorrect: false,
        reason: 'Знак -= отнимает 1 вместо прибавления — так снимают жизни, а не добавляют очки.',
      },
      {
        id: 'e',
        label: 'score + 1',
        isCorrect: false,
        reason: 'Python посчитает сумму, но не сохранит её обратно в коробочку score (нет знака = или +=).',
      },
    ],
    hint: 'Чтобы число в коробочке выросло и сохранилось, нужен либо +=, либо полная запись score = score + 1.',
    explanation: 'Молодец! Обе записи — score += 1 и score = score + 1 — работают одинаково.',
    successOutput: '+1 очко!',
  },
  {
    id: 'diag-4',
    index: 4,
    title: 'Условие if и двоеточие',
    topic: 'Условие if и двоеточие',
    kind: 'choice',
    demoKind: 'if_colon',
    lesson:
      'Слово if переводится как «если». Оно проверяет, случилось ли событие. В конце строки с if всегда ставится двоеточие : — оно открывает блок действий.',
    analogy: 'Как правило в настольной игре: «ЕСЛИ коснулся подарка: получи очко».',
    keyRule: 'В конце строки с if всегда ставим двоеточие «:»',
    keyCode: 'if game.overlaps(player, gift):',
    keyCodeAnnotatedLines: [
      {
        tokens: [
          { code: 'if', label: 'Если', tone: 'keyword' },
          { code: 'game', label: 'наша игра', tone: 'object' },
          { code: '.', label: 'её проверка', tone: 'punctuation' },
          { code: 'overlaps', label: 'коснулись ли', tone: 'object' },
          { code: '(player, gift)', label: 'герой и подарок', tone: 'value' },
          { code: ':', label: 'то делай дальше', tone: 'punctuation' },
        ],
      },
    ],
    keyCodeTranslation: 'Перевод: «Если герой (player) коснулся подарка (gift), то…»',
    keyCodeParts: [
      { token: 'if', meaning: 'если' },
      { token: 'game.overlaps', meaning: 'касаются ли два объекта' },
      { token: '(player, gift)', meaning: 'герой и подарок' },
      { token: ':', meaning: 'дальше идёт действие' },
    ],
    code: 'if game.overlaps(player, gift):\n    score += 1',
    question: 'Отметь все строки с if, в которых допущена ошибка:',
    selectionMode: 'multi',
    findIncorrect: true,
    modeLabel: 'Найди все строки с ошибкой (их несколько)',
    isCodeOptions: true,
    options: [
      {
        id: 'a',
        label: 'if game.overlaps(player, gift)',
        isCorrect: true,
        reason: 'В конце строки после скобок забыто двоеточие «:» — без него Python не откроет блок действий.',
      },
      {
        id: 'b',
        label: 'if game.overlaps(player, gift):',
        isCorrect: false,
        reason: 'Эта строка написана правильно: строчное if, круглые скобки и двоеточие «:» в конце — отмечать её не нужно.',
      },
      {
        id: 'c',
        label: 'if game.overlaps(player, gift);',
        isCorrect: true,
        reason: 'В конце if поставлена точка с запятой «;» вместо двоеточия «:» — в Python используется только «:».',
      },
      {
        id: 'd',
        label: 'If game.overlaps(player, gift):',
        isCorrect: true,
        reason: 'Слово if написано с заглавной буквы «If» — Python различает регистр, поэтому нужна только строчная «if».',
      },
    ],
    hint: 'Проверь каждую строку по двум правилам: строчная буква if и двоеточие «:» (не точка с запятой и не пусто) в самом конце.',
    explanation: 'Супер! Ты нашёл все ошибки, которые чаще всего мешают запустить игру.',
    successOutput: 'if ... :',
  },
  {
    id: 'diag-5',
    index: 5,
    title: 'Отступ в 4 пробела',
    topic: 'Отступ внутри if',
    kind: 'code',
    demoKind: 'indent_code',
    lesson:
      'После двоеточия в if сдвигаем строку на 4 пробела (Tab). Она работает, только если условие правда.',
    keyRule: 'Всё внутри if — со сдвигом на 4 пробела (Tab)',
    keyCode: 'if score > 0:\n    print("Ура!")',
    keyCodeAnnotatedLines: [
      {
        tokens: [
          { code: 'if', label: 'Если', tone: 'keyword' },
          { code: 'score', label: 'очки', tone: 'object' },
          { code: '>', label: 'больше чем', tone: 'operator' },
          { code: '0', label: 'ноль', tone: 'value' },
          { code: ':', label: 'то делай ниже', tone: 'punctuation' },
        ],
      },
      {
        indent: 4,
        tokens: [
          { code: 'print', label: 'напечатай', tone: 'keyword' },
          { code: '("Ура!")', label: 'слово «Ура!»', tone: 'value' },
        ],
      },
    ],
    keyCodeTranslation: '«Если очков больше 0 — напечатай «Ура!»»',
    code: 'score = 1\nif score > 0:\n    print("Ура!")',
    starterCode: '',
    templateLine: '    print("Ура!")',
    question: 'Поставь 4 пробела (или нажми Tab) и допиши строку, чтобы напечатать «Ура!»',
    hint: 'В начале пустой строки поставь ровно 4 пробела (или нажми Tab), а потом напиши print("Ура!")',
    explanation: 'Замечательно! Ты сам поставил 4 пробела и запустил условие if в Python.',
    successOutput: 'Ура!',
  },
];

export const ASSET_TEMPLATES: AssetSlotTemplate[] = [
  {
    slotId: 'player',
    stepIndex: 1,
    durationLabel: '3 мин',
    title: 'Персонаж',
    description: 'Главный герой, который ловит подарки и уворачивается от льдин внизу экрана.',
    stepGoal: 'Нарисуй или подготовь главного героя в квадрате 256×256 px, чтобы он чётко читался на снегу.',
    stepHowTo: [
      'Создай холст 256×256 px (или загрузи любую картинку — сайт сам подгонит её в квадрат 256×256).',
      'Поставь героя по центру и оставь прозрачный фон (PNG/WebP), чтобы вокруг не было белого прямоугольника.',
      'Сделай яркий силуэт (шарф, шапка или сани), чтобы игрока сразу было видно внизу поля.',
    ],
    balanceTip: 'Центр картинки должен совпадать с телом героя — так поимка ощущается честно.',
    contrastTip: 'Хорошо заметен на светлом снегу; лучше PNG/WebP с прозрачным фоном.',
    required: true,
    recommendedSize: '256×256 px',
    targetWidth: 256,
    targetHeight: 256,
    fitMode: 'contain',
    acceptedFormats: 'PNG, WebP, JPG',
    defaultImage: DEFAULT_IMAGES.player,
    defaultWidth: 88,
    defaultHeight: 88,
    inGameRole: 'player',
  },
  {
    slotId: 'gift',
    stepIndex: 2,
    durationLabel: '3 мин',
    title: 'Подарок',
    description: 'Основной полезный предмет (+1 очко). Пропуск подарка не отнимает жизнь.',
    stepGoal: 'Подготовь дружелюбный подарок 192×192 px с мягкой формой, который хочется ловить.',
    stepHowTo: [
      'Используй квадрат 192×192 px — подарок чуть меньше героя, чтобы его было приятно ловить.',
      'Выбери округлую или аккуратную форму коробки с лентой и бантом.',
      'Возьми тёплые или бирюзовые цвета, чтобы подарок резко отличался от опасной льдины.',
    ],
    balanceTip: 'Сделай форму округлой или квадратной — её легко отличить от колючей льдины.',
    contrastTip: 'Яркие тёплые или бирюзовые цвета, чтобы подарок не сливался с фоном.',
    required: true,
    recommendedSize: '192×192 px',
    targetWidth: 192,
    targetHeight: 192,
    fitMode: 'contain',
    acceptedFormats: 'PNG, WebP, JPG',
    defaultImage: DEFAULT_IMAGES.gift,
    defaultWidth: 52,
    defaultHeight: 52,
    inGameRole: 'gift',
  },
  {
    slotId: 'hazard',
    stepIndex: 3,
    durationLabel: '3 мин',
    title: 'Опасная льдина',
    description: 'Единственный предмет, который отнимает 1 жизнь при столкновении.',
    stepGoal: 'Сделай острый, тревожный силуэт льдины 160×160 px — игрок должен распознать угрозу за долю секунды.',
    stepHowTo: [
      'Размер холста — 160×160 px (чуть компактнее подарка, чтобы от неё было реально увернуться).',
      'Используй острые углы, шипы или трещины — форма сама предупреждает об опасности.',
      'Добавь кораллово-красный или тёмно-синий акцент для быстрого считывания в движении.',
    ],
    balanceTip: 'Острый, «колючий» силуэт — игрок должен мгновенно понимать, что нужно увернуться.',
    contrastTip: 'Тревожный кораллово-красный или тёмно-ледяной акцент, непохожий на подарок.',
    required: true,
    recommendedSize: '160×160 px',
    targetWidth: 160,
    targetHeight: 160,
    fitMode: 'contain',
    acceptedFormats: 'PNG, WebP, JPG',
    defaultImage: DEFAULT_IMAGES.hazard,
    defaultWidth: 48,
    defaultHeight: 48,
    inGameRole: 'hazard',
  },
  {
    slotId: 'background',
    stepIndex: 4,
    durationLabel: '3 мин',
    title: 'Фоновая сцена',
    description: 'Спокойный зимний пейзаж, поверх которого падают все предметы.',
    stepGoal: 'Подбери или нарисуй зимний фон 1400×1040 px (4:3), на котором отлично видны и герой, и текст очков.',
    stepHowTo: [
      'Формат сцены — 1400×1040 px (соотношение 4:3, как у игрового окна 700×520).',
      'Сделай центр и верхние углы спокойными без мелкого пёстрого узора — там падают предметы и стоят очки.',
      'Загрузи картинку любого размера — сайт автоматически аккуратно обрежет её под 1400×1040 px.',
    ],
    balanceTip: 'Не перегружай центр мелкими деталями — там падают подарки и льдины.',
    contrastTip: 'Приглушённые светло-голубые или сумеречные тона без ярких белых вспышек.',
    required: true,
    recommendedSize: '1400×1040 px (4:3)',
    targetWidth: 1400,
    targetHeight: 1040,
    fitMode: 'cover',
    acceptedFormats: 'JPG, PNG, WebP',
    defaultImage: DEFAULT_IMAGES.background,
    defaultWidth: 700,
    defaultHeight: 520,
    inGameRole: 'background',
  },
  {
    slotId: 'bonus',
    stepIndex: 5,
    durationLabel: 'PRO · 2 мин',
    title: 'Золотой бонус',
    description: 'Редкая звезда для PRO-шага (+3 очка и продление комбо-серии).',
    stepGoal: 'Создай особую золотую награду 160×160 px, которая выглядит ценнее обычного подарка.',
    stepHowTo: [
      'Целевой размер — 160×160 px на прозрачном фоне.',
      'Лучше всего работает форма звезды или сияющего кристалла с тёплым золотым цветом.',
    ],
    balanceTip: 'Должен выглядеть ценнее обычного подарка (форма звезды, свечение).',
    contrastTip: 'Тёплое золото — мгновенно притягивает взгляд среди снега.',
    required: false,
    recommendedSize: '160×160 px',
    targetWidth: 160,
    targetHeight: 160,
    fitMode: 'contain',
    acceptedFormats: 'PNG, WebP, JPG',
    defaultImage: DEFAULT_IMAGES.bonus,
    defaultWidth: 46,
    defaultHeight: 46,
    inGameRole: 'bonus',
  },
  {
    slotId: 'ui_badge',
    stepIndex: 6,
    durationLabel: 'PRO · 2 мин',
    title: 'Значок игры',
    description: 'Необязательная эмблема для оформления проекта и импорта в Figma.',
    stepGoal: 'Подготовь аккуратную иконку игры 128×128 px без мелкого текста.',
    stepHowTo: [
      'Размер иконки — 128×128 px (PNG с прозрачным фоном).',
      'Оставь один крупный узнаваемый символ, чтобы он читался даже в уменьшенном виде.',
    ],
    balanceTip: 'Простой крупный символ, читаемый даже в маленьком размере.',
    contrastTip: 'Прозрачный фон PNG или WebP без тонкого мелкого текста.',
    required: false,
    recommendedSize: '128×128 px',
    targetWidth: 128,
    targetHeight: 128,
    fitMode: 'contain',
    acceptedFormats: 'PNG, WebP',
    defaultImage: DEFAULT_IMAGES.gift,
    defaultWidth: 40,
    defaultHeight: 40,
    inGameRole: 'ui_badge',
  },
];

const activePythonCode = (code: string): string =>
  code
    .split('\n')
    .filter((line) => !line.trim().startsWith('#'))
    .join('\n');

export const LAB_TASKS: LabTaskDef[] = [
  // ============== CORE 5 STEPS (~25 MIN) ==============
  {
    id: 'task-1',
    index: 1,
    title: 'Герой и движение вправо',
    shortTitle: 'Движение',
    durationLabel: '5 мин',
    isOptional: false,
    goal: 'Давай научим героя ехать ещё и вправо! Движение влево уже готово — осталось добавить 2 строки для правой стрелки.',
    why: 'Вправо — это рост координаты x. Вместо минуса -= будем ставить плюс +=.',
    visualDiagram: 'move',
    explainIntro:
      'Давай научим героя ехать вправо. Слева у экрана координата x = 0, а справа x = 620. Когда едем влево — x уменьшается (-=). Чтобы поехать вправо — x нужно увеличивать (+=).',
    rememberRule: 'Разберём каждое слово в этих двух строчках:',
    rememberCode: 'if game.key_down("RIGHT"):\n    player.x += speed * dt',
    rememberAnnotatedLines: [
      {
        tokens: [
          { code: 'if', label: 'Если', tone: 'keyword' },
          { code: 'game', label: 'наша игра', tone: 'object' },
          { code: '.', label: 'её команда', tone: 'punctuation' },
          { code: 'key_down', label: 'зажата кнопка', tone: 'object' },
          { code: '("RIGHT")', label: 'стрелка вправо', tone: 'value' },
          { code: ':', label: 'то делай ниже', tone: 'punctuation' },
        ],
      },
      {
        indent: 4,
        tokens: [
          { code: 'player', label: 'герой', tone: 'object' },
          { code: '.', label: 'его', tone: 'punctuation' },
          { code: 'x', label: 'место (лево-право)', tone: 'object' },
          { code: '+=', label: 'прибавить к нему', tone: 'operator' },
          { code: 'speed', label: 'скорость (300)', tone: 'value' },
          { code: '*', label: 'умножить на', tone: 'operator' },
          { code: 'dt', label: 'время 1 кадра (~0.016 с)', tone: 'value' },
        ],
      },
    ],
    rememberDetails: [
      {
        token: 'player.x',
        text: 'Точка «.» означает «его». У героя есть место по ширине (x — лево и право) и по высоте (y — верх и низ). Значит player.x — это где герой стоит слева направо.',
      },
      {
        token: '+=',
        text: 'Знак += берёт старое число из player.x, прибавляет то, что написано справа, и сразу сохраняет обратно. Герой двигается правее.',
      },
      {
        token: 'speed * dt',
        text: 'Зачем умножать скорость (300) на dt? Экран рисуется кадрами 60 раз в секунду, и dt — это крошечное время одного кадра (~0.016 с). 300 × 0.016 ≈ 5 шажков за кадр: так герой едет плавно, а не улетает мгновенно за край!',
      },
    ],
    rememberTranslation: 'Простыми словами: «Если нажата стрелка вправо — понемногу прибавляй к координате x героя (примерно +5 пикселей за каждый кадр)».',
    needSteps: [
      'Проверить правую кнопку: if game.key_down("RIGHT"): (и двоеточие «:» в конце).',
      'На следующей строке со сдвигом (Tab) прибавить шаг: player.x += speed * dt.',
    ],
    commandBreakdown: [
      { token: 'if', meaning: 'переводится «если» — проверяет условие' },
      { token: 'game.key_down("RIGHT")', meaning: 'зажата ли сейчас стрелка вправо' },
      { token: 'player.x', meaning: 'место героя слева направо (от 0 до 620)' },
      { token: '+= speed * dt', meaning: 'прибавить скорость за 1 кадр (~5 шажков вправо)' },
    ],
    hintIdea: 'Всё так же, как у "LEFT" выше, только пишем "RIGHT" и знак += вместо -=.',
    hintTemplate: 'if game.key_down("RIGHT"):\n    player.x ___ speed * dt',
    hint: 'if game.key_down("RIGHT"):\n    player.x += speed * dt',
    letWriteCodeIntro:
      'Поставь курсор в подсвеченную строку под # ТВОЙ ШАГ и допиши движение вправо.',
    whereToWrite: 'Пиши в подсвеченной строке под # ТВОЙ ШАГ.',
    writeSlotPrompt: 'пиши тут: проверь кнопку "RIGHT" и прибавь скорость к player.x',
    writeSlotFallbackAfter: 'player.x -= speed * dt',
    writeSteps: [
      {
        id: 't1-s1',
        text: 'Напиши проверку правой стрелки через if и game.key_down("RIGHT") с двоеточием «:».',
        check: (code) => /if\s+game\.key_down\(\s*["']RIGHT["']\s*\)\s*:/.test(activePythonCode(code)),
      },
      {
        id: 't1-s2',
        text: 'Ниже со сдвигом (Tab) прибавь к player.x скорость speed * dt через +=.',
        check: (code) => /player\.x\s*\+=/.test(activePythonCode(code)),
      },
      {
        id: 't1-s3',
        text: 'Нажми «Проверить код» справа.',
        check: (_code, verified) => verified,
      },
    ],
    ghostHint: 'if game.key_down("RIGHT"):\n        player.x += speed * dt',
    checkDescription: 'Герой двигается и влево (←), и вправо (→)',
    concepts: ['update(dt)', 'key_down', 'if и отступы'],
    designerTip: 'Проверь, чтобы силуэт персонажа хорошо читался внизу экрана и не обрезался у краёв.',
    starterCode: `# Подключаем игровой движок
from winter_game import game

# Ставим героя на экран: x=310 (середина), y=410 (низ)
player = game.create_sprite("player", x=310, y=410)
speed = 300  # скорость в пикселях за секунду

# Функция кадра — работает 60 раз в секунду
def update(dt):
    # Если нажата стрелка влево — уменьшаем x (-=)
    if game.key_down("LEFT"):
        player.x -= speed * dt

    # ТВОЙ ШАГ: допиши 2 строки для движения вправо ("RIGHT")


    # Не даём герою уехать за края поля (не меняй)
    if player.x < 0:
        player.x = 0
    if player.x > game.width - player.width:
        player.x = game.width - player.width
`,
    solutionCode: `from winter_game import game

player = game.create_sprite("player", x=310, y=410)
speed = 300

def update(dt):
    if game.key_down("LEFT"):
        player.x -= speed * dt

    if game.key_down("RIGHT"):
        player.x += speed * dt

    if player.x < 0:
        player.x = 0
    if player.x > game.width - player.width:
        player.x = game.width - player.width
`,
    validate: (code, ctx) => {
      if (ctx.errorCount > 0) return { passed: false, feedback: 'Сначала исправь ошибку, которую подсказала консоль.' };
      if (!ctx.hasUpdate) return { passed: false, feedback: 'Не удаляй строку def update(dt): — без неё герой не сможет двигаться.' };
      const hasRight = code.includes('"RIGHT"') || code.includes("'RIGHT'");
      const hasPlus = /player\.x\s*\+=/.test(code);
      if (!hasRight) {
        return { passed: false, feedback: 'Добавь проверку правой стрелки: if game.key_down("RIGHT"):' };
      }
      if (!hasPlus) {
        return { passed: false, feedback: 'Для движения вправо нужно прибавлять скорость: player.x += speed * dt' };
      }
      return { passed: true, feedback: 'Отлично! Попробуй подвигать героя стрелками ← и → (или кнопками под сценой).' };
    },
  },
  {
    id: 'task-2',
    index: 2,
    title: 'Подарок падает сверху',
    shortTitle: 'Падение',
    durationLabel: '5 мин',
    isOptional: false,
    goal: 'Давай заставим подарок падать сверху вниз и каждый раз появляться в новом месте!',
    why: 'В играх координата y растёт вниз (0 — верх, 520 — низ). Случайный x делает игру интереснее.',
    visualDiagram: 'respawn',
    explainIntro:
      'Давай научим подарок падать с неба. Наверху экрана y = 0, внизу y = 520. Значит, чтобы подарок летел вниз, нужно прибавлять (+=) к gift.y.',
    rememberRule: 'Разберём каждое слово в строчках падения:',
    rememberCode: 'gift.y += gift_speed * dt\ngift.x = random.randint(20, game.width - 60)',
    rememberAnnotatedLines: [
      {
        tokens: [
          { code: 'gift', label: 'подарок', tone: 'object' },
          { code: '.', label: 'его', tone: 'punctuation' },
          { code: 'y', label: 'высота (верх-низ)', tone: 'object' },
          { code: '+=', label: 'прибавить (опустить)', tone: 'operator' },
          { code: 'gift_speed', label: 'скорость падения (195)', tone: 'value' },
          { code: '*', label: 'умножить на', tone: 'operator' },
          { code: 'dt', label: 'время 1 кадра', tone: 'value' },
        ],
      },
      {
        tokens: [
          { code: 'if', label: 'Если', tone: 'keyword' },
          { code: 'gift.y', label: 'высота подарка', tone: 'object' },
          { code: '>', label: 'больше чем', tone: 'operator' },
          { code: 'game.height', label: 'низ экрана (520)', tone: 'value' },
          { code: ':', label: 'то делай ниже', tone: 'punctuation' },
        ],
      },
      {
        indent: 4,
        tokens: [
          { code: 'gift.x', label: 'место лево-право', tone: 'object' },
          { code: '=', label: 'положи число', tone: 'operator' },
          { code: 'random.randint', label: 'случайное число', tone: 'object' },
          { code: '(20, game.width - 60)', label: 'от левого до правого края', tone: 'value' },
        ],
      },
    ],
    rememberDetails: [
      {
        token: 'gift.y += gift_speed * dt',
        text: 'Ось y растёт сверху вниз (0 — потолок, 520 — пол). Поэтому прибавляя к gift.y кусочек скорости (gift_speed * dt), мы опускаем подарок вниз.',
      },
      {
        token: 'random.randint(20, game.width - 60)',
        text: 'randint переводится как «случайное целое число». Подарок сам выбирает новое место по ширине, чтобы не падать всё время в одну точку.',
      },
    ],
    rememberTranslation: 'Простыми словами: «Опускай подарок вниз за каждый кадр; если улетел за низ — верни наверх и выбери случайное место x».',
    needSteps: [
      'Прибавить скорость падения: gift.y += gift_speed * dt.',
      'Внутри if gift.y > game.height: заменить 300 на random.randint(20, game.width - 60).',
    ],
    commandBreakdown: [
      { token: 'gift.y', meaning: 'высота подарка (0 — верх, 520 — низ)' },
      { token: '+= gift_speed * dt', meaning: 'опускаем вниз на кусочек скорости за 1 кадр' },
      { token: 'random.randint(20, 580)', meaning: 'выбирает случайное число от 20 до 580' },
    ],
    hintIdea: 'Прибавь gift_speed * dt к gift.y и замени 300 в gift.x на random.randint(20, game.width - 60).',
    hintTemplate: 'gift.y += gift_speed * dt\n\nif gift.y > game.height:\n    gift.y = -40\n    gift.x = random.randint(20, ___)',
    hint: 'gift.y += gift_speed * dt\n\nif gift.y > game.height:\n    gift.y = -40\n    gift.x = random.randint(20, game.width - 60)',
    letWriteCodeIntro:
      'Допиши падение вниз под # ТВОЙ ШАГ 1 и случайное появление под # ТВОЙ ШАГ 2.',
    whereToWrite: 'Пиши в подсвеченной строке под # ТВОЙ ШАГ 1, затем обнови gift.x = 300.',
    writeSlotPrompt: 'пиши тут: прибавь к gift.y скорость gift_speed * dt',
    writeSlotFallbackAfter: 'player.x = game.width - player.width',
    writeSteps: [
      {
        id: 't2-s1',
        text: 'Под # ТВОЙ ШАГ 1 прибавь к gift.y скорость gift_speed * dt через +=.',
        check: (code) => /gift\.y\s*\+=/.test(activePythonCode(code)),
      },
      {
        id: 't2-s2',
        text: 'Под # ТВОЙ ШАГ 2 замени 300 на random.randint(20, game.width - 60).',
        check: (code) => /gift\.y\s*>\s*game\.height[\s\S]*random\.randint\(/.test(activePythonCode(code)),
      },
      {
        id: 't2-s3',
        text: 'Нажми «Проверить код» справа.',
        check: (_code, verified) => verified,
      },
    ],
    ghostHint: 'gift.y += gift_speed * dt',
    checkDescription: 'gift.y увеличивается и сбрасывается через random.randint',
    concepts: ['ось y', 'random.randint', 'границы экрана'],
    designerTip: 'Подарок должен хорошо отличаться по цвету и форме от фона даже в движении.',
    starterCode: `# random загадывает случайные числа, game рисует игру
import random
from winter_game import game

# Герой внизу, подарок наверху в случайном месте
player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=random.randint(20, 620), y=0)

speed = 300       # скорость героя
gift_speed = 195  # скорость подарка

def update(dt):
    if game.key_down("LEFT"):
        player.x -= speed * dt
    if game.key_down("RIGHT"):
        player.x += speed * dt
    if player.x < 0:
        player.x = 0
    if player.x > game.width - player.width:
        player.x = game.width - player.width

    # ТВОЙ ШАГ 1: прибавь gift_speed * dt к gift.y, чтобы подарок падал вниз


    # Если подарок ушёл ниже экрана — возвращаем наверх
    if gift.y > game.height:
        gift.y = -40
        # ТВОЙ ШАГ 2: замени 300 на random.randint(20, game.width - 60)
        gift.x = 300
`,
    solutionCode: `import random
from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=random.randint(20, 620), y=0)

speed = 300
gift_speed = 195

def update(dt):
    if game.key_down("LEFT"):
        player.x -= speed * dt
    if game.key_down("RIGHT"):
        player.x += speed * dt
    if player.x < 0:
        player.x = 0
    if player.x > game.width - player.width:
        player.x = game.width - player.width

    gift.y += gift_speed * dt

    if gift.y > game.height:
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)
`,
    validate: (code, ctx) => {
      if (ctx.errorCount > 0) return { passed: false, feedback: 'Сначала исправь ошибку, указанную в консоли.' };
      if (!/gift\.y\s*\+=/.test(code)) {
        return { passed: false, feedback: 'Добавь строку падения подарка: gift.y += gift_speed * dt' };
      }
      const afterIf = code.split('gift.y > game.height')[1] || '';
      if (!afterIf.includes('random.randint')) {
        return { passed: false, feedback: 'Внутри if gift.y > game.height: замени 300 на random.randint(20, game.width - 60).' };
      }
      return { passed: true, feedback: 'Подарок падает сверху в случайных местах! Теперь научимся его ловить.' };
    },
  },
  {
    id: 'task-3',
    index: 3,
    title: 'Поимка подарка и очки',
    shortTitle: 'Очки и звук',
    durationLabel: '5 мин',
    isOptional: false,
    goal: 'Когда герой касается подарка — прибавим 1 очко, покажем «+1» и включим звонкий звук.',
    why: 'Игрок сразу видит и слышит награду за каждый пойманный подарок.',
    visualDiagram: 'overlap',
    explainIntro:
      'Давай научим героя ловить подарки! Когда картинки героя и подарка касаются (game.overlaps), мы прибавляем 1 к очкам, показываем надпись "+1" и включаем звук.',
    rememberRule: 'Разберём каждое слово для поимки:',
    rememberCode: 'score += 1\ngame.popup("+1", gift.x + 24, gift.y)\ngame.play_sound("catch")',
    rememberAnnotatedLines: [
      {
        tokens: [
          { code: 'if', label: 'Если', tone: 'keyword' },
          { code: 'game.overlaps', label: 'коснулись друг друга', tone: 'object' },
          { code: '(player, gift)', label: 'герой и подарок', tone: 'value' },
          { code: ':', label: 'то делай ниже', tone: 'punctuation' },
        ],
      },
      {
        indent: 4,
        tokens: [
          { code: 'score', label: 'счёт очков', tone: 'object' },
          { code: '+=', label: 'прибавить', tone: 'operator' },
          { code: '1', label: 'одно очко', tone: 'value' },
        ],
      },
      {
        indent: 4,
        tokens: [
          { code: 'game.popup', label: 'всплывающая надпись', tone: 'object' },
          { code: '("+1",', label: 'текст "+1"', tone: 'value' },
          { code: 'gift.x + 24, gift.y)', label: 'прямо над подарком', tone: 'value' },
        ],
      },
      {
        indent: 4,
        tokens: [
          { code: 'game.play_sound', label: 'включить звук', tone: 'object' },
          { code: '("catch")', label: 'звук поимки', tone: 'value' },
        ],
      },
    ],
    rememberDetails: [
      {
        token: 'gift.x + 24, gift.y',
        text: 'Первые два числа после "+1" говорят, в какой точке экрана показать надпись: чуть правее края подарка (+24, ровно по его центру) и на его высоте gift.y.',
      },
    ],
    rememberTranslation: 'Простыми словами: «Если герой коснулся подарка — прибавь 1 очко, покажи "+1" над ним и включи звук catch».',
    needSteps: [
      'Увеличить очки на 1: score += 1.',
      'Показать летающее "+1": game.popup("+1", gift.x + 24, gift.y).',
      'Включить звук поимки: game.play_sound("catch").',
    ],
    commandBreakdown: [
      { token: 'if game.overlaps(player, gift):', meaning: 'если герой коснулся подарка' },
      { token: 'score += 1', meaning: 'прибавляет 1 очко к счёту' },
      { token: 'game.popup("+1", x, y)', meaning: 'показывает "+1" в точке (x, y)' },
      { token: 'game.play_sound("catch")', meaning: 'включает звук поимки' },
    ],
    hintIdea: 'Пиши внутри if game.overlaps(player, gift): с отступом 8 пробелов.',
    hintTemplate: 'if game.overlaps(player, gift):\n    score += ___\n    game.popup("+1", gift.x + 24, gift.y)\n    game.play_sound("catch")',
    hint: 'score += 1\ngame.popup("+1", gift.x + 24, gift.y)\ngame.play_sound("catch")',
    letWriteCodeIntro:
      'Внутри if game.overlaps(player, gift): прибавь 1 очко, покажи "+1" и звук "catch".',
    whereToWrite: 'Пиши с отступом 8 пробелов в подсвеченной зоне внутри if game.overlaps(player, gift):',
    writeSlotPrompt: 'пиши тут: увеличь score на 1, покажи popup("+1", ...) и звук "catch"',
    writeSlotFallbackAfter: 'if game.overlaps(player, gift):',
    writeSteps: [
      {
        id: 't3-s1',
        text: 'Прибавь 1 к переменной score через +=.',
        check: (code) => /score\s*\+=\s*1/.test(activePythonCode(code)) || /score\s*=\s*score\s*\+/.test(activePythonCode(code)),
      },
      {
        id: 't3-s2',
        text: 'Покажи "+1" над подарком (gift.x + 24, gift.y) через game.popup(...).',
        check: (code) => /game\.popup\(/.test(activePythonCode(code)),
      },
      {
        id: 't3-s3',
        text: 'Включи звук "catch" через game.play_sound(...).',
        check: (code) => /game\.play_sound\(\s*["']catch["']\s*\)/.test(activePythonCode(code)),
      },
      {
        id: 't3-s4',
        text: 'Нажми «Проверить код» справа.',
        check: (_code, verified) => verified,
      },
    ],
    ghostHint: 'score += 1\n        game.popup("+1", gift.x + 24, gift.y)\n        game.play_sound("catch")',
    checkDescription: 'При касании подарка растёт score и всплывает «+1»',
    concepts: ['overlaps()', 'score += 1', 'popup и звук'],
    designerTip: 'Проверь, что при поимке подарок не сливается со всплывающей надписью «+1».',
    starterCode: `import random
from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=random.randint(20, 620), y=0)

score = 0  # в начале игры 0 очков
speed = 300
gift_speed = 200

def update(dt):
    global score  # разрешаем менять общую переменную score
    if game.key_down("LEFT"):
        player.x -= speed * dt
    if game.key_down("RIGHT"):
        player.x += speed * dt
    if player.x < 0:
        player.x = 0
    if player.x > game.width - player.width:
        player.x = game.width - player.width

    gift.y += gift_speed * dt

    # Если герой (player) коснулся подарка (gift):
    if game.overlaps(player, gift):
        # ТВОЙ ШАГ: прибавь 1 к score, покажи popup("+1", gift.x + 24, gift.y)
        # и включи звук game.play_sound("catch")

        # Переносим подарок обратно наверх
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)
        print("Очки:", score)

    if gift.y > game.height:
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)
`,
    solutionCode: `import random
from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=random.randint(20, 620), y=0)

score = 0
speed = 300
gift_speed = 200

def update(dt):
    global score
    if game.key_down("LEFT"):
        player.x -= speed * dt
    if game.key_down("RIGHT"):
        player.x += speed * dt
    if player.x < 0:
        player.x = 0
    if player.x > game.width - player.width:
        player.x = game.width - player.width

    gift.y += gift_speed * dt

    if game.overlaps(player, gift):
        score += 1
        game.popup("+1", gift.x + 24, gift.y)
        game.play_sound("catch")
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)
        print("Очки:", score)

    if gift.y > game.height:
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)
`,
    validate: (code, ctx) => {
      if (ctx.errorCount > 0) return { passed: false, feedback: 'Исправь ошибку, которую показала консоль.' };
      if (!/score\s*\+=\s*1/.test(code) && !/score\s*=\s*score\s*\+/.test(code)) {
        return { passed: false, feedback: 'Внутри if game.overlaps(player, gift): добавь строку score += 1' };
      }
      if (!code.includes('popup')) {
        return { passed: false, feedback: 'Добавь всплывающий отклик: game.popup("+1", gift.x + 24, gift.y)' };
      }
      return { passed: true, feedback: 'Поймай подарок на сцене — увидишь искры, «+1» и услышишь звон!' };
    },
  },
  {
    id: 'task-4',
    index: 4,
    title: 'Опасная льдина и жизни',
    shortTitle: 'Льдина и жизни',
    durationLabel: '5 мин',
    isOptional: false,
    goal: 'Сделай так, чтобы жизнь отнималась ТОЛЬКО при столкновении со льдиной (hazard).',
    why: 'Пропущенный подарок жизнь не забирает — играть честно и интересно.',
    visualDiagram: 'hazard',
    explainIntro:
      'Давай добавим в игру опасную льдину! Если подарок пролетел мимо — сердечки остаются. Жизнь отнимается только тогда, когда герой врезался в льдину (hazard).',
    rememberRule: 'Разберём каждое слово при столкновении со льдиной:',
    rememberCode: 'lives -= 1\ngame.shake()\ngame.play_sound("hit")',
    rememberAnnotatedLines: [
      {
        tokens: [
          { code: 'if', label: 'Если', tone: 'keyword' },
          { code: 'game.overlaps', label: 'коснулись друг друга', tone: 'object' },
          { code: '(player, hazard)', label: 'герой и льдина', tone: 'value' },
          { code: ':', label: 'то делай ниже', tone: 'punctuation' },
        ],
      },
      {
        indent: 4,
        tokens: [
          { code: 'lives', label: 'сердечки (жизни)', tone: 'object' },
          { code: '-=', label: 'отнять', tone: 'operator' },
          { code: '1', label: 'одну жизнь', tone: 'value' },
        ],
      },
      {
        indent: 4,
        tokens: [
          { code: 'game.shake', label: 'встряхнуть экран', tone: 'object' },
          { code: '()', label: 'запустить команду', tone: 'punctuation' },
        ],
      },
      {
        indent: 4,
        tokens: [
          { code: 'game.play_sound', label: 'включить звук', tone: 'object' },
          { code: '("hit")', label: 'звук удара', tone: 'value' },
        ],
      },
    ],
    rememberDetails: [
      {
        token: 'hazard',
        text: 'Слово hazard значит «опасность». От неё мы отнимаем сердечко (lives -= 1), а при пропуске подарка lives не трогаем.',
      },
      {
        token: 'game.shake()',
        text: 'Пустые скобки () в конце команды означают «выполни действие прямо сейчас». Экран слегка качнётся, чтобы удар сразу ощущался.',
      },
    ],
    rememberTranslation: 'Простыми словами: «Если герой задел льдину — отними 1 жизнь, встряхни экран и включи звук удара hit».',
    needSteps: [
      'Отнять 1 сердечко: lives -= 1.',
      'Встряхнуть экран командой game.shake().',
      'Включить звук удара: game.play_sound("hit").',
    ],
    commandBreakdown: [
      { token: 'if game.overlaps(player, hazard):', meaning: 'если герой коснулся льдины' },
      { token: 'lives -= 1', meaning: 'отнимает 1 сердечко' },
      { token: 'game.shake()', meaning: 'встряска экрана при ударе' },
      { token: 'game.play_sound("hit")', meaning: 'звук удара' },
    ],
    hintIdea: 'Пиши внутри if game.overlaps(player, hazard): с отступом 8 пробелов.',
    hintTemplate: 'if game.overlaps(player, hazard):\n    lives -= ___\n    game.shake()\n    game.play_sound("hit")',
    hint: 'lives -= 1\ngame.shake()\ngame.popup("-1 жизнь", hazard.x + 24, hazard.y)\ngame.play_sound("hit")',
    letWriteCodeIntro:
      'Внутри if game.overlaps(player, hazard): отними 1 жизнь, добавь встряску и звук "hit".',
    whereToWrite: 'Пиши с отступом 8 пробелов в подсвеченной зоне внутри if game.overlaps(player, hazard):',
    writeSlotPrompt: 'пиши тут: отними 1 от lives, вызови game.shake() и звук "hit"',
    writeSlotFallbackAfter: 'if game.overlaps(player, hazard):',
    writeSteps: [
      {
        id: 't4-s1',
        text: 'Отними 1 от переменной lives через -=.',
        check: (code) => {
          const part = activePythonCode(code).split('overlaps(player, hazard)')[1] || '';
          return /lives\s*-=\s*1/.test(part);
        },
      },
      {
        id: 't4-s2',
        text: 'Вызови встряску экрана game.shake().',
        check: (code) => {
          const part = activePythonCode(code).split('overlaps(player, hazard)')[1] || '';
          return /game\.shake\(\)/.test(part);
        },
      },
      {
        id: 't4-s3',
        text: 'Включи звук "hit" через game.play_sound(...).',
        check: (code) => {
          const part = activePythonCode(code).split('overlaps(player, hazard)')[1] || '';
          return /game\.play_sound\(\s*["']hit["']\s*\)/.test(part);
        },
      },
      {
        id: 't4-s4',
        text: 'Нажми «Проверить код» справа.',
        check: (_code, verified) => verified,
      },
    ],
    ghostHint: 'lives -= 1\n        game.shake()\n        game.play_sound("hit")',
    checkDescription: 'Удар по hazard отнимает 1 жизнь и встряхивает сцену',
    concepts: ['hazard', 'lives -= 1', 'game.shake()'],
    designerTip: 'Опасная льдина должна иметь острый силуэт и контрастный красный оттенок, чтобы не путаться с подарком.',
    starterCode: `import random
from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=180, y=0)
# Создаём опасную льдину ("hazard") высоко над экраном
hazard = game.create_sprite("hazard", x=460, y=-180)

score = 0
lives = 3          # даём игроку 3 сердечка
speed = 310
gift_speed = 200
hazard_speed = 215 # льдина падает чуть быстрее подарка

def update(dt):
    global score, lives
    if game.key_down("LEFT"):
        player.x -= speed * dt
    if game.key_down("RIGHT"):
        player.x += speed * dt
    if player.x < 0:
        player.x = 0
    if player.x > game.width - player.width:
        player.x = game.width - player.width

    # Падение и поимка подарка
    gift.y += gift_speed * dt
    if game.overlaps(player, gift):
        score += 1
        game.popup("+1", gift.x + 24, gift.y)
        game.play_sound("catch")
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)
    # Пропуск подарка просто возвращает его наверх (жизнь не снимаем!)
    if gift.y > game.height:
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)

    # Падение опасной льдины
    hazard.y += hazard_speed * dt
    # Если герой столкнулся со льдиной:
    if game.overlaps(player, hazard):
        # ТВОЙ ШАГ: отними 1 жизнь (lives -= 1), добавь game.shake()
        # и звук game.play_sound("hit")

        # Убираем льдину обратно высоко наверх
        hazard.y = -200
        hazard.x = random.randint(20, game.width - 60)
        print("Осталось жизней:", lives)
    if hazard.y > game.height:
        hazard.y = -160
        hazard.x = random.randint(20, game.width - 60)

    # Обновляем цифры очков и сердечки на экране
    game.set_hud(score=score, lives=lives)
`,
    solutionCode: `import random
from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=180, y=0)
hazard = game.create_sprite("hazard", x=460, y=-180)

score = 0
lives = 3
speed = 310
gift_speed = 200
hazard_speed = 215

def update(dt):
    global score, lives
    if game.key_down("LEFT"):
        player.x -= speed * dt
    if game.key_down("RIGHT"):
        player.x += speed * dt
    if player.x < 0:
        player.x = 0
    if player.x > game.width - player.width:
        player.x = game.width - player.width

    gift.y += gift_speed * dt
    if game.overlaps(player, gift):
        score += 1
        game.popup("+1", gift.x + 24, gift.y)
        game.play_sound("catch")
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)
    if gift.y > game.height:
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)

    hazard.y += hazard_speed * dt
    if game.overlaps(player, hazard):
        lives -= 1
        game.shake()
        game.popup("-1 жизнь", hazard.x + 24, hazard.y)
        game.play_sound("hit")
        hazard.y = -200
        hazard.x = random.randint(20, game.width - 60)
        print("Осталось жизней:", lives)
    if hazard.y > game.height:
        hazard.y = -160
        hazard.x = random.randint(20, game.width - 60)

    game.set_hud(score=score, lives=lives)
`,
    validate: (code, ctx) => {
      if (ctx.errorCount > 0) return { passed: false, feedback: 'Сначала исправь ошибку в консоли.' };
      if (!ctx.sprites.some((s) => s.role === 'hazard')) {
        return { passed: false, feedback: 'Не удаляй опасный предмет hazard — он нужен для потери жизней.' };
      }
      const hazardSection = code.split('overlaps(player, hazard)')[1] || '';
      if (!/lives\s*-=\s*1/.test(hazardSection)) {
        return { passed: false, feedback: 'Внутри if game.overlaps(player, hazard): напиши lives -= 1' };
      }
      if (!hazardSection.includes('shake')) {
        return { passed: false, feedback: 'Добавь встряску при ударе: game.shake() — она также защищает от двойного списания жизни.' };
      }
      return { passed: true, feedback: 'Отлично! Теперь жизни уходят только от столкновения со льдиной.' };
    },
  },
  {
    id: 'task-5',
    index: 5,
    title: 'Счёт на экране и конец игры',
    shortTitle: 'HUD и финал',
    durationLabel: '5 мин',
    isOptional: false,
    goal: 'Покажи очки и сердечки на экране и останови игру, когда жизни закончатся.',
    why: 'Игрок всегда видит свой счёт сверху, а при 0 жизней открывается финал.',
    visualDiagram: 'end',
    explainIntro:
      'Давай выведем очки и сердечки прямо на экран, чтобы игрок видел свой счёт. А когда сердечки закончатся (lives <= 0) — игра остановится и покажет экран финала.',
    rememberRule: 'Разберём каждое слово для счёта и конца игры:',
    rememberCode: 'game.set_hud(score=score, lives=lives)\nif lives <= 0:\n    game.end("Игра окончена!")',
    rememberAnnotatedLines: [
      {
        tokens: [
          { code: 'game.set_hud', label: 'нарисовать панель сверху', tone: 'object' },
          { code: '(score=score,', label: 'показать наши очки', tone: 'value' },
          { code: 'lives=lives)', label: 'показать наши сердечки', tone: 'value' },
        ],
      },
      {
        tokens: [
          { code: 'if', label: 'Если', tone: 'keyword' },
          { code: 'lives', label: 'жизни', tone: 'object' },
          { code: '<=', label: 'меньше или равно', tone: 'operator' },
          { code: '0', label: 'нулю', tone: 'value' },
          { code: ':', label: 'то делай ниже', tone: 'punctuation' },
        ],
      },
      {
        indent: 4,
        tokens: [
          { code: 'game.end', label: 'остановить игру', tone: 'object' },
          { code: '("Игра окончена!")', label: 'надпись на экране финала', tone: 'value' },
        ],
      },
    ],
    rememberDetails: [
      {
        token: 'score=score, lives=lives',
        text: 'Первое слово до «=» — окошко на панели экрана, а слово после «=» — наша коробочка с числом из кода.',
      },
      {
        token: '<=',
        text: 'Значок <= читается «меньше или равно». Если сердечек стало 0 (или вдруг меньше нуля), условие сразу сработает и откроет финал.',
      },
    ],
    rememberTranslation: 'Простыми словами: «Нарисуй сверху очки и сердечки; а если сердечек осталось 0 или меньше — останови игру».',
    needSteps: [
      'Вывести очки и сердечки: game.set_hud(score=score, lives=lives).',
      'Написать условие конца: if lives <= 0:.',
      'Со сдвигом (Tab) остановить игру: game.end("Игра окончена!").',
    ],
    commandBreakdown: [
      { token: 'game.set_hud(...)', meaning: 'показывает очки и сердечки сверху экрана' },
      { token: 'if lives <= 0:', meaning: 'если жизней 0 или меньше' },
      { token: 'game.end("Игра окончена!")', meaning: 'показывает финальный экран' },
    ],
    hintIdea: 'В конце update(dt) вызови game.set_hud(score=score, lives=lives) и проверь if lives <= 0:.',
    hintTemplate: 'game.set_hud(score=score, lives=lives)\nif lives <= 0:\n    game.end("Игра окончена!")',
    hint: 'game.set_hud(score=score, lives=lives)\nif lives <= 0:\n    game.end("Игра окончена!")',
    letWriteCodeIntro:
      'В самом низу update(dt) покажи очки и сердечки и добавь остановку при 0 жизней.',
    whereToWrite: 'Пиши под # ТВОЙ ШАГ с отступом 4 пробела (или убери знак # перед 3 строками ниже).',
    writeSlotPrompt: 'пиши тут: вызови game.set_hud(...) и добавь if lives <= 0: с game.end(...)',
    writeSlotFallbackAfter: 'hazard.x = random.randint(20, game.width - 60)',
    writeSteps: [
      {
        id: 't5-s1',
        text: 'Вызови game.set_hud(score=score, lives=lives).',
        check: (code) => activePythonCode(code).includes('set_hud'),
      },
      {
        id: 't5-s2',
        text: 'Ниже напиши if lives <= 0: с двоеточием в конце.',
        check: (code) => /if\s+lives\s*<=\s*0\s*:/.test(activePythonCode(code)),
      },
      {
        id: 't5-s3',
        text: 'Со сдвигом (Tab) останови игру через game.end("Игра окончена!").',
        check: (code) => activePythonCode(code).includes('game.end'),
      },
      {
        id: 't5-s4',
        text: 'Нажми «Проверить код» справа.',
        check: (_code, verified) => verified,
      },
    ],
    ghostHint: 'game.set_hud(score=score, lives=lives)\n    if lives <= 0:\n        game.end("Игра окончена!")',
    checkDescription: 'Работают HUD и завершение игры при lives <= 0',
    concepts: ['HUD', 'game.end()', 'законченная игра'],
    designerTip: 'Оставь верхние углы фона чуть спокойнее — там отображаются очки и сердечки жизней.',
    starterCode: `import random
from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=180, y=0)
hazard = game.create_sprite("hazard", x=460, y=-180)

score = 0
lives = 3
speed = 310
gift_speed = 205
hazard_speed = 220

def update(dt):
    global score, lives
    if game.key_down("LEFT"):
        player.x -= speed * dt
    if game.key_down("RIGHT"):
        player.x += speed * dt
    if player.x < 0:
        player.x = 0
    if player.x > game.width - player.width:
        player.x = game.width - player.width

    gift.y += gift_speed * dt
    if game.overlaps(player, gift):
        score += 1
        game.popup("+1", gift.x + 24, gift.y)
        game.play_sound("catch")
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)
    if gift.y > game.height:
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)

    hazard.y += hazard_speed * dt
    if game.overlaps(player, hazard):
        lives -= 1
        game.shake()
        game.popup("-1 жизнь", hazard.x + 24, hazard.y)
        game.play_sound("hit")
        hazard.y = -200
        hazard.x = random.randint(20, game.width - 60)
    if hazard.y > game.height:
        hazard.y = -160
        hazard.x = random.randint(20, game.width - 60)

    # ТВОЙ ШАГ: выведи HUD (очки и сердечки) и останови игру при 0 жизней


    # Подсказка: можешь написать сам выше или убрать знак # перед этими 3 строками:
    # game.set_hud(score=score, lives=lives)
    # if lives <= 0:
    #     game.end("Игра окончена!")
`,
    solutionCode: `import random
from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=180, y=0)
hazard = game.create_sprite("hazard", x=460, y=-180)

score = 0
lives = 3
speed = 310
gift_speed = 205
hazard_speed = 220

def update(dt):
    global score, lives
    if game.key_down("LEFT"):
        player.x -= speed * dt
    if game.key_down("RIGHT"):
        player.x += speed * dt
    if player.x < 0:
        player.x = 0
    if player.x > game.width - player.width:
        player.x = game.width - player.width

    gift.y += gift_speed * dt
    if game.overlaps(player, gift):
        score += 1
        game.popup("+1", gift.x + 24, gift.y)
        game.play_sound("catch")
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)
    if gift.y > game.height:
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)

    hazard.y += hazard_speed * dt
    if game.overlaps(player, hazard):
        lives -= 1
        game.shake()
        game.popup("-1 жизнь", hazard.x + 24, hazard.y)
        game.play_sound("hit")
        hazard.y = -200
        hazard.x = random.randint(20, game.width - 60)
    if hazard.y > game.height:
        hazard.y = -160
        hazard.x = random.randint(20, game.width - 60)

    game.set_hud(score=score, lives=lives)
    if lives <= 0:
        game.end("Игра окончена!")
`,
    validate: (code, ctx) => {
      if (ctx.errorCount > 0) return { passed: false, feedback: 'Исправь ошибку, которую показала консоль.' };
      const activeCode = code
        .split('\n')
        .filter((l) => !l.trim().startsWith('#'))
        .join('\n');
      if (!activeCode.includes('set_hud')) {
        return { passed: false, feedback: 'Раскомментируй или напиши строку: game.set_hud(score=score, lives=lives)' };
      }
      if (!activeCode.includes('game.end')) {
        return { passed: false, feedback: 'Добавь финал игры: if lives <= 0: и строку с отступом game.end("Игра окончена!")' };
      }
      return { passed: true, feedback: 'Базовая игра полностью готова! Теперь можно открыть Мастерскую графики или попробовать PRO-шаги.' };
    },
  },

  // ============== 3 OPTIONAL PRO STEPS (~8–12 MIN) ==============
  {
    id: 'task-pro-bonus',
    index: 6,
    title: 'PRO: Золотой бонус (+3 очка)',
    shortTitle: 'Бонус +3',
    durationLabel: '4 мин',
    isOptional: true,
    goal: 'Добавь золотую звезду (bonus), которая приносит сразу +3 очка и яркий звук!',
    why: 'Редкая награда делает игру интереснее: хочется рискнуть и поймать звезду.',
    visualDiagram: 'bonus',
    explainIntro:
      'Давай добавим редкую золотую звезду! Она падает быстрее обычного подарка, зато за неё герой получает сразу +3 очка и праздничный звук.',
    rememberRule: 'Разберём каждое слово для золотой звезды:',
    rememberCode: 'score += 3\ngame.popup("+3", bonus.x + 24, bonus.y)\ngame.play_sound("bonus")',
    rememberAnnotatedLines: [
      {
        tokens: [
          { code: 'if', label: 'Если', tone: 'keyword' },
          { code: 'game.overlaps', label: 'коснулись', tone: 'object' },
          { code: '(player, bonus)', label: 'герой и звезда', tone: 'value' },
          { code: ':', label: 'то делай ниже', tone: 'punctuation' },
        ],
      },
      {
        indent: 4,
        tokens: [
          { code: 'score', label: 'счёт очков', tone: 'object' },
          { code: '+=', label: 'прибавить', tone: 'operator' },
          { code: '3', label: 'сразу три очка', tone: 'value' },
        ],
      },
      {
        indent: 4,
        tokens: [
          { code: 'game.popup', label: 'всплывающая надпись', tone: 'object' },
          { code: '("+3", bonus.x + 24, bonus.y)', label: '"+3" над звездой', tone: 'value' },
        ],
      },
      {
        indent: 4,
        tokens: [
          { code: 'game.play_sound', label: 'включить звук', tone: 'object' },
          { code: '("bonus")', label: 'звук звезды', tone: 'value' },
        ],
      },
    ],
    rememberTranslation: 'Простыми словами: «Если герой поймал звезду — прибавь 3 очка, покажи "+3" и включи звук bonus».',
    needSteps: [
      'Прибавить 3 очка: score += 3.',
      'Показать надпись "+3": game.popup("+3", bonus.x + 24, bonus.y).',
      'Включить звук: game.play_sound("bonus").',
    ],
    commandBreakdown: [
      { token: 'if game.overlaps(player, bonus):', meaning: 'если герой поймал золотую звезду' },
      { token: 'score += 3', meaning: 'даёт +3 очка' },
      { token: 'game.play_sound("bonus")', meaning: 'включает звук звезды' },
    ],
    hintIdea: 'Пиши внутри if game.overlaps(player, bonus): с отступом 8 пробелов.',
    hintTemplate: 'if game.overlaps(player, bonus):\n    score += 3\n    game.popup("+3", bonus.x + 24, bonus.y)\n    game.play_sound("bonus")',
    hint: 'score += 3\ngame.popup("+3", bonus.x + 24, bonus.y)\ngame.play_sound("bonus")',
    letWriteCodeIntro:
      'Внутри if game.overlaps(player, bonus): добавь +3 очка, надпись "+3" и звук "bonus".',
    whereToWrite: 'Пиши с отступом 8 пробелов в подсвеченной зоне внутри if game.overlaps(player, bonus):',
    writeSlotPrompt: 'пиши тут: добавь 3 очка к score, покажи popup("+3", ...) и звук "bonus"',
    writeSlotFallbackAfter: 'if game.overlaps(player, bonus):',
    writeSteps: [
      {
        id: 't6-s1',
        text: 'Увеличь score на 3 через +=.',
        check: (code) => {
          const part = activePythonCode(code).split('overlaps(player, bonus)')[1] || '';
          return /score\s*\+=\s*3/.test(part);
        },
      },
      {
        id: 't6-s2',
        text: 'Покажи "+3" через game.popup("+3", bonus.x + 24, bonus.y).',
        check: (code) => {
          const part = activePythonCode(code).split('overlaps(player, bonus)')[1] || '';
          return /game\.popup\(/.test(part);
        },
      },
      {
        id: 't6-s3',
        text: 'Включи звук "bonus" через game.play_sound(...).',
        check: (code) => {
          const part = activePythonCode(code).split('overlaps(player, bonus)')[1] || '';
          return /game\.play_sound\(\s*["']bonus["']\s*\)/.test(part);
        },
      },
      {
        id: 't6-s4',
        text: 'Нажми «Проверить код» справа.',
        check: (_code, verified) => verified,
      },
    ],
    ghostHint: 'score += 3\n        game.popup("+3", bonus.x + 24, bonus.y)\n        game.play_sound("bonus")',
    checkDescription: 'На сцене есть bonus, при касании даёт +3 очка',
    concepts: ['баланс наград', 'разные звуки'],
    designerTip: 'Используй тёплое золотое свечение для звезды, чтобы она сразу выделялась на фоне.',
    starterCode: `import random
from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=160, y=0)
# Создаём редкую золотую звезду высоко над экраном (y=-340)
bonus = game.create_sprite("bonus", x=340, y=-340)
hazard = game.create_sprite("hazard", x=500, y=-180)

score = 0
lives = 3
speed = 320
gift_speed = 205

def update(dt):
    global score, lives
    if game.key_down("LEFT"):
        player.x -= speed * dt
    if game.key_down("RIGHT"):
        player.x += speed * dt
    if player.x < 0:
        player.x = 0
    if player.x > game.width - player.width:
        player.x = game.width - player.width

    gift.y += gift_speed * dt
    if game.overlaps(player, gift):
        score += 1
        game.popup("+1", gift.x + 24, gift.y)
        game.play_sound("catch")
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)
    if gift.y > game.height:
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)

    # Бонус летит чуть быстрее подарка (+35)
    bonus.y += (gift_speed + 35) * dt
    # Если герой поймал золотую звезду:
    if game.overlaps(player, bonus):
        # ТВОЙ ШАГ: дай +3 очка, popup("+3", bonus.x + 24, bonus.y) и звук "bonus"

        bonus.y = -360
        bonus.x = random.randint(30, game.width - 70)
    if bonus.y > game.height:
        bonus.y = -360
        bonus.x = random.randint(30, game.width - 70)

    hazard.y += (gift_speed + 15) * dt
    if game.overlaps(player, hazard):
        lives -= 1
        game.shake()
        game.popup("-1 жизнь", hazard.x + 24, hazard.y)
        game.play_sound("hit")
        hazard.y = -220
        hazard.x = random.randint(20, game.width - 60)
    if hazard.y > game.height:
        hazard.y = -180
        hazard.x = random.randint(20, game.width - 60)

    game.set_hud(score=score, lives=lives)
    if lives <= 0:
        game.end("Игра окончена!")
`,
    solutionCode: `import random
from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=160, y=0)
bonus = game.create_sprite("bonus", x=340, y=-340)
hazard = game.create_sprite("hazard", x=500, y=-180)

score = 0
lives = 3
speed = 320
gift_speed = 205

def update(dt):
    global score, lives
    if game.key_down("LEFT"):
        player.x -= speed * dt
    if game.key_down("RIGHT"):
        player.x += speed * dt
    if player.x < 0:
        player.x = 0
    if player.x > game.width - player.width:
        player.x = game.width - player.width

    gift.y += gift_speed * dt
    if game.overlaps(player, gift):
        score += 1
        game.popup("+1", gift.x + 24, gift.y)
        game.play_sound("catch")
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)
    if gift.y > game.height:
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)

    bonus.y += (gift_speed + 35) * dt
    if game.overlaps(player, bonus):
        score += 3
        game.popup("+3", bonus.x + 24, bonus.y)
        game.play_sound("bonus")
        bonus.y = -360
        bonus.x = random.randint(30, game.width - 70)
    if bonus.y > game.height:
        bonus.y = -360
        bonus.x = random.randint(30, game.width - 70)

    hazard.y += (gift_speed + 15) * dt
    if game.overlaps(player, hazard):
        lives -= 1
        game.shake()
        game.popup("-1 жизнь", hazard.x + 24, hazard.y)
        game.play_sound("hit")
        hazard.y = -220
        hazard.x = random.randint(20, game.width - 60)
    if hazard.y > game.height:
        hazard.y = -180
        hazard.x = random.randint(20, game.width - 60)

    game.set_hud(score=score, lives=lives)
    if lives <= 0:
        game.end("Игра окончена!")
`,
    validate: (code, ctx) => {
      if (ctx.errorCount > 0) return { passed: false, feedback: 'Исправь ошибку в консоли.' };
      const bonusPart = code.split('overlaps(player, bonus)')[1] || '';
      if (!/score\s*\+=\s*3/.test(bonusPart)) {
        return { passed: false, feedback: 'Внутри блока bonus добавь score += 3' };
      }
      return { passed: true, feedback: 'Золотая звезда подключена! +3 очка и праздничный звук готовы.' };
    },
  },
  {
    id: 'task-pro-combo',
    index: 7,
    title: 'PRO: Ускорение и комбо-серия',
    shortTitle: 'Комбо и скорость',
    durationLabel: '4 мин',
    isOptional: true,
    goal: 'Сделай так, чтобы с ростом очков подарки падали быстрее, но не быстрее 340.',
    why: 'Плавное ускорение не даёт заскучать, а ограничение min(340, ...) не даёт игре стать невозможной.',
    visualDiagram: 'speed',
    explainIntro:
      'Давай сделаем игру интереснее: чем больше очков, тем быстрее падают подарки! Чтобы скорость не стала слишком безумной, ставим потолок 340 командой min(340, ...).',
    rememberRule: 'Разберём каждое слово в формуле скорости:',
    rememberCode: 'gift_speed = min(340, 195 + score * 4)',
    rememberAnnotatedLines: [
      {
        tokens: [
          { code: 'gift_speed', label: 'скорость подарков', tone: 'object' },
          { code: '=', label: 'сделать равной', tone: 'operator' },
          { code: 'min', label: 'меньшее число из', tone: 'keyword' },
          { code: '(340,', label: 'потолок 340 или', tone: 'value' },
          { code: '195 + score * 4)', label: '195 + очки × 4', tone: 'value' },
        ],
      },
    ],
    rememberDetails: [
      {
        token: 'min(340, 195 + score * 4)',
        text: 'Сначала компьютер считает 195 + score × 4. Например, при 10 очках выйдет 235. Потом команда min выбирает меньшее из чисел (340 или 235), чтобы игра никогда не ускорялась быстрее 340.',
      },
    ],
    rememberTranslation: 'Простыми словами: «Скорость подарков = 195 + 4 за каждое очко, но не быстрее 340».',
    needSteps: [
      'Заменить 200 в строке gift_speed = 200 на min(340, 195 + score * 4).',
      'Убедиться, что внизу в game.set_hud(...) передаётся combo=combo.',
    ],
    commandBreakdown: [
      { token: 'min(340, 195 + score * 4)', meaning: 'ускоряет падение, но не быстрее 340' },
      { token: 'combo += 1', meaning: 'считает поимки подряд' },
      { token: 'set_hud(..., combo=combo)', meaning: 'показывает серию комбо' },
    ],
    hintIdea: 'Замени 200 в gift_speed = 200 на min(340, 195 + score * 4).',
    hintTemplate: 'gift_speed = min(340, 195 + score * 4)',
    hint: 'gift_speed = min(340, 195 + score * 4)\ngame.set_hud(score=score, lives=lives, combo=combo)',
    letWriteCodeIntro:
      'Замени число 200 в строке gift_speed = 200 на формулу min(340, 195 + score * 4).',
    whereToWrite: 'Измени подсвеченную строку gift_speed = 200 в начале update(dt).',
    writeSlotPrompt: 'замени число 200 на формулу min(340, 195 + score * 4)',
    writeSlotFallbackAfter: 'global score, lives, combo',
    writeSteps: [
      {
        id: 't7-s1',
        text: 'Замени 200 на формулу min(340, 195 + score * 4).',
        check: (code) => {
          const clean = activePythonCode(code);
          return clean.includes('min(') && clean.includes('score *');
        },
      },
      {
        id: 't7-s2',
        text: 'Проверь, что внизу в game.set_hud(...) есть combo=combo.',
        check: (code) => {
          const clean = activePythonCode(code);
          return clean.includes('combo=combo') || clean.includes(', combo)');
        },
      },
      {
        id: 't7-s3',
        text: 'Нажми «Проверить код» справа.',
        check: (_code, verified) => verified,
      },
    ],
    ghostHint: 'gift_speed = min(340, 195 + score * 4)',
    checkDescription: 'Используются min() для ускорения и combo в HUD',
    concepts: ['min()', 'сложность', 'серия combo'],
    designerTip: 'На высокой скорости особенно важен чистый спокойный фон без мелкого шума.',
    starterCode: `import random
from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=160, y=0)
bonus = game.create_sprite("bonus", x=340, y=-340)
hazard = game.create_sprite("hazard", x=500, y=-180)

score = 0
lives = 3
combo = 0          # счётчик серии поимок подряд
speed = 330

def update(dt):
    global score, lives, combo
    # ТВОЙ ШАГ: замени 200 на формулу ускорения min(340, 195 + score * 4)
    gift_speed = 200

    if game.key_down("LEFT"):
        player.x -= speed * dt
    if game.key_down("RIGHT"):
        player.x += speed * dt
    if player.x < 0:
        player.x = 0
    if player.x > game.width - player.width:
        player.x = game.width - player.width

    gift.y += gift_speed * dt
    if game.overlaps(player, gift):
        combo += 1
        score += 1
        game.popup("+1", gift.x + 24, gift.y)
        game.play_sound("catch")
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)
    if gift.y > game.height:
        combo = 0
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)

    bonus.y += (gift_speed + 35) * dt
    if game.overlaps(player, bonus):
        combo += 1
        score += 3
        game.popup("+3", bonus.x + 24, bonus.y)
        game.play_sound("bonus")
        bonus.y = -360
        bonus.x = random.randint(30, game.width - 70)
    if bonus.y > game.height:
        bonus.y = -360
        bonus.x = random.randint(30, game.width - 70)

    hazard.y += (gift_speed + 15) * dt
    if game.overlaps(player, hazard):
        lives -= 1
        combo = 0
        game.shake()
        game.popup("-1 жизнь", hazard.x + 24, hazard.y)
        game.play_sound("hit")
        hazard.y = -220
        hazard.x = random.randint(20, game.width - 60)
    if hazard.y > game.height:
        hazard.y = -180
        hazard.x = random.randint(20, game.width - 60)

    # Передай combo=combo третьим аргументом в game.set_hud
    game.set_hud(score=score, lives=lives, combo=combo)
    if lives <= 0:
        game.end("Игра окончена!")
`,
    solutionCode: `import random
from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=160, y=0)
bonus = game.create_sprite("bonus", x=340, y=-340)
hazard = game.create_sprite("hazard", x=500, y=-180)

score = 0
lives = 3
combo = 0
speed = 330

def update(dt):
    global score, lives, combo
    gift_speed = min(340, 195 + score * 4)

    if game.key_down("LEFT"):
        player.x -= speed * dt
    if game.key_down("RIGHT"):
        player.x += speed * dt
    if player.x < 0:
        player.x = 0
    if player.x > game.width - player.width:
        player.x = game.width - player.width

    gift.y += gift_speed * dt
    if game.overlaps(player, gift):
        combo += 1
        score += 1
        game.popup("+1", gift.x + 24, gift.y)
        game.play_sound("catch")
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)
    if gift.y > game.height:
        combo = 0
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)

    bonus.y += (gift_speed + 35) * dt
    if game.overlaps(player, bonus):
        combo += 1
        score += 3
        game.popup("+3", bonus.x + 24, bonus.y)
        game.play_sound("bonus")
        bonus.y = -360
        bonus.x = random.randint(30, game.width - 70)
    if bonus.y > game.height:
        bonus.y = -360
        bonus.x = random.randint(30, game.width - 70)

    hazard.y += (gift_speed + 15) * dt
    if game.overlaps(player, hazard):
        lives -= 1
        combo = 0
        game.shake()
        game.popup("-1 жизнь", hazard.x + 24, hazard.y)
        game.play_sound("hit")
        hazard.y = -220
        hazard.x = random.randint(20, game.width - 60)
    if hazard.y > game.height:
        hazard.y = -180
        hazard.x = random.randint(20, game.width - 60)

    game.set_hud(score=score, lives=lives, combo=combo)
    if lives <= 0:
        game.end("Игра окончена!")
`,
    validate: (code, ctx) => {
      if (ctx.errorCount > 0) return { passed: false, feedback: 'Исправь ошибку в консоли.' };
      if (!code.includes('min(') || !code.includes('score *')) {
        return { passed: false, feedback: 'Используй формулу плавного ускорения: gift_speed = min(340, 195 + score * 4)' };
      }
      if (!code.includes('combo=combo') && !code.includes(', combo)')) {
        return { passed: false, feedback: 'Передай combo=combo в game.set_hud(score=score, lives=lives, combo=combo).' };
      }
      return { passed: true, feedback: 'Класс! Теперь игра сама набирает темп и считает твою серию поимок.' };
    },
  },
  {
    id: 'task-pro-multi',
    index: 8,
    title: 'PRO: Несколько подарков (for)',
    shortTitle: 'Цикл for',
    durationLabel: '4 мин',
    isOptional: true,
    goal: 'Добавь 3-й подарок в список gifts — цикл for сам заставит его падать!',
    why: 'Список и цикл for позволяют управлять сразу несколькими подарками без лишнего кода.',
    visualDiagram: 'multi',
    explainIntro:
      'Давай запустим сразу несколько подарков! Мы сложили их в список gifts = [ ... ] через запятую. Цикл for gift in gifts: сам берёт каждый подарок и двигает его вниз.',
    rememberRule: 'Разберём каждое слово для списка и цикла:',
    rememberCode: 'gifts = [\n    game.create_sprite("gift", x=120, y=-40),\n    game.create_sprite("gift", x=540, y=-320),\n]',
    rememberAnnotatedLines: [
      {
        tokens: [
          { code: 'game.create_sprite', label: 'создать картинку', tone: 'object' },
          { code: '("gift",', label: 'какой предмет', tone: 'value' },
          { code: 'x=540, y=-320)', label: 'где (справа и сверху)', tone: 'value' },
          { code: ',', label: 'запятая — разделить в списке', tone: 'punctuation' },
        ],
      },
      {
        tokens: [
          { code: 'for', label: 'Для каждого', tone: 'keyword' },
          { code: 'gift', label: 'подарка по очереди', tone: 'object' },
          { code: 'in', label: 'внутри списка', tone: 'keyword' },
          { code: 'gifts', label: 'всех подарков', tone: 'object' },
          { code: ':', label: 'делай то же самое', tone: 'punctuation' },
        ],
      },
    ],
    rememberDetails: [
      {
        token: '[ ... ] и запятая «,»',
        text: 'Квадратные скобки [ ... ] собирают несколько предметов в один список, как в рюкзак. Каждый предмет в списке отделяется запятой в конце строки.',
      },
    ],
    rememberTranslation: 'Простыми словами: «Положи 3-й подарок в список gifts, и цикл for сам заставит его падать».',
    needSteps: [
      'Добавить в список gifts строку game.create_sprite("gift", x=540, y=-320), с запятой.',
    ],
    commandBreakdown: [
      { token: 'gifts = [ ... ]', meaning: 'список подарков через запятую' },
      { token: 'for gift in gifts:', meaning: 'для каждого подарка в списке' },
    ],
    hintIdea: 'Допиши третью строку внутри списка gifts = [...], не забудь запятую в конце.',
    hintTemplate: 'gifts = [\n    game.create_sprite("gift", x=120, y=-40),\n    game.create_sprite("gift", x=340, y=-190),\n    game.create_sprite("gift", x=540, y=-320),\n]',
    hint: 'game.create_sprite("gift", x=540, y=-320),',
    letWriteCodeIntro:
      'Допиши 3-й подарок внутрь списка gifts = [ ... ] и поставь запятую в конце.',
    whereToWrite: 'Пиши с отступом 4 пробела в подсвеченной строке внутри gifts = [ ... ].',
    writeSlotPrompt: 'пиши тут: создай 3-й спрайт "gift" на x=540, y=-320 (не забудь запятую)',
    writeSlotFallbackAfter: 'game.create_sprite("gift", x=340, y=-190),',
    writeSteps: [
      {
        id: 't8-s1',
        text: 'Добавь в список строку game.create_sprite("gift", x=540, y=-320), с запятой в конце.',
        check: (code) => (activePythonCode(code).match(/create_sprite\(\s*["']gift["']/g) || []).length >= 3,
      },
      {
        id: 't8-s2',
        text: 'Нажми «Проверить код» справа.',
        check: (_code, verified) => verified,
      },
    ],
    ghostHint: 'game.create_sprite("gift", x=540, y=-320),',
    checkDescription: 'В списке gifts минимум 3 подарка',
    concepts: ['списки', 'цикл for'],
    designerTip: 'Если подарков много, делай их чуть компактнее (масштаб 85–95%), чтобы экран не выглядел тесно.',
    starterCode: `import random
from winter_game import game

player = game.create_sprite("player", x=310, y=410)

# Список подарков в квадратных скобках [ ... ] — каждый через запятую
gifts = [
    game.create_sprite("gift", x=120, y=-40),
    game.create_sprite("gift", x=340, y=-190),
    # ТВОЙ ШАГ: добавь 3-й подарок в список ниже (x=540, y=-320) и поставь запятую

]
bonus = game.create_sprite("bonus", x=300, y=-420)
hazard = game.create_sprite("hazard", x=220, y=-280)

score = 0
lives = 3
combo = 0
speed = 330

def update(dt):
    global score, lives, combo
    gift_speed = min(340, 195 + score * 4)

    if game.key_down("LEFT"):
        player.x -= speed * dt
    if game.key_down("RIGHT"):
        player.x += speed * dt
    if player.x < 0:
        player.x = 0
    if player.x > game.width - player.width:
        player.x = game.width - player.width

    for gift in gifts:
        gift.y += gift_speed * dt
        if game.overlaps(player, gift):
            combo += 1
            score += 1
            game.popup("+1", gift.x + 24, gift.y)
            game.play_sound("catch")
            gift.y = -40
            gift.x = random.randint(20, game.width - 60)
        if gift.y > game.height:
            combo = 0
            gift.y = -40
            gift.x = random.randint(20, game.width - 60)

    bonus.y += (gift_speed + 35) * dt
    if game.overlaps(player, bonus):
        combo += 1
        score += 3
        game.popup("+3", bonus.x + 24, bonus.y)
        game.play_sound("bonus")
        bonus.y = -360
        bonus.x = random.randint(30, game.width - 70)
    if bonus.y > game.height:
        bonus.y = -360
        bonus.x = random.randint(30, game.width - 70)

    hazard.y += (gift_speed + 15) * dt
    if game.overlaps(player, hazard):
        lives -= 1
        combo = 0
        game.shake()
        game.popup("-1 жизнь", hazard.x + 24, hazard.y)
        game.play_sound("hit")
        hazard.y = -240
        hazard.x = random.randint(20, game.width - 60)
    if hazard.y > game.height:
        hazard.y = -190
        hazard.x = random.randint(20, game.width - 60)

    game.set_hud(score=score, lives=lives, combo=combo)
    if lives <= 0:
        game.end("Игра окончена!")
`,
    solutionCode: `import random
from winter_game import game

player = game.create_sprite("player", x=310, y=410)

gifts = [
    game.create_sprite("gift", x=120, y=-40),
    game.create_sprite("gift", x=340, y=-190),
    game.create_sprite("gift", x=540, y=-320),
]
bonus = game.create_sprite("bonus", x=300, y=-420)
hazard = game.create_sprite("hazard", x=220, y=-280)

score = 0
lives = 3
combo = 0
speed = 330

def update(dt):
    global score, lives, combo
    gift_speed = min(340, 195 + score * 4)

    if game.key_down("LEFT"):
        player.x -= speed * dt
    if game.key_down("RIGHT"):
        player.x += speed * dt
    if player.x < 0:
        player.x = 0
    if player.x > game.width - player.width:
        player.x = game.width - player.width

    for gift in gifts:
        gift.y += gift_speed * dt
        if game.overlaps(player, gift):
            combo += 1
            score += 1
            game.popup("+1", gift.x + 24, gift.y)
            game.play_sound("catch")
            gift.y = -40
            gift.x = random.randint(20, game.width - 60)
        if gift.y > game.height:
            combo = 0
            gift.y = -40
            gift.x = random.randint(20, game.width - 60)

    bonus.y += (gift_speed + 35) * dt
    if game.overlaps(player, bonus):
        combo += 1
        score += 3
        game.popup("+3", bonus.x + 24, bonus.y)
        game.play_sound("bonus")
        bonus.y = -360
        bonus.x = random.randint(30, game.width - 70)
    if bonus.y > game.height:
        bonus.y = -360
        bonus.x = random.randint(30, game.width - 70)

    hazard.y += (gift_speed + 15) * dt
    if game.overlaps(player, hazard):
        lives -= 1
        combo = 0
        game.shake()
        game.popup("-1 жизнь", hazard.x + 24, hazard.y)
        game.play_sound("hit")
        hazard.y = -240
        hazard.x = random.randint(20, game.width - 60)
    if hazard.y > game.height:
        hazard.y = -190
        hazard.x = random.randint(20, game.width - 60)

    game.set_hud(score=score, lives=lives, combo=combo)
    if lives <= 0:
        game.end("Игра окончена!")
`,
    validate: (_code, ctx) => {
      if (ctx.errorCount > 0) return { passed: false, feedback: 'Исправь ошибку в консоли.' };
      const giftCount = ctx.sprites.filter((s) => s.role === 'gift').length;
      if (giftCount < 3) {
        return { passed: false, feedback: `Сейчас подарков: ${giftCount}. Добавь ещё один game.create_sprite("gift", x=540, y=-320) внутрь списка gifts.` };
      }
      return { passed: true, feedback: 'Сразу 3 подарка падают сверху — настоящая новогодняя аркада!' };
    },
  },
];

export const DEFAULT_MAIN_CODE = LAB_TASKS[4].solutionCode;
