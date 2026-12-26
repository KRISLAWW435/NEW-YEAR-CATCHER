import {
  AssetSlotTemplate,
  DEFAULT_IMAGES,
  DiagnosticTaskDef,
  ImplicitCheckDef,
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
    description: 'Смотрим живое превью игры и проходим 7 коротких заданий: 5 общих по Python (вывод, переменные, +=, if, отступы) и 2 по графике для дизайнера.',
    role: 'all',
  },
  {
    id: 'b-core',
    timeRange: '5–30 мин',
    duration: '25 мин',
    title: 'Основной код: 4 коротких шага',
    description: 'В каждом шаге дописываем по 1–2 понятные строки: движение, падение подарка, столкновения с очками и опасной льдиной, а затем финал. Для быстрых есть 5 PRO-шагов.',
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
    title: 'Заряди движок',
    subtitle: 'Быстрая разминка: print(), переменные, +=, if, отступы и графика',
    screen: 'diagnostic',
    durationLabel: '≤ 12 мин',
    snowflakesReward: 30,
  },
  {
    id: 'stage-core-1',
    index: 2,
    title: 'Движение и падение',
    subtitle: 'Шаги 1–2: управление героем и падающий подарок',
    screen: 'lab',
    taskId: 'task-1',
    durationLabel: '9 мин',
    snowflakesReward: 50,
  },
  {
    id: 'stage-core-2',
    index: 3,
    title: 'Столкновения и финал',
    subtitle: 'Шаги 3–4: if/elif для подарка и льдины, цель и жизни',
    screen: 'lab',
    taskId: 'task-3',
    durationLabel: '18 мин',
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
    topic: 'print()',
    kind: 'choice',
    demoKind: 'print',
    compactSingleScreen: true,
    roleScope: 'all',
    lesson:
      'Команда print() выводит текст на экран. Слова всегда пишем в кавычках внутри круглых скобок.',
    designerLesson:
      'Команда print() показывает надпись или подсказку интерфейса на экране. Слова всегда берём в кавычки внутри круглых скобок.',
    keyRule: 'Текст в кавычках внутри круглых скобок',
    keyCode: 'print("Ловец подарков")',
    keyCodeTranslation: 'Читаем: «Напечатай на экране «Ловец подарков»»',
    designerTranslation: 'Читаем: «Выведи на экран надпись «Ловец подарков»»',
    keyCodeParts: [
      { token: 'print', meaning: 'напечатай на экране' },
      { token: '("Ловец подарков")', meaning: 'текст в скобках и кавычках' },
    ],
    code: 'print("Ловец подарков")',
    question: 'Какая команда аккуратно напечатает на экране слово «Победа!»?',
    selectionMode: 'single',
    modeLabel: 'Выбери 1 верный вариант',
    isCodeOptions: true,
    options: [
      {
        id: 'a',
        label: 'print(Победа!)',
        isCorrect: false,
        reason: 'Забыты кавычки вокруг текста — без них Python подумает, что Победа это имя переменной.',
      },
      {
        id: 'b',
        label: 'print("Победа!")',
        isCorrect: true,
        reason: 'Строчное print, круглые скобки и парные кавычки вокруг текста — всё написано верно.',
      },
      {
        id: 'c',
        label: 'print "Победа!"',
        isCorrect: false,
        reason: 'Забыты круглые скобки — в современном Python после print они обязательны.',
      },
      {
        id: 'd',
        label: 'Print("Победа!")',
        isCorrect: false,
        reason: 'Python различает большие и маленькие буквы: команда пишется со строчной — print.',
      },
      {
        id: 'e',
        label: 'print("Победа!)',
        isCorrect: false,
        reason: 'Открыта первая кавычка, но забыта закрывающая кавычка в конце текста.',
      },
    ],
    hint: 'Проверь три детали: строчная буква print, круглые скобки и две кавычки вокруг текста.',
    explanation: 'Всё верно! В print("Победа!") соблюдены регистр, скобки и парные кавычки.',
    successOutput: 'Победа!',
  },
  {
    id: 'diag-2',
    index: 2,
    title: 'Переменная — коробочка',
    topic: 'Переменные',
    kind: 'choice',
    demoKind: 'variable',
    roleScope: 'all',
    lesson:
      'Переменная — это подписанная коробочка в памяти. Знак = кладёт в неё число и заменяет старое.',
    designerLesson:
      'Переменная хранит число для интерфейса: счётчик очков в HUD или количество сердечек на экране. Знак = записывает новое значение.',
    keyRule: 'Слева имя коробочки, справа — что кладём внутрь',
    keyCode: 'score = 10   lives = 3',
    keyCodeTranslation: 'Читаем: «В коробочку score положи 10, а в lives — 3»',
    designerTranslation: 'Читаем: «В HUD покажи score = 10, а сердечек на экране lives = 3»',
    keyCodeParts: [
      { token: 'score', meaning: 'имя коробочки (очки)' },
      { token: '=', meaning: 'положи внутрь' },
      { token: '10', meaning: 'новое число' },
      { token: 'lives = 3', meaning: 'в коробочку жизней положи 3' },
    ],
    code: 'score = 0\nlives = 3',
    question: 'Отметь все верные утверждения о строке score = 10:',
    selectionMode: 'multi',
    modeLabel: 'Выбери все верные утверждения (их 2)',
    options: [
      {
        id: 'a',
        label: 'Проверяет, равно ли score числу 10',
        isCorrect: false,
        reason: 'Для сравнения в Python пишут два знака ==, а один знак = именно записывает значение.',
      },
      {
        id: 'b',
        label: 'Кладёт число 10 в коробочку с именем score',
        isCorrect: true,
        reason: 'Верно! Знак = сохраняет число 10 в переменную score.',
      },
      {
        id: 'c',
        label: 'Прибавляет 10 к прошлому значению score',
        isCorrect: false,
        reason: 'Чтобы прибавить, нужно написать += 10. Простое = полностью заменяет старое значение.',
      },
      {
        id: 'd',
        label: 'Печатает число 10 на экране',
        isCorrect: false,
        reason: 'На экран выводит только команда print(), а = молча сохраняет число в памяти.',
      },
      {
        id: 'e',
        label: 'Если раньше в score был 0, теперь там станет 10',
        isCorrect: true,
        reason: 'Верно! Новое значение заменяет старое содержимое коробочки.',
      },
    ],
    hint: 'Вспомни: одиночный знак = только кладёт новое число в коробочку и заменяет старое — он не сравнивает, не прибавляет и не печатает.',
    explanation: 'Отлично! Ты точно понял, как знак = записывает и заменяет число в переменной.',
    successOutput: 'score = 10',
  },
  {
    id: 'diag-3',
    index: 3,
    title: 'Прибавить и отнять: += и -=',
    topic: '+= и -=',
    kind: 'choice',
    demoKind: 'plusminus',
    roleScope: 'all',
    lesson:
      'Оператор += прибавляет число к значению в коробочке и сразу сохраняет результат, а -= отнимает.',
    designerLesson:
      'Так обновляется интерфейс в реальном времени: += 1 увеличивает число в HUD, а -= 1 гасит одно сердечко на экране.',
    keyRule: '+= прибавляет к переменной, -= отнимает от неё',
    keyCode: 'score += 1     lives -= 1',
    keyCodeTranslation: 'Читаем: «Прибавь 1 к score; отними 1 от lives»',
    designerTranslation: 'Читаем: «Прибавь 1 к числу в HUD (score); убери 1 сердечко (lives)»',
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
        reason: 'Присваивает 1 (стирает прошлые очки), а не прибавляет.',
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
        reason: 'Посчитал, но не сохранил в коробку score — забыли знак = или +=.',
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
    topic: 'Условие if',
    kind: 'choice',
    demoKind: 'if_colon',
    roleScope: 'all',
    lesson:
      'Слово if переводится как «если». Знак <= проверяет «меньше или равно», а двоеточие : в конце открывает действие.',
    designerLesson:
      'Условие if проверяет расстояние до подарка. Когда distance <= 10, срабатывает эффект поимки и обновляется число в HUD.',
    keyRule: 'Сравнение <= проверяет порог, а в конце if всегда ставим двоеточие «:»',
    keyCode: 'if distance <= 10:',
    keyCodeTranslation: 'Читаем: «Если расстояние (distance) не больше 10 — значит коснулись, то…»',
    designerTranslation: 'Читаем: «Если расстояние (distance) <= 10 — подарок пойман, обнови HUD…»',
    keyCodeParts: [
      { token: 'if', meaning: 'если' },
      { token: 'distance <= 10', meaning: 'расстояние меньше или равно 10' },
      { token: ':', meaning: 'дальше идёт действие' },
    ],
    code: 'if distance <= 10:\n    score += 1',
    question: 'Отметь все строки с условием if, которые написаны ПРАВИЛЬНО:',
    selectionMode: 'multi',
    modeLabel: 'Выбери все верные строки (их 2)',
    isCodeOptions: true,
    options: [
      {
        id: 'a',
        label: 'if distance <= 10',
        isCorrect: false,
        reason: 'В конце строки забыто двоеточие «:» — без него Python не откроет блок действий.',
      },
      {
        id: 'b',
        label: 'if distance <= 10:',
        isCorrect: true,
        reason: 'Верно! Строчное if, знак <= и двоеточие «:» в конце.',
      },
      {
        id: 'c',
        label: 'if distance <= 10;',
        isCorrect: false,
        reason: 'В конце if поставлена точка с запятой «;» вместо двоеточия «:» — в Python используется только «:».',
      },
      {
        id: 'd',
        label: 'If distance <= 10:',
        isCorrect: false,
        reason: 'Слово if написано с заглавной буквы «If» — Python различает регистр, нужна строчная «if».',
      },
      {
        id: 'e',
        label: 'if score >= 5:',
        isCorrect: true,
        reason: 'Верно! Строчное if, корректное сравнение >= и двоеточие «:» в конце.',
      },
    ],
    hint: 'Проверь каждую строку по двум правилам: строчная буква if и двоеточие «:» (не «;» и не пусто) в самом конце.',
    explanation: 'Супер! Ты уверенно выбрал все правильные записи условия if.',
    successOutput: 'if distance <= 10:',
  },
  {
    id: 'diag-5',
    index: 5,
    title: 'Отступ в 4 пробела',
    topic: 'Отступы',
    kind: 'code',
    demoKind: 'indent_code',
    roleScope: 'all',
    lesson:
      'После двоеточия в if сдвигаем строку на 4 пробела (Tab). Она работает, только если условие правда.',
    designerLesson:
      'После двоеточия в if сдвигаем строку на 4 пробела (Tab). Надпись на экране появится, только если условие сработало.',
    keyRule: 'Всё внутри if — со сдвигом на 4 пробела (Tab)',
    keyCode: 'if score > 0:\n    print("Ура!")',
    keyCodeTranslation: 'Читаем: «Если очков больше 0 — напечатай «Ура!»»',
    designerTranslation: 'Читаем: «Если в HUD больше 0 очков — покажи на экране «Ура!»»',
    code: 'score = 1\nif score > 0:\n    print("Ура!")',
    starterCode: '',
    templateLine: '    print("Ура!")',
    question: 'На новой строке поставь 4 пробела (нажми Tab) и допиши print("Ура!")',
    hint: 'Нажми клавишу Tab (или поставь 4 пробела) в начале строки, затем напиши print("Ура!") с прямыми кавычками.',
    explanation: 'Замечательно! Ты сам поставил 4 пробела и запустил условие if в Python.',
    successOutput: 'Ура!',
  },
  {
    id: 'diag-design-1',
    index: 6,
    title: 'Прозрачный PNG и контраст предметов',
    topic: 'Графика',
    kind: 'choice',
    demoKind: 'design_png',
    roleScope: 'design',
    lesson:
      'Прозрачный PNG вырезает героя без белого прямоугольника вокруг. Подарок и льдина должны отличаться и по цвету, и по форме, чтобы игрок не путал их в падении.',
    designerLesson:
      'Прозрачный PNG убирает белый квадрат вокруг героя. Подарок (мягкая коробка, тёплый цвет) и льдина (острые шипы, тревожный акцент) читаются за долю секунды.',
    keyRule: 'Герою — прозрачный PNG; подарку и льдине — разный цвет и силуэт',
    keyCode: 'PNG без рамки  ·  подарок ≠ льдина',
    keyCodeTranslation: 'Читаем: «Прозрачный фон и разный силуэт делают сцену чистой и честной»',
    designerTranslation: 'Читаем: «У героя прозрачный фон PNG, а награда и опасность не похожи друг на друга»',
    code: 'player -> PNG (alpha)\ngift (мягкий) != hazard (колючий)',
    question: 'Какие 2 правила графики делают игру аккуратной и понятной игроку?',
    selectionMode: 'multi',
    modeLabel: 'Выбери 2 верных правила',
    options: [
      {
        id: 'a',
        label: 'Сохранять героя в PNG с прозрачным фоном, чтобы не было белой рамки',
        isCorrect: true,
        reason: 'Верно! Прозрачный фон PNG аккуратно ставит персонажа на любой зимний пейзаж.',
      },
      {
        id: 'b',
        label: 'Делать подарок и льдину разными и по цвету, и по форме',
        isCorrect: true,
        reason: 'Верно! Разные цвет и силуэт (мягкий бант против острых углов) мгновенно предупреждают об опасности.',
      },
      {
        id: 'c',
        label: 'Сохранять героя в JPG на белом фоне — игра сама обрежет фон',
        isCorrect: false,
        reason: 'Формат JPG не умеет хранить прозрачность: вокруг героя останется белый прямоугольник.',
      },
      {
        id: 'd',
        label: 'Делать подарок и льдину одного цвета, чтобы они смотрелись одинаково',
        isCorrect: false,
        reason: 'Если предметы выглядят похоже, игрок не успеет среагировать и потеряет сердечки.',
      },
    ],
    hint: 'Подумай, что убирает белый квадрат вокруг персонажа и как с первого взгляда отличить бонус от угрозы.',
    explanation: 'Точно! Прозрачный PNG и контраст формы с цветом — главные правила игрового арта.',
    successOutput: 'PNG + контраст!',
  },
  {
    id: 'diag-design-2',
    index: 7,
    title: 'Порядок слоёв сцены',
    topic: 'Слои сцены',
    kind: 'choice',
    demoKind: 'design_layers',
    roleScope: 'design',
    lesson:
      'Игра рисует кадр слоями снизу вверх: сначала спокойный фон, затем герой и падающие предметы, и сверху — HUD (очки и сердечки).',
    designerLesson:
      'Каждый слой ложится поверх предыдущего: спокойный фон сзади, спрайты в центре, а число в HUD и сердечки всегда поверх сцены.',
    keyRule: 'Слои снизу вверх: Фон → Спрайты → HUD сверху',
    keyCode: '1. Фон  →  2. Герой и предметы  →  3. HUD',
    keyCodeTranslation: 'Читаем: «Фон не закрывает героя, а очки и сердечки видны поверх всего»',
    designerTranslation: 'Читаем: «Спокойный фон сзади, персонаж в центре, HUD и сердечки — самым верхним слоем»',
    code: '1. background\n2. player, gift, hazard\n3. HUD (score, lives)',
    question: 'В каком порядке слоёв должна рисоваться сцена игры, чтобы всё оставалось читаемым?',
    selectionMode: 'single',
    modeLabel: 'Выбери 1 верный порядок',
    options: [
      {
        id: 'a',
        label: 'Сначала фон → затем герой и предметы → сверху HUD (очки и сердечки)',
        isCorrect: true,
        reason: 'Всё верно! Спокойный фон лежит сзади, спрайты двигаются поверх фона, а HUD всегда читается сверху.',
      },
      {
        id: 'b',
        label: 'Сначала герой и предметы → затем фон → сверху HUD',
        isCorrect: false,
        reason: 'Если нарисовать фон поверх спрайтов, фон полностью скроет героя и подарки.',
      },
      {
        id: 'c',
        label: 'Сначала HUD (очки и сердечки) → затем фон → сверху герой',
        isCorrect: false,
        reason: 'Фон закрасит очки и сердечки — игрок не увидит счёт и жизни.',
      },
      {
        id: 'd',
        label: 'Порядок слоёв не имеет значения — движок сам выберет главный',
        isCorrect: false,
        reason: 'Холст всегда рисует объекты по очереди: каждый следующий слой перекрывает предыдущий.',
      },
    ],
    hint: 'Представь аппликацию на листе бумаги: что приклеивают самым первым, а что должно лежать поверх всех картинок?',
    explanation: 'Отлично! Правильный порядок слоёв защищает и геймплей, и читаемость интерфейса.',
    successOutput: 'Фон → Спрайты → HUD',
  },
];

export interface StyleChipOption {
  id: string;
  label: string;
  shortCode: string;
  promptEn: string;
  mentorTip?: string;
  previewImage?: string;
  swatch?: string[];
  bgGradient?: string;
  heroColor?: string;
  giftColor?: string;
  accentColor?: string;
}

export const STYLE_MOODS: StyleChipOption[] = [
  {
    id: 'forest',
    label: 'Сказочный лес',
    shortCode: 'лес',
    promptEn: 'magical snowy fairytale pine forest with glowing warm lanterns',
    mentorTip: 'На тёмных ёлках светлые или тёплые подарки будут сиять как огоньки!',
    bgGradient: 'linear-gradient(180deg, #1E4B63 0%, #3E7B91 58%, #E6F4F9 100%)',
  },
  {
    id: 'aurora',
    label: 'Северное сияние',
    shortCode: 'сияние',
    promptEn: 'winter night sky with soft northern lights aurora borealis over snowy hills',
    mentorTip: 'Под сиянием лучше не перегружать центр — пусть звёзды и подарки выделяются!',
    bgGradient: 'linear-gradient(180deg, #122B4A 0%, #1F6F78 46%, #7BE0C3 76%, #E8F6FA 100%)',
  },
  {
    id: 'cave',
    label: 'Ледяная пещера',
    shortCode: 'пещера',
    promptEn: 'sparkling crystal ice cave with soft blue glowing icicles',
    mentorTip: 'В холодной пещере добавь герою красный или золотой шарф — не потеряется!',
    bgGradient: 'linear-gradient(180deg, #1B3B5F 0%, #4880B0 55%, #CBE7F6 100%)',
  },
  {
    id: 'street',
    label: 'Новогодняя улица',
    shortCode: 'улица',
    promptEn: 'cozy snowy New Year town street with garlands and warm window lights',
    mentorTip: 'На уютной улице сделай силуэт героя крупным и чистым, без мелких узоров.',
    bgGradient: 'linear-gradient(180deg, #273452 0%, #564D7A 52%, #F1DFD2 100%)',
  },
];

export const STYLE_PALETTES: StyleChipOption[] = [
  {
    id: 'warm',
    label: 'Тёплая (золото+красный)',
    shortCode: 'тёплый',
    promptEn: 'warm festive palette of gold, crimson red, cream snow and soft pine',
    mentorTip: 'Для снега бери тёплую палитру — герой сразу выделяется и не потеряется!',
    swatch: ['#F4C914', '#D94343', '#FFF6E5', '#2F6B5E'],
    heroColor: '#D94343',
    giftColor: '#F4C914',
    accentColor: '#FFE8A3',
  },
  {
    id: 'cool',
    label: 'Холодная (бирюза+синий)',
    shortCode: 'холодный',
    promptEn: 'cool frosty palette of teal, icy blue, silver and white snow',
    mentorTip: 'Крутая зимняя гамма! Сделай герою тёмный или контрастный акцент, чтобы читался на снегу.',
    swatch: ['#06B8BE', '#1D5E8E', '#CBEAF4', '#FFFFFF'],
    heroColor: '#04898E',
    giftColor: '#FF7C6B',
    accentColor: '#98EEF2',
  },
  {
    id: 'pastel',
    label: 'Пастельная',
    shortCode: 'пастель',
    promptEn: 'soft pastel palette of blush pink, mint, baby blue and creamy gold',
    mentorTip: 'В пастели важна чёткая обводка вокруг героя и подарка — тогда всё легко ловить.',
    swatch: ['#F7A8B8', '#98DFC6', '#B3D9F7', '#FDE7A6'],
    heroColor: '#E57A96',
    giftColor: '#F7C948',
    accentColor: '#D9F7EE',
  },
  {
    id: 'rainbow',
    label: 'Яркая радуга',
    shortCode: 'радуга',
    promptEn: 'cheerful vibrant rainbow candy color palette with clean outlines',
    mentorTip: 'Яркие цвета — супер! Оставь фон спокойнее, чтобы подарки не сливались с ним.',
    swatch: ['#FF5C77', '#FFD23F', '#06D6A0', '#5E72EB'],
    heroColor: '#5E72EB',
    giftColor: '#FFD23F',
    accentColor: '#FF5C77',
  },
];

export const STYLE_ART_MODES: StyleChipOption[] = [
  {
    id: 'cartoon',
    label: 'Милый мультяшный',
    shortCode: 'мультяшный',
    promptEn: 'cute cozy 2D cartoon game art, smooth rounded shapes, soft cel shading, crisp clean outline',
    mentorTip: 'Отличный выбор! Мультяшные герои отлично читаются даже в маленьком размере.',
    previewImage: 'src/assets/images/style_example_cartoon_1798320073984.jpg',
  },
  {
    id: 'pixel',
    label: 'Пиксель-арт',
    shortCode: 'пиксель',
    promptEn: 'clean charming 16-bit pixel art game sprite style, crisp pixels, limited colors',
    mentorTip: 'Настоящая ретро-аркада! Следи, чтобы у всех 4 картинок был один масштаб пикселей.',
    previewImage: 'src/assets/images/style_example_pixel_1798320074614.jpg',
  },
  {
    id: 'watercolor',
    label: 'Акварельный',
    shortCode: 'акварель',
    promptEn: 'gentle storybook watercolor illustration style, soft brush texture, warm highlights',
    mentorTip: 'Как новогодняя открытка! Попроси мягкую обводку, чтобы Photoroom чисто вырезал края.',
    previewImage: 'src/assets/images/style_example_watercolor_1798320075181.jpg',
  },
  {
    id: 'flat',
    label: 'Плоский флэт',
    shortCode: 'флэт',
    promptEn: 'modern flat vector 2D game illustration, bold geometric shapes, minimal shading',
    mentorTip: 'Чистые формы — самый простой вариант для вырезки фона и экспорта в Figma.',
    previewImage: 'src/assets/images/style_example_flat_1798320075458.jpg',
  },
];

export interface AssetChipOption {
  id: string;
  label: string;
  promptEn: string;
}

export interface ConceptGroupDef {
  id: string;
  label: string;
  customPlaceholder: string;
  options: AssetChipOption[];
}

export interface SlotGrammarDef {
  genitive: string;       // «сделать фон», «сделать героя»
  accusative: string;     // «готовый фон», «готового героя»
  possessive: string;     // «Твой фон», «Твоя льдина»
  sampleLabel: string;    // «Пока образец студии → станет Твой фон»
  customPlaceholder: string;
  step1Hint: string;
  step2Hint: string;
  step3Hint: string;
  step35Hint?: string;
  step4Hint: string;
  libraryBtnLabel: string;
}

export const ASSET_SLOT_GRAMMAR: Record<string, SlotGrammarDef> = {
  background: {
    genitive: 'фон',
    accusative: 'готовый фон',
    possessive: 'Твой фон',
    sampleLabel: 'Пока образец студии → станет Твой фон после загрузки',
    customPlaceholder: 'или опиши свой фон, детали, атмосферу…',
    step1Hint: 'Низ картинки оставь спокойным — там будет бегать герой.',
    step2Hint: 'Flow не открылся? Внизу есть готовый фон — бери его и иди дальше.',
    step3Hint: 'Получилось не то? Жми «ещё раз» — это нормально, художники так делают.',
    step4Hint: 'Как только картинка встанет — статус справа станет «Твой фон», и откроется «Следующий шаг».',
    libraryBtnLabel: 'Взять готовый фон из библиотеки',
  },
  player: {
    genitive: 'героя',
    accusative: 'готового героя',
    possessive: 'Твой герой',
    sampleLabel: 'Пока образец студии → станет Твой герой после загрузки',
    customPlaceholder: 'или опиши своего героя, одежду и характер…',
    step1Hint: 'Сначала придумай образ: вид, одежду, настроение и яркий цвет — так герой запомнится.',
    step2Hint: 'Flow не открылся? Внизу есть готовый герой — бери его и иди дальше.',
    step3Hint: 'Получилось не то? Жми «ещё раз» — это нормально, художники так делают.',
    step35Hint: 'Если фон убрался не весь — обведи героя кисточкой.',
    step4Hint: 'Как только картинка встанет — статус справа станет «Твой герой», и откроется «Следующий шаг».',
    libraryBtnLabel: 'Взять готового героя из библиотеки',
  },
  gift: {
    genitive: 'подарок',
    accusative: 'готовый подарок',
    possessive: 'Твой подарок',
    sampleLabel: 'Пока образец студии → станет Твой подарок после загрузки',
    customPlaceholder: 'или опиши свой подарок, форму и декор…',
    step1Hint: 'Делай подарок округлым и добрым на вид — чтобы его сразу хотелось поймать.',
    step2Hint: 'Flow не открылся? Внизу есть готовый подарок — бери его и иди дальше.',
    step3Hint: 'Получилось не то? Жми «ещё раз» — это нормально, художники так делают.',
    step35Hint: 'Если фон убрался не весь — аккуратно обведи предмет кисточкой.',
    step4Hint: 'Как только картинка встанет — статус справа станет «Твой подарок», и откроется «Следующий шаг».',
    libraryBtnLabel: 'Взять готовый подарок из библиотеки',
  },
  hazard: {
    genitive: 'льдину',
    accusative: 'готовую льдину',
    possessive: 'Твоя льдина',
    sampleLabel: 'Пока образец студии → станет Твоя льдина после загрузки',
    customPlaceholder: 'или опиши свою опасность и детали…',
    step1Hint: 'Сделай форму острой и заметно другой, чем подарок — чтобы успеть увернуться.',
    step2Hint: 'Flow не открылся? Внизу есть готовая льдина — бери её и иди дальше.',
    step3Hint: 'Получилось не то? Жми «ещё раз» — это нормально, художники так делают.',
    step35Hint: 'Если фон убрался не весь — обведи острые края кисточкой.',
    step4Hint: 'Как только картинка встанет — статус справа станет «Твоя льдина», и откроется «Следующий шаг».',
    libraryBtnLabel: 'Взять готовую льдину из библиотеки',
  },
  bonus: {
    genitive: 'бонус',
    accusative: 'готовый бонус',
    possessive: 'Твой бонус',
    sampleLabel: 'Пока образец студии → станет Твой бонус после загрузки',
    customPlaceholder: 'или опиши свою редкую награду…',
    step1Hint: 'Бонус должен выглядеть ценнее обычного подарка: блеск, золото, сияние.',
    step2Hint: 'Flow не открылся? Можешь пропустить PRO-шаг или загрузить свою картинку позже.',
    step3Hint: 'Получилось не то? Жми «ещё раз» — это нормально, художники так делают.',
    step35Hint: 'Если фон убрался не весь — обведи награду кисточкой.',
    step4Hint: 'Как только картинка встанет — статус справа станет «Твой бонус».',
    libraryBtnLabel: 'Взять запасной бонус из библиотеки',
  },
  ui_badge: {
    genitive: 'значок',
    accusative: 'готовый значок',
    possessive: 'Твой значок',
    sampleLabel: 'Пока образец студии → станет Твой значок после загрузки',
    customPlaceholder: 'или опиши логотип своей игры…',
    step1Hint: 'Один крупный символ без мелких слов — так логотип читается даже маленьким.',
    step2Hint: 'Flow не открылся? Этот PRO-шаг можно пропустить и вернуться к нему потом.',
    step3Hint: 'Получилось не то? Жми «ещё раз» — это нормально, художники так делают.',
    step35Hint: 'Если фон убрался не весь — обведи край круга кисточкой.',
    step4Hint: 'Как только картинка встанет — статус справа станет «Твой значок».',
    libraryBtnLabel: 'Взять запасной значок из библиотеки',
  },
};

export const ASSET_CONCEPT_GROUPS: Record<string, ConceptGroupDef[]> = {
  background: [
    {
      id: 'base',
      label: 'Основа сцены',
      customPlaceholder: 'своя основа сцены (например: крыша города, каток, замок)…',
      options: [
        { id: 'from_style', label: 'Как в моём стиле (из шага 1)', promptEn: 'scenic winter arcade background matching the chosen style guide, calm open bottom area for the running hero' },
        { id: 'forest_glade', label: 'Поляна в лесу', promptEn: 'cozy snowy forest glade clearing with soft pine silhouettes far on the edges' },
        { id: 'mountain_valley', label: 'Зимняя долина', promptEn: 'gentle wide snowy valley with distant soft mountains and quiet flat foreground' },
        { id: 'ice_rink', label: 'Праздничный каток', promptEn: 'charming snowy park skating rink clearing with empty flat center' },
      ],
    },
    {
      id: 'time',
      label: 'Время суток',
      customPlaceholder: 'своё время или освещение (например: лунная ночь)…',
      options: [
        { id: 'twilight', label: 'Голубые сумерки', promptEn: 'magical deep twilight blue winter sky' },
        { id: 'sunny_day', label: 'Ясный день', promptEn: 'soft bright winter morning daylight sky' },
        { id: 'starry_night', label: 'Звёздная ночь', promptEn: 'peaceful starry night sky with subtle moonlight' },
        { id: 'sunset', label: 'Розовый закат', promptEn: 'warm pastel rose and peach winter sunset sky' },
      ],
    },
    {
      id: 'weather',
      label: 'Погода',
      customPlaceholder: 'своя погода (например: золотая пыльца, метель вдалеке)…',
      options: [
        { id: 'light_snow', label: 'Лёгкий снежок', promptEn: 'sparse gentle falling snowflakes, clear air' },
        { id: 'calm_clear', label: 'Тихо и ясно', promptEn: 'crisp calm clear winter air with soft glow' },
        { id: 'aurora_glow', label: 'Сияние вверху', promptEn: 'soft glowing aurora ribbons high near the top sky' },
        { id: 'soft_sparkle', label: 'Морозные искры', promptEn: 'delicate twinkling frosty air sparkles near the top sky' },
      ],
    },
    {
      id: 'edges',
      label: 'Детали по краям',
      customPlaceholder: 'свои детали по краям (например: снеговики, арки, сани)…',
      options: [
        { id: 'pines', label: 'Заснеженные ёлки', promptEn: 'snowy pine trees framing only the left and right edges, empty clean center' },
        { id: 'lanterns', label: 'Фонарики и гирлянды', promptEn: 'warm glowing lanterns and garlands only along the outer edges, clean center' },
        { id: 'houses', label: 'Домики вдалеке', promptEn: 'tiny cozy winter cottages with warm windows on the far horizon edges' },
        { id: 'crystals', label: 'Кристаллы льда', promptEn: 'translucent ice crystal arches framing the left and right edges' },
      ],
    },
  ],
  player: [
    {
      id: 'species',
      label: 'Вид героя',
      customPlaceholder: 'свой герой (например: панда, дракончик, робот, эльф)…',
      options: [
        { id: 'penguin', label: 'Пингвин', promptEn: 'cute little penguin character facing forward' },
        { id: 'snowman', label: 'Снеговик', promptEn: 'charming cute snowman character facing forward' },
        { id: 'fox', label: 'Лисёнок', promptEn: 'adorable winter baby fox character with fluffy tail' },
        { id: 'cat', label: 'Котёнок', promptEn: 'cute fluffy winter kitten character' },
        { id: 'hedgehog', label: 'Ёжик', promptEn: 'sweet little winter hedgehog character' },
        { id: 'polar_bear', label: 'Медвежонок', promptEn: 'cute chubby polar bear cub character' },
        { id: 'bunny', label: 'Зайчик', promptEn: 'fluffy cute winter bunny rabbit with floppy ears' },
        { id: 'reindeer', label: 'Оленёнок', promptEn: 'sweet little baby reindeer with tiny antlers and bright nose' },
        { id: 'owl', label: 'Совёнок', promptEn: 'adorable round snowy owl chick character' },
        { id: 'puppy', label: 'Щенок', promptEn: 'cheerful fluffy winter puppy dog character' },
      ],
    },
    {
      id: 'outfit',
      label: 'Одежда и аксессуар',
      customPlaceholder: 'своя одежда (например: корона, шарф в горошек, очки)…',
      options: [
        { id: 'scarf_hat', label: 'Вязаный шарф и шапка', promptEn: 'wearing a cozy knitted pom-pom beanie hat and fluttering scarf' },
        { id: 'sweater', label: 'Уютный свитер', promptEn: 'wearing a patterned holiday winter sweater and tiny mittens' },
        { id: 'santa_cap', label: 'Колпак и сапожки', promptEn: 'wearing a fluffy red festive cap with white trim and little boots' },
        { id: 'earmuffs', label: 'Тёплые наушники и шарф', promptEn: 'wearing fluffy winter earmuffs and a chunky scarf' },
        { id: 'cloak', label: 'Плащ с мехом', promptEn: 'wearing a tiny fairytale winter cape trimmed with soft white fur' },
        { id: 'glasses_scarf', label: 'Круглые очки и шарф', promptEn: 'wearing cute round glasses and a cozy striped scarf' },
        { id: 'vest_backpack', label: 'Жилетка и рюкзак', promptEn: 'wearing a puffy winter vest and tiny adventure backpack' },
        { id: 'star_crown', label: 'Ободок со звездой', promptEn: 'wearing a festive headband with a tiny golden star and scarf' },
      ],
    },
    {
      id: 'vibe',
      label: 'Характер и поза',
      customPlaceholder: 'своё настроение или поза (например: бежит вбок, смеётся)…',
      options: [
        { id: 'joyful', label: 'Радостный, улыбается', promptEn: 'joyful excited smiling expression ready to catch gifts' },
        { id: 'playful', label: 'Озорной, лапки вверх', promptEn: 'playful cheerful pose with arms raised up to catch falling gifts' },
        { id: 'calm', label: 'Добрый и спокойный', promptEn: 'warm friendly gentle smile, standing balanced facing forward' },
        { id: 'brave', label: 'Смелый искатель', promptEn: 'confident brave cute heroic pose with sparkling eyes' },
        { id: 'winking', label: 'Подмигивает', promptEn: 'cute winking cheerful expression tilting head slightly' },
        { id: 'dreamy', label: 'Мечтательный', promptEn: 'soft dreamy happy expression looking slightly upward' },
        { id: 'dancing', label: 'Весёлый прыжок', promptEn: 'happy bouncy little jump pose catching gifts with joy' },
      ],
    },
    {
      id: 'prop',
      label: 'Предмет в лапках',
      customPlaceholder: 'свой предмет (например: сачок, коробка, колокольчик)…',
      options: [
        { id: 'empty_hands', label: 'Свободные лапки', promptEn: 'open paws ready to catch gifts' },
        { id: 'basket', label: 'Плетёная корзинка', promptEn: 'holding a small cute wicker basket for catching gifts' },
        { id: 'mittens', label: 'Большие варежки', promptEn: 'wearing oversized cozy mittens held forward' },
        { id: 'lantern', label: 'Маленький фонарик', promptEn: 'holding a tiny glowing warm lantern in one hand' },
        { id: 'bag', label: 'Мешочек для подарков', promptEn: 'holding an open festive pouch to catch gifts' },
        { id: 'star_wand', label: 'Волшебная снежинка', promptEn: 'holding a glowing tiny snowflake charm' },
      ],
    },
    {
      id: 'colors',
      label: 'Цвета образа',
      customPlaceholder: 'свои цвета (например: фуксия + белый, #FF6B6B)…',
      options: [
        { id: 'red_gold', label: 'Красный + золото', promptEn: 'bright crimson red and warm golden accent colors' },
        { id: 'teal_coral', label: 'Бирюза + коралл', promptEn: 'fresh teal and lively coral accent colors' },
        { id: 'mint_berry', label: 'Мята + ягодный', promptEn: 'soft mint green and rich berry pink accent colors' },
        { id: 'navy_amber', label: 'Синий + янтарный', promptEn: 'deep royal blue and glowing amber yellow accent colors' },
        { id: 'lavender_cream', label: 'Лаванда + крем', promptEn: 'soft lavender purple and warm creamy white accent colors' },
        { id: 'white_silver', label: 'Белый + серебро', promptEn: 'crisp snowy white, soft slate blue and shimmering silver accents' },
        { id: 'cocoa_caramel', label: 'Какао + карамель', promptEn: 'cozy warm cocoa brown, caramel gold and cream accents' },
      ],
    },
  ],
  gift: [
    {
      id: 'shape',
      label: 'Форма подарка',
      customPlaceholder: 'своя форма (например: пряник, варежка, снежный шар)…',
      options: [
        { id: 'box', label: 'Коробка с бантом', promptEn: 'plump rounded gift box topped with a big cheerful bow' },
        { id: 'star', label: 'Звезда', promptEn: 'friendly plump glowing gift star with a small ribbon' },
        { id: 'bauble', label: 'Ёлочный шар', promptEn: 'glossy round festive Christmas tree bauble ornament' },
        { id: 'bag', label: 'Мешочек', promptEn: 'chubby festive gift pouch tied with a golden cord' },
        { id: 'candy', label: 'Конфета', promptEn: 'cute wrapped striped New Year holiday candy' },
        { id: 'heart_box', label: 'Коробка-сердце', promptEn: 'cute rounded heart-shaped holiday gift box with ribbon' },
      ],
    },
    {
      id: 'material',
      label: 'Материал и фактура',
      customPlaceholder: 'свой материал (например: вязаный, деревянный, блестящий)…',
      options: [
        { id: 'glossy', label: 'Глянцевый', promptEn: 'smooth glossy painted surface with crisp clean highlights' },
        { id: 'craft', label: 'Бумага и лента', promptEn: 'matte wrapped gift paper with satin ribbon texture' },
        { id: 'velvet', label: 'Бархат и блеск', promptEn: 'soft velvet texture with subtle golden trim' },
        { id: 'glass', label: 'Стеклянный', promptEn: 'shiny delicate festive glass look with gentle sparkle' },
      ],
    },
    {
      id: 'accent',
      label: 'Акцент',
      customPlaceholder: 'свой декор (например: звёздочки, колокольчик, бантики)…',
      options: [
        { id: 'gold_bow', label: 'Золотой бант', promptEn: 'bright golden ribbon and bow, warm cheerful contrast' },
        { id: 'stripes', label: 'Полоски и снежинки', promptEn: 'cute candy stripes and tiny snowflake pattern' },
        { id: 'warm_glow', label: 'Мягкое сияние', promptEn: 'subtle warm festive sparkle dots around the silhouette' },
        { id: 'red_ribbon', label: 'Алая лента', promptEn: 'bold bright red ribbon and tag accent' },
      ],
    },
  ],
  hazard: [
    {
      id: 'shape',
      label: 'Форма опасности',
      customPlaceholder: 'своя опасность (например: злая шишка, грозовая тучка)…',
      options: [
        { id: 'icicle', label: 'Острая сосулька', promptEn: 'sharp pointed falling danger icicle crystal' },
        { id: 'angry_snowball', label: 'Злой снежный ком', promptEn: 'mischievous grumpy falling snowball with sharp frost spikes and angry eyebrows' },
        { id: 'ice_urchin', label: 'Колючий ёж-лёд', promptEn: 'spiky jagged ice hazard crystal ball with menacing sharp points' },
        { id: 'cracked_block', label: 'Расколотая глыба', promptEn: 'heavy angular jagged falling ice chunk with deep cracks' },
        { id: 'ice_star', label: 'Колючая звезда', promptEn: 'sharp menacing jagged crystal ice shuriken star' },
      ],
    },
    {
      id: 'material',
      label: 'Материал и фактура',
      customPlaceholder: 'своя фактура (например: дымчатый лёд, острый камень)…',
      options: [
        { id: 'crystal_ice', label: 'Прозрачный лёд', promptEn: 'hard sharp faceted glacial ice texture with crisp white specular edges' },
        { id: 'cracked_frost', label: 'Иней и трещины', promptEn: 'rough frosted surface with dark contrasting cracks' },
        { id: 'metallic_cold', label: 'Колючий иней', promptEn: 'hard frozen shards pointing outward cleanly' },
      ],
    },
    {
      id: 'accent',
      label: 'Опасный акцент',
      customPlaceholder: 'свой акцент опасности (например: молнии, фиолетовый край)…',
      options: [
        { id: 'coral_warn', label: 'Коралловый блик', promptEn: 'warning coral-red inner glint contrasting sharply against the ice' },
        { id: 'dark_blue', label: 'Тёмно-синий контур', promptEn: 'bold deep indigo-blue sharp outline for instant danger reading' },
        { id: 'electric_cyan', label: 'Резкий ледяной край', promptEn: 'high-contrast crisp icy cyan edge flare and sharp shadow' },
      ],
    },
  ],
  bonus: [
    {
      id: 'shape',
      label: 'Вид награды',
      customPlaceholder: 'свой бонус (например: ключик, золотое перо, пончик)…',
      options: [
        { id: 'gold_coin', label: 'Золотая монета', promptEn: 'shiny golden coin with a snowflake relief emblem' },
        { id: 'star_ornament', label: 'Звезда-игрушка', promptEn: 'radiant golden Christmas star bonus ornament' },
        { id: 'crystal_heart', label: 'Золотой кристалл', promptEn: 'precious faceted glowing golden winter crystal' },
        { id: 'lollipop', label: 'Сияющий леденец', promptEn: 'golden-striped glowing holiday lollipop' },
      ],
    },
    {
      id: 'accent',
      label: 'Эффект ценности',
      customPlaceholder: 'свой эффект (например: коронка, радужные искры)…',
      options: [
        { id: 'glow_aura', label: 'Тёплое сияние', promptEn: 'warm radiant golden sparkle glow' },
        { id: 'ribbon_gem', label: 'Драгоценный блеск', promptEn: 'crisp jewel shine highlights and tiny stars' },
      ],
    },
  ],
  ui_badge: [
    {
      id: 'shape',
      label: 'Композиция логотипа',
      customPlaceholder: 'своя идея эмблемы (например: пингвин на подарке)…',
      options: [
        { id: 'hero_circle', label: 'Герой в круге', promptEn: 'round game emblem badge featuring the cute hero and gift inside a clean circle frame, no text' },
        { id: 'gift_star', label: 'Подарок со звездой', promptEn: 'round game icon badge with a festive gift box and bright star above, no text' },
        { id: 'shield_logo', label: 'Щит с короной', promptEn: 'cute fairytale crest badge with a snowflake, gift and winter crown, no text' },
      ],
    },
    {
      id: 'accent',
      label: 'Оформление рамки',
      customPlaceholder: 'своя рамка (например: еловые ветки, звёздный венок)…',
      options: [
        { id: 'gold_ring', label: 'Золотая рамка', promptEn: 'polished golden border ring with clean crisp edges' },
        { id: 'frost_ring', label: 'Ледяной кант', promptEn: 'crisp icy blue and white scalloped emblem border' },
      ],
    },
  ],
};

export interface MiniCheckDef {
  id: string;
  label: string;
}

export const ASSET_MINI_CHECKS: Record<string, MiniCheckDef[]> = {
  background: [
    { id: 'calm_bottom', label: 'Низ картинки спокойный — там бегает герой' },
    { id: 'no_noise_center', label: 'Нет букв, лиц и лишнего шума в центре' },
  ],
  sprite: [
    { id: 'clear_silhouette', label: 'Чёткий силуэт — узнаётся с первого взгляда' },
    { id: 'visible_on_bg', label: 'Хорошо виден поверх твоего фона' },
    { id: 'no_white_box', label: 'Нет белого квадрата вокруг (чистый PNG)' },
  ],
};

export const ASSET_TEMPLATES: AssetSlotTemplate[] = [
  {
    slotId: 'background',
    stepIndex: 2,
    durationLabel: '≈3 мин',
    title: 'Фон сцены',
    shortTitle: 'Фон',
    description: 'Спокойный зимний пейзаж, поверх которого падают все предметы и проверяется контраст героев.',
    stepGoal: 'Начнём с фона — это самый быстрый шаг (без вырезания фона). В Flow выбери горизонтальный формат 4:3, чтобы он идеально лёг на поле игры 700×520.',
    stepHowTo: [
      'Открой Flow и выбери горизонтальный формат 4:3 — холст в пикселях там не нужен.',
      'Вставь готовый промпт (или опиши свой фон) и сохрани картинку.',
      'Загрузи сюда — сайт сам аккуратно подгонит её под игровое поле.',
    ],
    balanceTip: 'Не перегружай центр мелкими деталями — там падают подарки и льдины.',
    contrastTip: 'Спокойные тона без белых вспышек — так герой и подарки видны сразу.',
    required: true,
    flowRatioLabel: '4:3',
    flowHint: 'В Flow выбери горизонтальный 4:3 — идеально под поле игры 700×520.',
    needsPhotoroom: false,
    gameDisplaySize: 'всё поле',
    recommendedSize: '4:3 в Flow → всё поле (1400×1040)',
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
    slotId: 'player',
    stepIndex: 3,
    durationLabel: '≈3 мин',
    title: 'Герой',
    shortTitle: 'Герой',
    description: 'Главный персонаж, который ловит подарки и уворачивается от льдин внизу экрана.',
    stepGoal: 'В Google Flow выбери 1:1 (Профиль) — сайт сам подгонит героя под ~256×256 px для игры.',
    stepHowTo: [
      'Продумай внешность героя: вид, одежду, характер и цвета.',
      'В Flow выбери соотношение 1:1 и сгенерируй картинку.',
      'Убери белый фон в Photoroom и загрузи прозрачный PNG сюда.',
    ],
    balanceTip: 'Центр картинки должен совпадать с телом героя — так поимка ощущается честно.',
    contrastTip: 'Герой накладывается прямо на твой фон из шага 2 — проверь, не сливается ли он.',
    required: true,
    flowRatioLabel: '1:1',
    flowHint: 'В Flow выбери 1:1 — сайт сам подгонит под ~256×256.',
    needsPhotoroom: true,
    gameDisplaySize: '~256×256',
    recommendedSize: '1:1 в Flow → ~256×256 px',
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
    stepIndex: 4,
    durationLabel: '≈3 мин',
    title: 'Подарок',
    shortTitle: 'Подарок',
    description: 'Основной полезный предмет (+1 очко). Пропуск подарка не отнимает жизнь.',
    stepGoal: 'В Flow выбери 1:1 — сайт сам подгонит подарок под игровой размер ~80×80 px (с запасом чёткости).',
    stepHowTo: [
      'Выбери форму, материал и акцент подарка.',
      'В Flow выбери 1:1 и сгенерируй один предмет по центру на белом фоне.',
      'Вырежи фон на photoroom.com и загрузи прозрачный PNG.',
    ],
    balanceTip: 'Округлая или аккуратная форма — легко отличить от колючей льдины.',
    contrastTip: 'Яркие тёплые или контрастные цвета, чтобы подарок выделялся на твоём фоне.',
    required: true,
    flowRatioLabel: '1:1',
    flowHint: 'В Flow выбери 1:1 — сайт сам подгонит под ~80×80.',
    needsPhotoroom: true,
    gameDisplaySize: '~80×80',
    recommendedSize: '1:1 в Flow → ~80×80 px',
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
    stepIndex: 5,
    durationLabel: '≈3 мин',
    title: 'Льдина',
    shortTitle: 'Льдина',
    description: 'Единственный предмет, который отнимает 1 жизнь при столкновении.',
    stepGoal: 'В Flow выбери 1:1 — сайт сам подгонит опасный предмет под ~80×80 px.',
    stepHowTo: [
      'Выбери форму, фактуру и тревожный акцент льдины.',
      'В Flow выбери 1:1 — предмет получится крупным, по центру на белом фоне.',
      'Убери белый фон в Photoroom и загрузи прозрачный PNG.',
    ],
    balanceTip: 'Острый, «колючий» силуэт — игрок за долю секунды понимает, что нужно увернуться.',
    contrastTip: 'Непохожа на подарок ни формой, ни цветом.',
    required: true,
    flowRatioLabel: '1:1',
    flowHint: 'В Flow выбери 1:1 — сайт сам подгонит под ~80×80.',
    needsPhotoroom: true,
    gameDisplaySize: '~80×80',
    recommendedSize: '1:1 в Flow → ~80×80 px',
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
    slotId: 'bonus',
    stepIndex: 6,
    durationLabel: 'PRO · ≈2 мин',
    title: 'Золотой бонус',
    shortTitle: 'Бонус',
    description: 'Редкая награда для PRO-шага (+3 очка и продление комбо-серии).',
    stepGoal: 'Опциональный PRO-шаг: в Flow выбери 1:1 — сайт сам подгонит золотой бонус под ~80×80 px.',
    stepHowTo: [
      'Выбери вид награды и эффект ценности.',
      'В Flow выбери 1:1 и сгенерируй предмет на белом фоне.',
      'Вырежи фон в Photoroom и загрузи прозрачный PNG.',
    ],
    balanceTip: 'Должен выглядеть ценнее обычного подарка (золото, свечение, звезда).',
    contrastTip: 'Тёплое золото — мгновенно притягивает взгляд на зимнем фоне.',
    required: false,
    flowRatioLabel: '1:1',
    flowHint: 'В Flow выбери 1:1 — сайт сам подгонит под ~80×80.',
    needsPhotoroom: true,
    gameDisplaySize: '~80×80',
    recommendedSize: '1:1 в Flow → ~80×80 px',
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
    stepIndex: 7,
    durationLabel: 'PRO · ≈2 мин',
    title: 'Значок игры',
    shortTitle: 'Значок',
    description: 'Эмблема твоей игры (герой + подарок в круге) — финальный штрих дизайнера.',
    stepGoal: 'Нарисуй эмблему своей игры! В Flow выбери 1:1 — сайт сделает аккуратную иконку.',
    stepHowTo: [
      'Выбери композицию и рамку логотипа.',
      'В Flow выбери 1:1 — попроси крупный символ без мелкого текста.',
      'Вырежи фон в Photoroom и загрузи PNG — у твоей игры появится своё лого!',
    ],
    balanceTip: 'Один крупный узнаваемый символ, читаемый даже в маленьком размере.',
    contrastTip: 'Прозрачный фон PNG без тонкого мелкого текста.',
    required: false,
    flowRatioLabel: '1:1',
    flowHint: 'В Flow выбери 1:1 — сайт сам подгонит под иконку.',
    needsPhotoroom: true,
    gameDisplaySize: 'иконка',
    recommendedSize: '1:1 в Flow → иконка (128×128)',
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
    defaultMode: 'scaffold',
    goal: 'Давай научим героя ехать ещё и вправо! Движение влево уже готово — осталось добавить 2 строки для правой стрелки.',
    why: 'Вправо — это рост координаты x. Вместо минуса -= будем ставить плюс +=.',
    whySticker: {
      title: 'Куда едет герой по оси x',
      items: [
        { label: '0 (лево) ←', tone: 'neutral' },
        { label: 'player.x -=', tone: 'coral' },
        { label: '🧍 Герой', tone: 'teal' },
        { label: 'player.x +=', tone: 'mint' },
        { label: '→ 620 (право)', tone: 'neutral' },
      ],
    },
    visualDiagram: 'move',
    explainIntro:
      'Слева у экрана x = 0, справа x = 620. Влево x уменьшается (-=), вправо — увеличивается (+=).',
    rememberRule: 'Изучаем эти 2 строки:',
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
        token: 'if game.key_down("RIGHT"):',
        text: 'Проверяет, зажата ли стрелка вправо. Двоеточие «:» и сдвиг на 4 пробела ниже показывают, что делать при нажатии.',
        example: 'Нажата → работает строка ниже · не нажата → пропускаем',
      },
      {
        token: 'player.x',
        text: 'Координата героя по горизонтали (слева направо).',
        example: 'x = 0 (левый край) → x = 310 (середина) → x = 620 (правый край)',
      },
      {
        token: '+=',
        text: 'Берёт текущее число, прибавляет правую часть и сразу сохраняет обратно.',
        example: 'Было player.x = 310 → прибавили 5 → стало player.x = 315 (шаг вправо)',
      },
      {
        token: 'speed * dt',
        text: 'Умножаем скорость на dt — крошечный кусочек секунды, чтобы герой ехал плавно на любом компьютере.',
        example: '300 × 0.016 ≈ 5 пикселей за 1 кадр',
      },
    ],
    rememberTranslation: 'Смысл: «Если зажата стрелка →, прибавляй к player.x примерно по 5 пикселей за кадр».',
    needSteps: [
      'Проверить правую кнопку: if game.key_down("RIGHT"): (и двоеточие «:» в конце).',
      'На следующей строке со сдвигом (Tab) прибавить шаг: player.x += speed * dt.',
    ],
    commandBreakdown: [
      {
        token: 'if game.key_down("RIGHT"):',
        meaning: 'если зажата стрелка вправо',
        example: 'нажата → сработает строка ниже',
      },
      {
        token: 'player.x',
        meaning: 'позиция героя слева направо',
        example: 'от 0 (лево) до 620 (право)',
      },
      {
        token: '+=',
        meaning: 'прибавить к текущему значению и сохранить',
        example: '310 += 5 → станет 315',
      },
      {
        token: 'speed * dt',
        meaning: 'dt — крошечный кусочек секунды, чтобы герой ехал плавно на любом компьютере',
        example: '300 × 0.016 ≈ 5 пикселей',
      },
    ],
    hintIdea: 'Всё так же, как у "LEFT" выше, только пишем "RIGHT" и знак += вместо -=.',
    hintFirstLine: 'if game.key_down("RIGHT"):',
    hintTemplate: 'if game.key_down("RIGHT"):\n    player.x ___ speed * dt',
    hint: 'if game.key_down("RIGHT"):\n    player.x += speed * dt',
    letWriteCodeIntro:
      'Посмотри на образец LEFT выше и заполни 2 строки для правой стрелки.',
    whereToWrite: 'Впиши пропуски в каркасе (или нажми «Убрать каркас, пишу с нуля»).',
    whereToWriteScratch: 'Допиши 2 строки в выделенной зоне — после «:» Enter сам сделает отступ.',
    writeSlotPrompt: 'строка 1: проверь правую стрелку · строка 2: прибавь шаг',
    writeSlotLinePrompts: [
      'строка 1: проверь нажатие правой стрелки ("RIGHT")',
      'строка 2 (Tab): прибавь speed * dt к player.x',
    ],
    writeSlotFallbackAfter: 'player.x -= speed * dt',
    writeSteps: [
      {
        id: 't1-s1',
        text: 'Строка 1: если нажата стрелка вправо →',
        codeSnippet: 'if game.key_down("RIGHT"):',
        check: (code) => /if\s+game\.key_down\(\s*["']RIGHT["']\s*\)\s*:/.test(activePythonCode(code)),
      },
      {
        id: 't1-s2',
        text: 'Строка 2: сдвиг (Tab) и прибавь скорость →',
        scaffoldText: 'Строка 2: прибавь скорость →',
        codeSnippet: 'player.x += speed * dt',
        check: (code) =>
          /player\.x\s*\+=\s*(?:speed\s*\*\s*dt|dt\s*\*\s*speed)/.test(activePythonCode(code)),
      },
      {
        id: 't1-s3',
        text: 'Проверь код и доедь в игре от ёлки до ёлки',
        check: (_code, verified) => verified,
      },
    ],
    ghostHint: '# 1) условие для кнопки "RIGHT" с двоеточием «:»\n        # 2) со сдвигом (Tab) прибавь speed * dt к player.x',
    testMission: {
      playCta: 'Поиграй: проверь стрелки!',
      title: 'Доедь от левой ёлки до правой',
      checkKind: 'edge_to_edge',
      speedExperimentHint: true,
    },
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
      const active = activePythonCode(code);
      const hasRight = /game\.key_down\(\s*["']RIGHT["']\s*\)/.test(active);
      if (!hasRight) {
        const wrongCaseKey = /game\.key_down\(\s*["']right["']\s*\)/i.test(active);
        if (wrongCaseKey) {
          return {
            passed: false,
            feedback: 'Имена кнопок пишутся заглавными буквами: "RIGHT", как "LEFT" в образце.',
          };
        }
        if (/game\.key_down\(\s*["']UP["']\s*\)/i.test(active)) {
          return {
            passed: false,
            feedback: 'С "UP" игра ждала бы стрелку вверх — а наш герой ездит вправо! Выбери "RIGHT".',
          };
        }
        const leftKeyMatches = active.match(/game\.key_down\(\s*["']LEFT["']\s*\)/g) ?? [];
        if (leftKeyMatches.length >= 2) {
          return {
            passed: false,
            feedback: 'Ты оставил "LEFT" из образца — так герой дважды едет влево, а вправо не двигается! Выбери "RIGHT".',
          };
        }
        return { passed: false, feedback: 'Добавь проверку правой стрелки: if game.key_down("RIGHT"):' };
      }

      const rightIdx = active.search(/game\.key_down\(\s*["']RIGHT["']\s*\)\s*:/);
      const rightSlice = rightIdx >= 0 ? active.slice(rightIdx) : active;
      const rightLines = rightSlice.split('\n');
      const bodyLines: string[] = [];
      for (let i = 1; i < rightLines.length; i++) {
        const ln = rightLines[i];
        if (/^\s{0,4}(?:if|elif|else|for|def)\b/.test(ln)) break;
        bodyLines.push(ln);
      }
      const rightBody = bodyLines.join('\n');

      if (/player\.x\s*-=/.test(rightBody)) {
        return {
          passed: false,
          feedback: 'Ты оставил знак -= из образца. С ним по стрелке вправо герой поедет влево! Поменяй -= на +=.',
        };
      }

      const plusMatch = rightBody.match(/player\.x\s*\+=\s*(.+)/);
      if (!plusMatch) {
        return {
          passed: false,
          feedback: 'Внутри if game.key_down("RIGHT"): прибавь скорость к координате: player.x += speed * dt',
        };
      }
      const rhs = plusMatch[1].trim();
      if (!/\bdt\b/.test(rhs)) {
        return {
          passed: false,
          feedback: 'Не забудь dt — вспомни подсказку про крошечный кусочек секунды: player.x += speed * dt',
        };
      }
      if (!/\bspeed\b/.test(rhs)) {
        return { passed: false, feedback: 'Умножь переменную speed на dt: player.x += speed * dt' };
      }
      return { passed: true, feedback: 'Отлично! Попробуй подвигать героя стрелками ← и → (или кнопками под сценой).' };
    },
  },
  {
    id: 'task-2',
    index: 2,
    title: 'Подарок падает сверху',
    shortTitle: 'Падение',
    durationLabel: '4 мин',
    isOptional: false,
    defaultMode: 'scaffold',
    goal: 'Создай подарок как героя в образце, а потом заставь его падать вниз знакомым +=.',
    why: 'Подарок создаётся точно так же, как герой, а падает вниз через знакомое += по оси y.',
    whySticker: {
      title: 'Цикл падения',
      items: [
        { label: 'Падает (y +=)', tone: 'teal' },
        { label: '→ Низ (y > 520)', tone: 'neutral' },
        { label: '→ Верх (y = -40)', tone: 'mint' },
      ],
    },
    visualDiagram: 'fall',
    explainIntro:
      'В этом шаге нет новых сложных команд! Создаём подарок точно как героя (player), а двигаем вниз точно как двигали героя вправо — через +=.',
    rememberRule: 'Два знакомых образца:',
    rememberCode: '# 1) Движок уже создал героя:\nplayer = game.create_sprite("player", x=310, y=410)\n\n# 2) В шаге 1 ты уже двигал героя по x:\nplayer.x += speed * dt',
    rememberDetails: [
      {
        token: 'gift = game.create_sprite("gift", x=300, y=0)',
        text: 'Создаёт подарок в точке (x, y). Кавычки и скобки в каркасе уже стоят снаружи.',
        example: 'Поменяй x на 120 или 500 — подарок стартует левее или правее',
      },
      {
        token: 'gift.y += gift_speed * dt',
        text: 'Прибавляет скорость gift_speed (пикселей в секунду) к координате y — в играх y растёт вниз!',
        example: 'Знак -= отправил бы подарок вверх, а += ведёт вниз. После падения y = -40 возвращает его чуть выше верха экрана.',
      },
    ],
    rememberTranslation: 'Смысл: «Поставь подарок на старт (x, y) и каждый кадр прибавляй += к его высоте y».',
    needSteps: [
      'Слот 1: создай подарок gift по образцу героя (имена gift, координаты любые внутри экрана).',
      'Слот 2: впиши +=, чтобы подарок падал вниз по оси y.',
    ],
    commandBreakdown: [
      {
        token: 'game.create_sprite("gift", x=300, y=0)',
        meaning: 'ставит картинку подарка на экран',
        example: 'x=120 — слева, x=300 — центр, x=500 — справа',
      },
      {
        token: 'gift.y += gift_speed * dt',
        meaning: 'прибавляет шаг вниз (ось y растёт вниз)',
        example: 'точно как player.x += speed * dt из шага 1',
      },
    ],
    hintIdea: 'Посмотри на строку с player сверху — замени player на gift. А во втором слоте поставь +=, как в шаге 1 для движения вправо.',
    hintFirstLine: 'gift = game.create_sprite("gift", x=300, y=0)',
    hintTemplate: 'gift = game.create_sprite("gift", x=300, y=0)\ngift.y += gift_speed * dt',
    hint: 'gift = game.create_sprite("gift", x=300, y=0)\ngift.y += gift_speed * dt',
    letWriteCodeIntro:
      'Два знакомых действия: создай подарок как героя и прибавляй += к y.',
    whereToWrite: 'Впиши имена в слот 1 и знак += в слот 2 (кавычки и скобки уже снаружи).',
    whereToWriteScratch: 'Создай подарок gift в слоте 1 и допиши падение gift.y += gift_speed * dt в слоте 2.',
    writeSlotPrompt: '1) создай подарок gift · 2) падение gift.y += gift_speed * dt',
    writeSlotLinePrompts: [
      '1) создай gift по образцу player (x=300, y=0)',
      '2) прибавь gift_speed * dt к gift.y',
    ],
    writeSlotFallbackAfter: '# Слот 1',
    writeSteps: [
      {
        id: 't2-s1',
        text: 'Создать gift (выбрать x)',
        scaffoldText: 'Выбрать x для подарка',
        scratchText: 'Создать gift с координатами x и y',
        check: (code) =>
          /\bgift\s*=\s*game\.create_sprite\(\s*["']gift["']\s*,\s*x\s*=\s*-?\d+\s*,\s*y\s*=\s*-?\d+\s*\)/.test(
            activePythonCode(code)
          ),
      },
      {
        id: 't2-s2',
        text: 'Написать падение вниз (+=)',
        scaffoldText: 'Направить падение вниз (+=)',
        scratchText: 'Написать gift.y += gift_speed * dt',
        check: (code) =>
          /gift\.y\s*\+=\s*(?:gift_speed\s*\*\s*dt|dt\s*\*\s*gift_speed|\d+)/.test(
            activePythonCode(code)
          ),
      },
      {
        id: 't2-s3',
        text: 'Разобрать перевод кода',
        check: (_code, verified) => verified,
      },
      {
        id: 't2-s4',
        text: 'Попробовать 3 разных x',
        check: (_code, verified) => verified,
      },
    ],
    testMission: {
      playCta: 'Поиграть и попробовать 3 позиции',
      title: 'Поставь подарок в 3 разных местах',
      checkKind: 'gift_positions',
      speedExperimentHint: false,
    },
    checkDescription: 'Подарок создан по образцу героя и падает вниз (gift.y += ...)',
    concepts: ['create_sprite', 'координаты x и y', 'gift.y +='],
    designerTip: 'Подарок должен хорошо отличаться по цвету и форме от фона даже в движении.',
    starterCode: `from winter_game import game

# Образец движка: уже работает, сделай так же для подарка
player = game.create_sprite("player", x=310, y=410)
# СЛОТ 1: подарок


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

    # СЛОТ 2: падение вниз
    gift.y -= gift_speed * dt

    # Готово: возврат наверх
    if gift.y > game.height:
        gift.y = -40
`,
    solutionCode: `from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=300, y=0)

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
`,
    validate: (code, ctx) => {
      if (ctx.errorCount > 0) return { passed: false, feedback: 'Сначала исправь ошибку, указанную в консоли.' };
      const active = activePythonCode(code);

      // Slot 1 checks — gentle, quote/paren aware, accepts any reasonable coordinates
      const hasCreateCall = /create_sprite/.test(active.replace(/player\s*=\s*game\.create_sprite\([^\n]*/g, ''));
      const giftAssignMatch = active.match(
        /\b([a-zA-Z_]\w*)\s*=\s*game\.create_sprite\(\s*(["']?)([^"',)\s]*)(["']?)\s*,\s*x\s*=\s*(-?\d+)\s*,\s*y\s*=\s*(-?\d+)\s*\)/g
      );
      const giftLineMatch = active
        .split('\n')
        .find((ln) => ln.includes('create_sprite') && !ln.includes('player ='));

      if (!giftLineMatch || !hasCreateCall) {
        return {
          passed: false,
          feedback: 'В слоте 1 создай подарок по образцу героя сверху: gift = game.create_sprite("gift", x=300, y=0).',
        };
      }

      // Check quotes & parentheses gently
      const parensBalanced =
        (giftLineMatch.match(/\(/g)?.length ?? 0) === (giftLineMatch.match(/\)/g)?.length ?? 0) &&
        giftLineMatch.includes('(');
      if (!parensBalanced) {
        return {
          passed: false,
          feedback: 'В слоте 1 потерялась круглая скобка ( ). Посмотри на образец player = game.create_sprite("player", x=310, y=410).',
        };
      }
      if (!/create_sprite\(\s*["'][^"']+["']/.test(giftLineMatch)) {
        return {
          passed: false,
          feedback: 'Имя картинки должно быть в кавычках — как "player" в образце: game.create_sprite("gift", x=300, y=0).',
        };
      }

      const fullGiftMatch = giftLineMatch.match(
        /^\s*([a-zA-Z_]\w*)\s*=\s*game\.create_sprite\(\s*["']([^"']+)["']\s*,\s*x\s*=\s*(-?\d+)\s*,\s*y\s*=\s*(-?\d+)\s*\)/
      );
      if (!fullGiftMatch || !giftAssignMatch) {
        return {
          passed: false,
          feedback: 'Сверь слот 1 с образцом героя: gift = game.create_sprite("gift", x=300, y=0) — можно поставить любые числа x и y.',
        };
      }

      const [, varName, spriteName, xStr, yStr] = fullGiftMatch;
      if (varName.trim() !== 'gift') {
        return {
          passed: false,
          feedback: `Слева от «=» назови объект gift (сейчас ${varName}), чтобы строчка gift.y += знала, что двигать.`,
        };
      }
      if (spriteName.trim() !== 'gift') {
        return {
          passed: false,
          feedback: `Внутри кавычек напиши "gift" (сейчас "${spriteName}"), как "player" у героя в образце.`,
        };
      }

      const xVal = Number(xStr);
      const yVal = Number(yStr);
      if (xVal < 0 || xVal > 660) {
        return {
          passed: false,
          feedback: `С x=${xVal} подарок уедет за экран! Выбери число от 0 до 640 (например 120, 300 или 500).`,
        };
      }
      if (yVal < -120 || yVal > 460) {
        return {
          passed: false,
          feedback: `С y=${yVal} подарок окажется слишком далеко от сцены. Попробуй y=0 или число от -80 до 300.`,
        };
      }

      // Slot 2 checks — accepts += with or without spaces; soft question on -=
      const updateBody = active.split(/def\s+update\s*\([^)]*\)\s*:/)[1] || '';
      if (/gift\.y\s*-=/.test(updateBody)) {
        return {
          passed: false,
          feedback: 'Подарок летит вверх — точно ли вниз? Поменяй знак -= на += (в играх координата y растёт вниз).',
        };
      }
      if (!/gift\.y\s*\+=\s*(?:gift_speed\s*\*\s*dt|dt\s*\*\s*gift_speed|\d+)/.test(updateBody)) {
        return {
          passed: false,
          feedback: 'В слоте 2 поставь +=, чтобы подарок падал вниз: gift.y += gift_speed * dt (как в шаге 1!).',
        };
      }

      return {
        passed: true,
        feedback: `Готово! Подарок стартует в x=${xVal} и плавно падает вниз. Попробуй ещё 2 позиции x!`,
      };
    },
  },
  {
    id: 'task-3',
    index: 3,
    title: 'Столкновения: подарок и льдина',
    shortTitle: 'Столкновения',
    durationLabel: '10 мин',
    isOptional: false,
    defaultMode: 'scaffold',
    goal: 'Напиши один блок if/elif: за подарок начисляй +1 очко, за льдину снимай −1 жизнь.',
    why: 'В настоящей игре оба столкновения живут в одном блоке: if проверяет подарок, а elif — льдину.',
    whySticker: {
      title: 'Два столкновения — один блок',
      items: [
        { label: 'if подарок → score += 1', tone: 'mint' },
        { label: 'elif льдина → lives -= 1', tone: 'coral' },
      ],
    },
    visualDiagram: 'overlap',
    explainIntro:
      'Смотри на два образца-зеркала рядом: ветка подарка прибавляет очко, а ветка льдины по такому же шаблону отнимает жизнь. Собери 4 слота по порядку!',
    rememberRule: 'Два образца-зеркала — Образец А и Образец Б:',
    rememberCode: '# Образец А (подарок):\nif game.overlaps(player, gift):\n    score += 1\n\n# Образец Б (льдина):\nelif game.overlaps(player, hazard):\n    lives -= 1',
    rememberDetails: [
      {
        token: 'if game.overlaps(player, gift):',
        text: 'Первая проверка: если герой касается подарка, выполняем код внутри.',
        example: 'Образец А → награда',
      },
      {
        token: 'score += 1',
        text: 'Прибавляет 1 очко к счёту.',
        example: 'было 2 → стало 3',
      },
      {
        token: 'elif game.overlaps(player, hazard):',
        text: '«Иначе, если»: проверяет льдину в том же блоке столкновений.',
        example: 'Образец Б → опасность',
      },
      {
        token: 'lives -= 1',
        text: 'Отнимает 1 жизнь при ударе об льдину.',
        example: 'было 3 → стало 2',
      },
    ],
    rememberTranslation: 'Смысл: «Если задел подарок — +1 очко. Иначе, если задел льдину — −1 жизнь».',
    needSteps: [
      'Слот 1: проверка касания подарка (if game.overlaps(player, gift):).',
      'Слот 2: прибавить очко (score += 1).',
      'Слот 3: проверка касания льдины (elif game.overlaps(player, hazard):).',
      'Слот 4: отнять жизнь (lives -= 1).',
    ],
    commandBreakdown: [
      {
        token: 'if game.overlaps(a, b):',
        meaning: 'проверяет, пересекаются ли две картинки',
        example: 'player и gift → касание',
      },
      {
        token: 'elif ...:',
        meaning: 'вторая ветка проверки («иначе, если»)',
        example: 'сразу проверяем льдину',
      },
      {
        token: 'score += 1 / lives -= 1',
        meaning: 'прибавляет очко или отнимает жизнь',
        example: 'подарок → +1, льдина → −1',
      },
    ],
    hintIdea: 'Заполни 4 слота по двум образцам: сверху подарок (if + score += 1), снизу льдина (elif + lives -= 1).',
    hintFirstLine: 'if game.overlaps(player, gift):',
    hintTemplate:
      'if game.overlaps(player, gift):\n    score += 1\nelif game.overlaps(player, hazard):\n    lives -= 1',
    hint:
      'if game.overlaps(player, gift):\n    score += 1\n    gift.y = -40\nelif game.overlaps(player, hazard):\n    lives -= 1\n    hazard.y = -200',
    letWriteCodeIntro:
      'Собери 4 пронумерованных слота столкновений: сначала подарок, потом льдина.',
    whereToWrite: 'Выбирай варианты в слотах 1–4 — строки кода обновятся сразу справа.',
    whereToWriteScratch: 'Напиши блок if для подарка (score += 1) и elif для льдины (lives -= 1).',
    writeSlotPrompt: '1) if gift  2) score += 1  3) elif hazard  4) lives -= 1',
    writeSlotLinePrompts: [
      '1) проверка касания подарка (if)',
      '2) прибавь очко (score += 1)',
      '3) проверка касания льдины (elif)',
      '4) отними жизнь (lives -= 1)',
    ],
    writeSlotFallbackAfter: 'hazard.y += hazard_speed * dt',
    writeSteps: [
      {
        id: 't3-s1',
        text: 'Слот 1: if game.overlaps(player, gift):',
        check: (code) =>
          /if\s+game\.overlaps\(\s*player\s*,\s*gift\s*\)\s*:/.test(activePythonCode(code)),
      },
      {
        id: 't3-s2',
        text: 'Слот 2: score += 1',
        check: (code) => {
          const active = activePythonCode(code);
          const m = active.match(
            /if\s+game\.overlaps\(\s*player\s*,\s*gift\s*\)\s*:([\s\S]*?)(?=elif\s+game\.overlaps|if\s+gift\.y|if\s+hazard\.y|$)/
          );
          return !!m && /score\s*\+=\s*1/.test(m[1]);
        },
      },
      {
        id: 't3-s3',
        text: 'Слот 3: elif game.overlaps(player, hazard):',
        check: (code) =>
          /elif\s+game\.overlaps\(\s*player\s*,\s*hazard\s*\)\s*:/.test(activePythonCode(code)),
      },
      {
        id: 't3-s4',
        text: 'Слот 4: lives -= 1',
        check: (code) => {
          const active = activePythonCode(code);
          const m = active.match(
            /elif\s+game\.overlaps\(\s*player\s*,\s*hazard\s*\)\s*:([\s\S]*?)(?=if\s+gift\.y|if\s+hazard\.y|$)/
          );
          return !!m && /lives\s*-=\s*1/.test(m[1]);
        },
      },
    ],
    testMission: {
      playCta: 'Поиграй: проверь обе ветки!',
      title: 'Поймай 3 подарка и не разбейся об льдину',
      checkKind: 'collision_both',
      speedExperimentHint: false,
    },
    checkDescription: 'В одном блоке if/elif работают подарок (+1 очко) и льдина (−1 жизнь)',
    concepts: ['if / elif', 'overlaps()', 'score += 1', 'lives -= 1'],
    designerTip: 'Сделай подарок и льдину разными по форме и цвету, чтобы игрок мгновенно их различал.',
    starterCode: `from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=180, y=0)
hazard = game.create_sprite("hazard", x=450, y=-180)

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
    hazard.y += hazard_speed * dt

    # СЛОТ 1 — если подарок коснулся героя (if условие:)

        # СЛОТ 2 — прибавить 1 очко (отступ 4 пробела)

    # СЛОТ 3 — иначе если льдина hazard коснулась героя (elif условие:)

        # СЛОТ 4 — отнять 1 жизнь (отступ 4 пробела)

    if gift.y > game.height:
        gift.y = -40
    if hazard.y > game.height:
        hazard.y = -180

    game.set_hud(score=score, lives=lives)
`,
    solutionCode: `from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=180, y=0)
hazard = game.create_sprite("hazard", x=450, y=-180)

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
    hazard.y += hazard_speed * dt

    if game.overlaps(player, gift):
        score += 1
        gift.y = -40
    elif game.overlaps(player, hazard):
        lives -= 1
        hazard.y = -200

    if gift.y > game.height:
        gift.y = -40
    if hazard.y > game.height:
        hazard.y = -180

    game.set_hud(score=score, lives=lives)
`,
    validate: (code, ctx) => {
      if (ctx.errorCount > 0) return { passed: false, feedback: 'Исправь ошибку, которую показала консоль.' };
      const activeCode = activePythonCode(code);
      if (!/if\s+game\.overlaps\(\s*player\s*,\s*gift\s*\)\s*:/.test(activeCode)) {
        return { passed: false, feedback: 'Слот 1: проверь касание подарка через if game.overlaps(player, gift):' };
      }
      const giftBlockMatch = activeCode.match(
        /if\s+game\.overlaps\(\s*player\s*,\s*gift\s*\)\s*:([\s\S]*?)(?=elif\s+game\.overlaps|if\s+gift\.y|if\s+hazard\.y|$)/
      );
      const giftBlock = giftBlockMatch ? giftBlockMatch[1] : '';
      if (!giftBlock.includes('score')) {
        return { passed: false, feedback: 'Слот 2: внутри ветки подарка прибавь очко (score += 1).' };
      }
      if (/score\s*-=/.test(giftBlock)) {
        return { passed: false, feedback: 'За подарок очки нужно прибавлять! Замени -= на += 1.' };
      }
      if (/lives\s*-=/.test(giftBlock)) {
        return { passed: false, feedback: 'Подарок не должен отнимать жизни! Там нужно score += 1.' };
      }
      if (!/score\s*\+=\s*1\b/.test(giftBlock)) {
        return { passed: false, feedback: 'Слот 2: напиши ровно score += 1.' };
      }
      if (!/elif\s+game\.overlaps\(\s*player\s*,\s*hazard\s*\)\s*:/.test(activeCode)) {
        if (/if\s+game\.overlaps\(\s*player\s*,\s*hazard\s*\)\s*:/.test(activeCode)) {
          return { passed: false, feedback: 'Слот 3: используй elif (вторую ветку того же блока) вместо второго if!' };
        }
        return { passed: false, feedback: 'Слот 3: добавь проверку льдины через elif game.overlaps(player, hazard):' };
      }
      const hazardBlockMatch = activeCode.match(
        /elif\s+game\.overlaps\(\s*player\s*,\s*hazard\s*\)\s*:([\s\S]*?)(?=if\s+gift\.y|if\s+hazard\.y|$)/
      );
      const hazardBlock = hazardBlockMatch ? hazardBlockMatch[1] : '';
      if (/score\s*-=/.test(hazardBlock) || /score\s*\+=/.test(hazardBlock)) {
        return { passed: false, feedback: 'Льдина отнимает жизни, а не очки! В слоте 4 выбери lives -= 1.' };
      }
      if (/lives\s*\+=/.test(hazardBlock)) {
        return { passed: false, feedback: 'Льдина опасна — она отнимает жизнь! Поменяй += на -= 1.' };
      }
      if (!/lives\s*-=\s*1\b/.test(hazardBlock)) {
        return { passed: false, feedback: 'Слот 4: напиши ровно lives -= 1.' };
      }
      return {
        passed: true,
        feedback: 'Отлично! В одном блоке if/elif работают и подарок (+1), и льдина (−1).',
      };
    },
  },
  {
    id: 'task-4',
    index: 4,
    title: 'Финал и сборка',
    shortTitle: 'Финал',
    durationLabel: '8 мин',
    isOptional: false,
    defaultMode: 'scaffold',
    goal: 'Настрой сложность своей игры: сколько очков нужно для победы (target) и сколько будет жизней (lives).',
    why: 'Условия >= и <= уже написаны — ты просто настраиваешь правила и получаешь свою версию игры!',
    whySticker: {
      title: 'Две концовки игры',
      items: [
        { label: 'score >= target → Победа', tone: 'mint' },
        { label: 'lives <= 0 → Конец игры', tone: 'coral' },
      ],
    },
    visualDiagram: 'end',
    explainIntro:
      'Финальный шаг! Условия победы и поражения уже стоят в коде. Выбери цель очков target, число жизней lives и тексты финала.',
    rememberRule: 'Числа управляют сложностью твоей игры:',
    rememberCode: '# Настройки сложности (меняй числа!):\ntarget = 50\nlives = 3\n\n# Условия уже готовы:\nif score >= target:\n    game.win("Победа! Молодец!")\nif lives <= 0:\n    game.end("Игра окончена!")',
    rememberDetails: [
      {
        token: 'target = 50',
        text: 'Сколько очков нужно набрать для победы: 20 — легко, 50 — норма, 100 — сложно.',
        example: 'target = 20 → быстрая победа',
      },
      {
        token: 'lives = 3',
        text: 'Сколько сердечек даётся на старте игры.',
        example: '1 — хардкор, 3 — норма, 5 — спокойно',
      },
      {
        token: 'if score >= target:',
        text: 'Условие победы: сработает, когда очки дорастут до цели (уже написано).',
        example: '50 >= 50 → экран победы',
      },
      {
        token: 'if lives <= 0:',
        text: 'Условие поражения: сработает, когда жизни закончатся (уже написано).',
        example: '0 <= 0 → экран финала',
      },
    ],
    rememberTranslation: 'Смысл: «Ты сам задаёшь сложность игры, а движок сам проверяет победу и поражение».',
    needSteps: [
      'Выбери цель очков target (например, 20, 50 или 100).',
      'Выбери стартовое число жизней lives (1, 3 или 5).',
      'Проверь обе концовки кнопками «Проверить победу» и «Проверить финал».',
    ],
    commandBreakdown: [
      {
        token: 'target = 50',
        meaning: 'цель очков для победы',
        example: '20 (легко) / 50 (норма) / 100 (сложно)',
      },
      {
        token: 'lives = 3',
        meaning: 'количество жизней в начале',
        example: '1 / 3 / 5 сердечек',
      },
      {
        token: 'game.win(...) / game.end(...)',
        meaning: 'показывает экран победы или финала',
        example: 'готовы в коде, можно менять надпись',
      },
    ],
    hintIdea: 'Подвигай ползунок target и выбери число жизней — числа сразу обновятся в коде справа!',
    hintFirstLine: 'target = 50',
    hintTemplate: 'target = 50\nlives = 3',
    hint: 'target = 50\nlives = 3\nif score >= target:\n    game.win("Победа! Молодец!")\nif lives <= 0:\n    game.end("Игра окончена!")',
    letWriteCodeIntro:
      'Задай числа сложности: цель победы target и стартовые жизни lives.',
    whereToWrite: 'Используй ползунки и кнопки ниже — условия уже написаны в коде.',
    whereToWriteScratch: 'Измени числа в строках target = ... и lives = ... сверху программы.',
    writeSlotPrompt: 'target (цель очков) · lives (жизни) · надписи финала',
    writeSlotLinePrompts: [
      '1) цель очков (target)',
      '2) жизни на старте (lives)',
      '3) текст победы / поражения',
    ],
    writeSlotFallbackAfter: 'score = 0',
    writeSteps: [
      {
        id: 't4-s1',
        text: 'Выбери цель очков (target от 5 до 200)',
        check: (code) => {
          const m = activePythonCode(code).match(/^\s*target\s*=\s*(\d+)/m);
          if (!m) return false;
          const v = Number(m[1]);
          return v >= 5 && v <= 200;
        },
      },
      {
        id: 't4-s2',
        text: 'Выбери стартовые жизни (lives от 1 до 5)',
        check: (code) => {
          const m = activePythonCode(code).match(/^\s*lives\s*=\s*(\d+)/m);
          if (!m) return false;
          const v = Number(m[1]);
          return v >= 1 && v <= 5;
        },
      },
      {
        id: 't4-s3',
        text: 'Проверь победу и поражение в окне игры',
        check: (_code, verified) => verified,
      },
    ],
    ghostHint: '# Меняй только числа: target = 20 / 50 / 100 · lives = 1 / 3 / 5',
    testMission: {
      playCta: 'Поиграй: проверь финал!',
      title: 'Нажми «Проверить победу» и «Проверить финал (0 жизней)»',
      checkKind: 'hud_alive',
      speedExperimentHint: false,
    },
    checkDescription: 'Заданы target и lives, работают экран победы и экран поражения',
    concepts: ['target', 'lives', 'победа и финал'],
    designerTip: 'Оставь верхние углы фона спокойными — там отображаются очки и сердечки жизней.',
    starterCode: `from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=180, y=0)
hazard = game.create_sprite("hazard", x=450, y=-180)

score = 0
target = 50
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
    hazard.y += hazard_speed * dt

    if game.overlaps(player, gift):
        score += 1
        gift.y = -40
    elif game.overlaps(player, hazard):
        lives -= 1
        hazard.y = -200

    if gift.y > game.height:
        gift.y = -40
    if hazard.y > game.height:
        hazard.y = -180

    game.set_hud(score=score, lives=lives)
    if score >= target:
        game.win("Победа! Молодец!")
    if lives <= 0:
        game.end("Игра окончена!")
`,
    solutionCode: `from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=180, y=0)
hazard = game.create_sprite("hazard", x=450, y=-180)

score = 0
target = 50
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
    hazard.y += hazard_speed * dt

    if game.overlaps(player, gift):
        score += 1
        gift.y = -40
    elif game.overlaps(player, hazard):
        lives -= 1
        hazard.y = -200

    if gift.y > game.height:
        gift.y = -40
    if hazard.y > game.height:
        hazard.y = -180

    game.set_hud(score=score, lives=lives)
    if score >= target:
        game.win("Победа! Молодец!")
    if lives <= 0:
        game.end("Игра окончена!")
`,
    validate: (code, ctx) => {
      if (ctx.errorCount > 0) return { passed: false, feedback: 'Исправь ошибку, которую показала консоль.' };
      const activeCode = activePythonCode(code);
      const tMatch = activeCode.match(/^\s*target\s*=\s*(\d+)/m);
      if (!tMatch) return { passed: false, feedback: 'Укажи число очков для победы: target = 50' };
      const targetVal = Number(tMatch[1]);
      if (targetVal < 5 || targetVal > 200) {
        return { passed: false, feedback: 'Выбери цель target от 5 до 200 очков (например, 20, 50 или 100).' };
      }
      const lMatch = activeCode.match(/^\s*lives\s*=\s*(\d+)/m);
      if (!lMatch) return { passed: false, feedback: 'Укажи число жизней: lives = 3' };
      const livesVal = Number(lMatch[1]);
      if (livesVal < 1 || livesVal > 5) {
        return { passed: false, feedback: 'Выбери число жизней lives от 1 до 5.' };
      }
      if (!activeCode.includes('set_hud')) {
        return { passed: false, feedback: 'Оставь строку панели сверху: game.set_hud(score=score, lives=lives)' };
      }
      if (!/if\s+score\s*>=\s*target\s*:/.test(activeCode) || !/game\.win\(\s*["'][^"']+["']\s*\)/.test(activeCode)) {
        return { passed: false, feedback: 'Оставь готовое условие победы: if score >= target: game.win("...")' };
      }
      if (!/if\s+lives\s*<=\s*0\s*:/.test(activeCode) || !/game\.end\(\s*["'][^"']+["']\s*\)/.test(activeCode)) {
        return { passed: false, feedback: 'Оставь готовое условие конца игры: if lives <= 0: game.end("...")' };
      }
      return {
        passed: true,
        feedback: `Игра готова! Победа при ${targetVal} очках, старт с ${livesVal} жизнями. Проверь обе кнопки в окне игры!`,
      };
    },
  },

  // ============== OPTIONAL PRO STEPS (including effects & random bonus) ==============
  {
    id: 'task-pro-effects',
    index: 5,
    title: 'PRO: Звук и всплывающий текст',
    shortTitle: 'Бонус: звук и текст',
    durationLabel: '5 мин',
    isOptional: true,
    defaultMode: 'scaffold',
    goal: 'Добавь живой отклик: звук и всплывающий текст «+1» за подарок и «−1 жизнь» за льдину!',
    why: 'Базовая игра уже работает — со звуком и всплывающими надписями она ощущается как настоящая аркада.',
    whySticker: {
      title: 'Эффекты отклика',
      items: [
        { label: '🎁 звон "catch" + "+1"', tone: 'mint' },
        { label: '🧊 удар "hit" + "-1 жизнь"', tone: 'coral' },
      ],
    },
    visualDiagram: 'overlap',
    explainIntro:
      'Добавим две простые команды внутрь веток подарка и льдины: game.play_sound(...) включает звук, а game.popup(...) рисует всплывающий текст.',
    rememberRule: 'Послушай звуки и добавь эффекты:',
    rememberCode: '# Для подарка:\ngame.play_sound("catch")\ngame.popup("+1", gift.x + 24, gift.y)\n\n# Для льдины:\ngame.play_sound("hit")\ngame.popup("-1 жизнь", hazard.x + 24, hazard.y)',
    rememberDetails: [
      {
        token: 'game.play_sound("catch")',
        text: 'Проигрывает весёлый звон поимки подарка.',
        example: 'звук "catch" для подарка, "hit" для льдины',
      },
      {
        token: 'game.popup("+1", x, y)',
        text: 'Показывает всплывающую надпись прямо над местом события.',
        example: '"+1" над подарком, "-1 жизнь" над льдиной',
      },
    ],
    rememberTranslation: 'Смысл: «Сделать игру яркой — при касании подарка звенит и всплывает +1, от льдины звучит удар и -1 жизнь».',
    needSteps: [
      'В ветке подарка включи звук "catch" и текст "+1".',
      'В ветке льдины включи звук "hit" и текст "-1 жизнь".',
    ],
    commandBreakdown: [
      {
        token: 'game.play_sound(имя)',
        meaning: 'включает звуковой эффект',
        example: '"catch" или "hit"',
      },
      {
        token: 'game.popup(текст, x, y)',
        meaning: 'показывает всплывающий текст',
        example: 'game.popup("+1", gift.x + 24, gift.y)',
      },
    ],
    hintIdea: 'Нажми на кнопки-варианты для обоих эффектов — можно даже послушать звуки заранее!',
    hintFirstLine: 'game.play_sound("catch")',
    hintTemplate: 'game.play_sound("catch")\ngame.popup("+1", gift.x + 24, gift.y)',
    hint: 'game.play_sound("catch")\ngame.popup("+1", gift.x + 24, gift.y)\ngame.play_sound("hit")\ngame.popup("-1 жизнь", hazard.x + 24, hazard.y)',
    letWriteCodeIntro:
      'Включи переключатель эффектов — звук и всплывающие надписи добавятся в обе ветки.',
    whereToWrite: 'Нажми «ВКЛ» — команды появятся внутри веток подарка и льдины.',
    whereToWriteScratch: 'Добавь game.play_sound(...) и game.popup(...) внутрь веток подарка и льдины.',
    writeSlotPrompt: 'Подарок: "catch" + "+1" · Льдина: "hit" + "-1 жизнь"',
    writeSlotLinePrompts: [
      '1) звук подарка ("catch")',
      '2) текст подарка ("+1")',
      '3) звук льдины ("hit")',
      '4) текст льдины ("-1 жизнь")',
    ],
    writeSlotFallbackAfter: 'score += 1',
    writeSteps: [
      {
        id: 'tpe-s1',
        text: 'Звук "catch" и popup "+1" в ветке подарка',
        check: (code) => {
          const active = activePythonCode(code);
          return /game\.play_sound\(\s*["']catch["']\s*\)/.test(active) && /game\.popup\(\s*["']\+1["']/.test(active);
        },
      },
      {
        id: 'tpe-s2',
        text: 'Звук "hit" и popup в ветке льдины',
        check: (code) => {
          const active = activePythonCode(code);
          return /game\.play_sound\(\s*["']hit["']\s*\)/.test(active) && /game\.popup\(\s*["']-1/.test(active);
        },
      },
      {
        id: 'tpe-s3',
        text: 'Проверь в игре: поймай подарок и задень льдину',
        check: (_code, verified) => verified,
      },
    ],
    ghostHint: '# catch + "+1" для подарка · hit + "-1 жизнь" для льдины',
    testMission: {
      playCta: 'Поиграй: услышь и увидь эффекты!',
      title: 'Поймай подарок или задень льдину — проверь звук и всплывающий текст',
      checkKind: 'effects_both',
      speedExperimentHint: false,
    },
    checkDescription: 'Подключены звуки "catch" / "hit" и всплывающие тексты "+1" / "-1 жизнь"',
    concepts: ['play_sound', 'popup', 'отклик'],
    designerTip: 'Короткие яркие слова вроде «+1» и «Ой!» читаются в движении намного лучше длинных фраз.',
    starterCode: `from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=180, y=0)
hazard = game.create_sprite("hazard", x=450, y=-180)

score = 0
target = 50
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
    hazard.y += hazard_speed * dt

    if game.overlaps(player, gift):
        score += 1
        # Эффекты подарка:
        gift.y = -40
    elif game.overlaps(player, hazard):
        lives -= 1
        # Эффекты льдины:
        hazard.y = -200

    if gift.y > game.height:
        gift.y = -40
    if hazard.y > game.height:
        hazard.y = -180

    game.set_hud(score=score, lives=lives)
    if score >= target:
        game.win("Победа! Молодец!")
    if lives <= 0:
        game.end("Игра окончена!")
`,
    solutionCode: `from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=180, y=0)
hazard = game.create_sprite("hazard", x=450, y=-180)

score = 0
target = 50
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
    hazard.y += hazard_speed * dt

    if game.overlaps(player, gift):
        score += 1
        game.play_sound("catch")
        game.popup("+1", gift.x + 24, gift.y)
        gift.y = -40
    elif game.overlaps(player, hazard):
        lives -= 1
        game.play_sound("hit")
        game.popup("-1 жизнь", hazard.x + 24, hazard.y)
        hazard.y = -200

    if gift.y > game.height:
        gift.y = -40
    if hazard.y > game.height:
        hazard.y = -180

    game.set_hud(score=score, lives=lives)
    if score >= target:
        game.win("Победа! Молодец!")
    if lives <= 0:
        game.end("Игра окончена!")
`,
    validate: (code, ctx) => {
      if (ctx.errorCount > 0) return { passed: false, feedback: 'Исправь ошибку, которую показала консоль.' };
      const active = activePythonCode(code);
      if (!/game\.play_sound\(\s*["']catch["']\s*\)/.test(active)) {
        return { passed: false, feedback: 'Для подарка выбери звук "catch" (game.play_sound("catch")).' };
      }
      if (!/game\.popup\(\s*["'][^"']+["']/.test(active)) {
        return { passed: false, feedback: 'Добавь всплывающий текст для подарка, например game.popup("+1", gift.x + 24, gift.y).' };
      }
      if (!/game\.play_sound\(\s*["']hit["']\s*\)/.test(active)) {
        return { passed: false, feedback: 'Для льдины выбери звук "hit" (game.play_sound("hit")).' };
      }
      if (!/game\.popup\(\s*["'][^"']*[-−]1[^"']*["']/.test(active)) {
        return { passed: false, feedback: 'Добавь всплывающий текст для льдины, например game.popup("-1 жизнь", hazard.x + 24, hazard.y).' };
      }
      return { passed: true, feedback: 'Супер! Теперь игра и звенит, и показывает всплывающие очки!' };
    },
  },

  // ============== OPTIONAL PRO STEPS (including random bonus) ==============
  {
    id: 'task-pro-random',
    index: 6,
    title: 'PRO: Случайное место подарка (random)',
    shortTitle: 'Бонус: random',
    durationLabel: '4 мин',
    isOptional: true,
    defaultMode: 'scaffold',
    isNewConcept: true,
    newConceptBadge: 'Бонус: random',
    newConceptTabLabel: 'Бонус: random',
    newConceptAccordionTitle: 'Новое: random и границы',
    newConceptSubHint: 'Теперь базовая игра готова — научим подарок сам выбирать новое место каждый раз!',
    newConceptRuleNote: 'random.randint(от, до) включает ОБЕ границы: и «от», и «до». Например, randint(1, 3) может выдать 1, 2 или 3.',
    goal: 'Заставь подарок сам выбирать новое случайное место по ширине после каждого падения!',
    why: 'Когда место каждый раз новое, играть намного интереснее и нельзя просто стоять на одном месте.',
    whySticker: {
      title: 'Случайный x',
      items: [
        { label: 'y > 520', tone: 'neutral' },
        { label: '→ y = -40', tone: 'teal' },
        { label: '→ 🎲 x = random', tone: 'mint' },
      ],
    },
    visualDiagram: 'respawn',
    explainIntro:
      'В шаге 2 ты сам менял x подарка. Теперь передадим эту работу команде random.randint(от, до) — она будет выбирать число сама!',
    rememberRule: 'Новая команда — random.randint(от, до):',
    rememberCode: 'import random\n\n# Кубик от 1 до 6 (могут выпасть и 1, и 6!)\ncube = random.randint(1, 6)\n\n# По ширине экрана: от 20 до game.width - 60\ngift.x = random.randint(20, game.width - 60)',
    rememberDetails: [
      {
        token: 'random.randint(от, до)',
        text: 'Загадывает случайное целое число — включает ОБЕ границы (и «от», и «до»).',
        example: 'random.randint(1, 6) → выпадет 1, 2, 3, 4, 5 или 6',
      },
      {
        token: '20 … game.width - 60',
        text: 'Безопасные границы по ширине: отступ слева 20 и запас справа под ширину подарка.',
        example: 'число от 20 до 640',
      },
    ],
    rememberTranslation: 'Смысл: «Вылетел подарок вниз — верни наверх и выбери новый x сам через random.randint».',
    needSteps: [
      'Внутри if gift.y > game.height: впиши границы 20 и game.width - 60.',
    ],
    commandBreakdown: [
      {
        token: 'random.randint(от, до)',
        meaning: 'случайное целое число (обе границы включены)',
        example: 'randint(1, 6) → 1…6',
      },
      {
        token: '20 … game.width - 60',
        meaning: 'безопасная ширина экрана',
        example: 'от 20 до 640',
      },
    ],
    hintIdea: 'Укажи левую границу 20 и правую границу game.width - 60.',
    hintFirstLine: '    gift.x = random.randint(20, game.width - 60)',
    hintTemplate: 'if gift.y > game.height:\n    gift.y = -40\n    gift.x = random.randint(___, ___)',
    hint: 'gift.x = random.randint(20, game.width - 60)',
    letWriteCodeIntro: 'Впиши «от» и «до» — пусть подарок сам выбирает место появления.',
    whereToWrite: 'Заполни два коротких пропуска внутри random.randint( , ).',
    whereToWriteScratch: 'Внутри if gift.y > game.height: замени 300 на random.randint(20, game.width - 60).',
    writeSlotPrompt: 'задай случайный x от 20 до game.width - 60',
    writeSlotLinePrompts: ['замени 300 на random.randint(20, game.width - 60)'],
    writeSlotFallbackAfter: 'gift.y = -40',
    writeSteps: [
      {
        id: 'tpr-s1',
        text: 'Укажи границы random.randint(20, game.width - 60)',
        check: (code) =>
          /gift\.y\s*>\s*game\.height[\s\S]*random\.randint\(\s*[^,)\s]+\s*,\s*[^)\s]+/.test(
            activePythonCode(code)
          ),
      },
      {
        id: 'tpr-s2',
        text: 'Дождись 3 случайных появлений подарка в игре',
        check: (_code, verified) => verified,
      },
    ],
    testMission: {
      playCta: 'Поиграй: посмотри 3 случайных падения!',
      title: 'Дождись 3 появлений подарка в разных местах (не у края)',
      checkKind: 'gift_fall',
      speedExperimentHint: true,
    },
    checkDescription: 'Подарок появляется в случайных безопасных местах по ширине',
    concepts: ['random.randint', 'границы экрана'],
    designerTip: 'Понаблюдай, что подарок никогда не обрезается у левого и правого края.',
    starterCode: `import random
from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=300, y=0)
hazard = game.create_sprite("hazard", x=480, y=-180)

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
        game.play_sound("catch")
        game.popup("+1", gift.x + 24, gift.y)
        gift.y = -40
    if gift.y > game.height:
        gift.y = -40
        # ТВОЙ ШАГ: вместо 300 задай случайный x (от 20 до game.width - 60)
        gift.x = 300

    hazard.y += hazard_speed * dt
    if game.overlaps(player, hazard):
        lives -= 1
        game.play_sound("hit")
        game.shake()
        game.popup("-1 жизнь", hazard.x + 24, hazard.y)
        hazard.y = -200
    if hazard.y > game.height:
        hazard.y = -160

    game.set_hud(score=score, lives=lives)
    if lives <= 0:
        game.end("Игра окончена!")
`,
    solutionCode: `import random
from winter_game import game

player = game.create_sprite("player", x=310, y=410)
gift = game.create_sprite("gift", x=300, y=0)
hazard = game.create_sprite("hazard", x=480, y=-180)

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
        game.play_sound("catch")
        game.popup("+1", gift.x + 24, gift.y)
        gift.y = -40
    if gift.y > game.height:
        gift.y = -40
        gift.x = random.randint(20, game.width - 60)

    hazard.y += hazard_speed * dt
    if game.overlaps(player, hazard):
        lives -= 1
        game.play_sound("hit")
        game.shake()
        game.popup("-1 жизнь", hazard.x + 24, hazard.y)
        hazard.y = -200
    if hazard.y > game.height:
        hazard.y = -160

    game.set_hud(score=score, lives=lives)
    if lives <= 0:
        game.end("Игра окончена!")
`,
    validate: (code, ctx) => {
      if (ctx.errorCount > 0) return { passed: false, feedback: 'Сначала исправь ошибку, указанную в консоли.' };
      const active = activePythonCode(code);
      const afterIf = active.split(/if\s+gift\.y\s*>\s*game\.height\s*:/)[1] || '';
      if (!afterIf.includes('random.randint')) {
        return {
          passed: false,
          feedback: 'Внутри if gift.y > game.height: задай gift.x через random.randint(20, game.width - 60).',
        };
      }
      if (
        /random\.randint\(\s*0\s*,/.test(afterIf) ||
        /random\.randint\([^,]+,\s*(?:game\.width|700)\s*\)/.test(afterIf)
      ) {
        return {
          passed: false,
          feedback: 'С такими границами подарок будет прилипать или вылезать за край! Держи x от 20 до game.width - 60.',
        };
      }
      if (ctx.giftRespawnXs && ctx.giftRespawnXs.length >= 3) {
        const uniqueXs = new Set(ctx.giftRespawnXs);
        if (uniqueXs.size < 2) {
          return {
            passed: false,
            feedback: 'Подарок всё время появляется в одном месте. Укажи диапазон от 20 до game.width - 60.',
          };
        }
      }
      return { passed: true, feedback: 'Супер! Теперь подарок сам выбирает случайное место каждый раз.' };
    },
  },
  {
    id: 'task-pro-bonus',
    index: 7,
    title: 'PRO: Золотой бонус (+3 очка)',
    shortTitle: 'Бонус +3',
    durationLabel: '3 мин',
    isOptional: true,
    defaultMode: 'scaffold',
    goal: 'Когда герой ловит золотую звезду (bonus) — дай сразу +3 очка и включи звук «bonus»!',
    why: 'Редкая награда делает игру интереснее: хочется рискнуть и поймать звезду.',
    whySticker: {
      title: 'Редкая награда',
      items: [
        { label: '⭐ + 🧍', tone: 'amber' },
        { label: '→', tone: 'neutral' },
        { label: '+3 очка', tone: 'mint' },
        { label: '🔔 звук bonus', tone: 'teal' },
      ],
    },
    visualDiagram: 'bonus',
    explainIntro:
      'Точно как в шаге 3 с подарком, только награда больше: +3 очка и праздничный звук "bonus" (надпись «+3» движок покажет сам!).',
    rememberRule: 'Помнишь подарок из шага 3? Сделай так же:',
    rememberCode: 'if game.overlaps(player, gift):\n    score += 1\n    game.play_sound("catch")\n\n# Для звезды (bonus):\nif game.overlaps(player, bonus):\n    score += 3\n    game.play_sound("bonus")',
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
    rememberDetails: [
      {
        token: 'if game.overlaps(player, bonus):',
        text: 'Проверяет касание героя с золотой звездой.',
        example: 'player и bonus пересеклись → даём награду',
      },
      {
        token: 'score += 3',
        text: 'Прибавляет к текущему счёту сразу 3 очка вместо 1.',
        example: 'Было score = 4 → поймал звезду → стало score = 7',
      },
      {
        token: 'game.popup("+3", bonus.x + 24, bonus.y)',
        text: 'Показывает надпись «+3» над центром звезды.',
        example: 'bonus.x = 300, bonus.y = 380 → «+3» в точке (324, 380)',
      },
      {
        token: 'game.play_sound("bonus")',
        text: 'Включает праздничный звук золотой звезды.',
        example: 'Отдельный звук «bonus» для редкой награды',
      },
    ],
    rememberTranslation: 'Смысл: «Если герой поймал звезду — прибавь 3 очка, покажи "+3" и включи звук bonus».',
    needSteps: [
      'Прибавить 3 очка: score += 3.',
      'Показать надпись "+3": game.popup("+3", bonus.x + 24, bonus.y).',
      'Включить звук: game.play_sound("bonus").',
    ],
    commandBreakdown: [
      {
        token: 'if game.overlaps(player, bonus):',
        meaning: 'если герой поймал звезду',
        example: 'касание → блок ниже',
      },
      {
        token: 'score += 3',
        meaning: 'прибавляет сразу 3 очка',
        example: 'score: 4 → 7',
      },
      {
        token: 'game.popup("+3", bonus.x + 24, bonus.y)',
        meaning: 'показывает «+3» над звездой',
        example: 'надпись в точке +24 по x',
      },
      {
        token: 'game.play_sound("bonus")',
        meaning: 'включает звук звезды',
        example: 'звук «bonus»',
      },
    ],
    hintIdea: 'Пиши внутри if game.overlaps(player, bonus): с отступом 8 пробелов: +3 очка, popup("+3", ...) и звук "bonus".',
    hintFirstLine: '    score += 3',
    hintTemplate: 'if game.overlaps(player, bonus):\n    score += 3\n    game.popup("+3", bonus.x + 24, bonus.y)\n    game.play_sound("bonus")',
    hint: 'score += 3\ngame.popup("+3", bonus.x + 24, bonus.y)\ngame.play_sound("bonus")',
    letWriteCodeIntro:
      'Выбери награду для золотой звезды: сколько очков (+3) и какой звук ("bonus").',
    whereToWrite: 'Заполни 2 коротких пропуска (надпись «+3» движок покажет сам).',
    whereToWriteScratch: 'Напиши 2 строки в выделенной зоне под if game.overlaps(player, bonus):.',
    writeSlotPrompt: '1) +3 очка · 2) звук "bonus"',
    writeSlotLinePrompts: [
      '1) прибавь 3 к score',
      '2) звук "bonus" в game.play_sound(...)',
    ],
    writeSlotFallbackAfter: 'if game.overlaps(player, bonus):',
    writeSteps: [
      {
        id: 't6-s1',
        text: 'Слот 1: прибавь 3 очка к score',
        check: (code) => {
          const part = activePythonCode(code).split('overlaps(player, bonus)')[1] || '';
          return /score\s*\+=\s*3/.test(part);
        },
      },
      {
        id: 't6-s2',
        text: 'Слот 2: звук звезды "bonus"',
        check: (code) => {
          const part = activePythonCode(code).split('overlaps(player, bonus)')[1] || '';
          return /game\.play_sound\(\s*["']bonus["']\s*\)/.test(part);
        },
      },
      {
        id: 't6-s3',
        text: 'Проверь код и поймай золотую звезду',
        check: (_code, verified) => verified,
      },
    ],
    ghostHint: '# 1) score += 3 · 2) звук "bonus"',
    testMission: {
      playCta: 'Поиграй: поймай звезду!',
      title: 'Поймай золотую звезду (+3) и посмотри на очки',
      checkKind: 'bonus_score',
      speedExperimentHint: true,
    },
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
        # ТВОЙ ШАГ (2 строки): 1) +3 очка  2) звук "bonus"


        # Эффект движка и возврат звезды наверх:
        game.popup("+3", bonus.x + 24, bonus.y)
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
      const bonusPart = activePythonCode(code).split('overlaps(player, bonus)')[1]?.split('bonus.y = -360')[0] || '';
      if (!/score\s*\+=\s*3/.test(bonusPart)) {
        return { passed: false, feedback: 'За золотую звезду даём ровно 3 очка: выбери score += 3!' };
      }
      if (/game\.play_sound\(\s*["']catch["']\s*\)/.test(bonusPart)) {
        return { passed: false, feedback: 'Звук "catch" уже у подарка — для золотой звезды выбери праздничный "bonus"!' };
      }
      if (/game\.play_sound\(\s*["']hit["']\s*\)/.test(bonusPart)) {
        return { passed: false, feedback: 'Звук "hit" грустный, для льдины — для звезды выбери "bonus"!' };
      }
      if (!/game\.play_sound\(\s*["']bonus["']\s*\)/.test(bonusPart)) {
        return { passed: false, feedback: 'В слоте 2 включи звук звезды: game.play_sound("bonus")' };
      }
      return { passed: true, feedback: 'Золотая звезда подключена! +3 очка и праздничный звук готовы.' };
    },
  },
  {
    id: 'task-pro-combo',
    index: 8,
    title: 'PRO: Ускорение и комбо-серия',
    shortTitle: 'Комбо и скорость',
    durationLabel: '3 мин',
    isOptional: true,
    defaultMode: 'scaffold',
    goal: 'Сделай так, чтобы с ростом очков подарки падали быстрее, но не быстрее 340.',
    why: 'Плавное ускорение не даёт заскучать, а ограничение min(340, ...) не даёт игре стать невозможной.',
    whySticker: {
      title: 'Плавный темп',
      items: [
        { label: '📈 +очки', tone: 'mint' },
        { label: '→ быстрее падение', tone: 'teal' },
        { label: '🛑 потолок 340', tone: 'amber' },
      ],
    },
    visualDiagram: 'speed',
    explainIntro:
      'Чем больше очков, тем быстрее падают подарки. Команда min(340, ...) ставит потолок скорости.',
    rememberRule: 'Изучаем эту строку:',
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
        token: '195 + score * 4',
        text: 'Считает новую скорость: к базовым 195 прибавляет по 4 за каждое очко.',
        example: 'score = 0 → 195 · score = 10 → 195 + 40 = 235',
      },
      {
        token: 'min(340, ...)',
        text: 'Выбирает меньшее из двух чисел, чтобы падение не стало невозможным.',
        example: 'score = 50 → 195 + 200 = 395, но min(340, 395) оставит 340',
      },
    ],
    rememberTranslation: 'Смысл: «Скорость = 195 + 4 за каждое очко, но никогда не выше 340».',
    needSteps: [
      'Заменить 200 в строке gift_speed = 200 на min(340, 195 + score * 4).',
      'Убедиться, что внизу в game.set_hud(...) передаётся combo=combo.',
    ],
    commandBreakdown: [
      {
        token: '195 + score * 4',
        meaning: 'рассчитывает скорость от очков',
        example: 'score = 10 → 235',
      },
      {
        token: 'min(340, 195 + score * 4)',
        meaning: 'ограничивает скорость потолком 340',
        example: 'min(340, 395) → 340',
      },
      {
        token: 'set_hud(..., combo=combo)',
        meaning: 'показывает серию поимок подряд',
        example: 'combo = 4 → «Серия x4»',
      },
    ],
    hintIdea: 'Замени 200 в gift_speed = 200 на формулу с потолком 340: min(340, 195 + score * 4).',
    hintFirstLine: 'gift_speed = min(340, 195 + score * 4)',
    hintTemplate: 'gift_speed = min(340, 195 + score * 4)',
    hint: 'gift_speed = min(340, 195 + score * 4)\ngame.set_hud(score=score, lives=lives, combo=combo)',
    letWriteCodeIntro:
      'Замени число 200 на формулу плавного ускорения с потолком 340.',
    whereToWrite: 'Впиши формулу в каркас-страховку.',
    whereToWriteScratch: 'Замени 200 в строке gift_speed = 200 на формулу с min(...).',
    writeSlotPrompt: 'замени число 200 на формулу с min(340, ...)',
    writeSlotLinePrompts: [
      'замени 200 на формулу с потолком 340 и score * 4',
    ],
    writeSlotFallbackAfter: 'global score, lives, combo',
    writeSteps: [
      {
        id: 't7-s1',
        text: 'Укажи потолок скорости (340) и шаг ускорения (4)',
        check: (code) => {
          const clean = activePythonCode(code);
          return clean.includes('min(') && clean.includes('score *');
        },
      },
      {
        id: 't7-s2',
        text: 'Проверь код и поймай 2 подарка подряд (серия ×2)',
        check: (_code, verified) => verified,
      },
    ],
    ghostHint: '# замени 200 на формулу с потолком min(340, 195 + score * 4)',
    testMission: {
      playCta: 'Поиграй: проверь комбо!',
      title: 'Поймай 2 подарка подряд и увидь серию ×2',
      checkKind: 'combo_play',
      speedExperimentHint: true,
    },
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

    # Уже подключено движком: combo=combo показывает серию поимок сверху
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
      const clean = activePythonCode(code);
      if (!clean.includes('min(') || !clean.includes('score *')) {
        return { passed: false, feedback: 'Выбери числа потолка и шага ускорения: min(340, 195 + score * 4)' };
      }
      return { passed: true, feedback: 'Класс! Теперь игра сама набирает темп и считает твою серию поимок.' };
    },
  },
  {
    id: 'task-pro-multi',
    index: 9,
    title: 'PRO: Несколько подарков (for)',
    shortTitle: 'Цикл for',
    durationLabel: '3 мин',
    isOptional: true,
    defaultMode: 'scaffold',
    goal: 'Добавь 3-й подарок в список gifts — цикл for сам заставит его падать!',
    why: 'Список и цикл for позволяют управлять сразу несколькими подарками без лишнего кода.',
    whySticker: {
      title: 'Список + цикл for',
      items: [
        { label: '[🎁1, 🎁2, 🎁3]', tone: 'teal' },
        { label: 'for gift in gifts:', tone: 'mint' },
        { label: '→ падают все сразу', tone: 'amber' },
      ],
    },
    visualDiagram: 'multi',
    explainIntro:
      'Сложим подарки в список gifts = [ ... ]. Цикл for сам пройдёт по каждому и опустит его вниз.',
    rememberRule: 'Изучаем эти строки:',
    rememberCode: 'gifts = [\n    game.create_sprite("gift", x=120, y=-40),\n    game.create_sprite("gift", x=340, y=-190),\n    game.create_sprite("gift", x=540, y=-320),\n]\nfor gift in gifts:',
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
        token: 'gifts = [ ... ]',
        text: 'Квадратные скобки собирают несколько предметов в один список через запятую.',
        example: 'В списке 3 подарка с разными x: 120, 340 и 540',
      },
      {
        token: 'y=-320',
        text: 'Отрицательный y ставит подарок выше верхнего края экрана, чтобы они вылетали по очереди.',
        example: 'y = -40 появится сразу, а y = -320 — через ~1.5 секунды',
      },
      {
        token: 'for gift in gifts:',
        text: 'Берёт каждый подарок из списка по очереди и выполняет для него код с отступом.',
        example: '1-й круг: x=120 · 2-й: x=340 · 3-й: x=540',
      },
    ],
    rememberTranslation: 'Смысл: «Добавь 3-й подарок в список gifts — цикл for сам заставит его падать».',
    needSteps: [
      'Добавить в список gifts строку game.create_sprite("gift", x=540, y=-320), с запятой.',
    ],
    commandBreakdown: [
      {
        token: 'gifts = [ ... ]',
        meaning: 'список подарков через запятую',
        example: '3 подарка: x=120, 340, 540',
      },
      {
        token: 'y=-320',
        meaning: 'старт высоко над экраном',
        example: 'вылетит позже первых двух',
      },
      {
        token: 'for gift in gifts:',
        meaning: 'повторяет код для каждого подарка',
        example: 'пройдёт по всем 3 по очереди',
      },
    ],
    hintIdea: 'Допиши третью строку game.create_sprite("gift", x=540, y=-320), внутри списка gifts = [...], не забудь запятую в конце.',
    hintFirstLine: '    game.create_sprite("gift", x=540, y=-320),',
    hintTemplate: 'gifts = [\n    game.create_sprite("gift", x=120, y=-40),\n    game.create_sprite("gift", x=340, y=-190),\n    game.create_sprite("gift", x=540, y=-320),\n]',
    hint: 'game.create_sprite("gift", x=540, y=-320),',
    letWriteCodeIntro:
      'Добавь 3-й подарок внутрь списка gifts = [ ... ].',
    whereToWrite: 'Впиши строку в каркас-страховку.',
    whereToWriteScratch: 'Добавь 3-й спрайт "gift" в список gifts = [...] с запятой на конце.',
    writeSlotPrompt: 'добавь 3-й подарок: x=540, y=-320 и запятая',
    writeSlotLinePrompts: [
      'строка со сдвигом: ещё один gift через create_sprite(x=540, y=-320),',
    ],
    writeSlotFallbackAfter: 'game.create_sprite("gift", x=340, y=-190),',
    writeSteps: [
      {
        id: 't8-s1',
        text: 'Добавь 3-й подарок в список gifts',
        check: (code) => (activePythonCode(code).match(/create_sprite\(\s*["']gift["']/g) || []).length >= 3,
      },
      {
        id: 't8-s2',
        text: 'Проверь код и поймай сразу несколько подарков',
        check: (_code, verified) => verified,
      },
    ],
    ghostHint: '# добавь 3-й подарок в список (x=540, y=-320) с запятой',
    testMission: {
      playCta: 'Поиграй: 3 подарка сразу!',
      title: 'Посмотри, как все 3 подарка падают одновременно',
      checkKind: 'multi_gift',
      speedExperimentHint: true,
    },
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

export const DESIGN_IMPLICIT_CHECKS: Record<string, ImplicitCheckDef> = {
  background: {
    id: 'des-bg-composition',
    domain: 'design',
    skill: 'Композиция арены',
    stepId: 'background',
    kicker: 'Идея геймдизайнера',
    prompt: 'Что лучше оставить в нижней части фона, где будет бегать герой?',
    options: [
      {
        id: 'calm',
        label: 'Спокойный снег без мелких деталей',
        optimal: true,
        reaction: 'Отличный приём — на спокойном низе герой и падающие предметы читаются мгновенно.',
      },
      {
        id: 'busy',
        label: 'Много ёлок, гирлянд и ярких игрушек',
        optimal: false,
        reaction: 'Так бывает красиво, но в динамичной игре герой может слиться с мелочами — следи за читаемостью!',
      },
    ],
    mentorLabel: 'Композиция нижней зоны фона',
    mentorQuestion: 'Почему нижнюю часть фона обычно оставляют более спокойной?',
  },
  player: {
    id: 'des-player-contrast',
    domain: 'design',
    skill: 'Читаемость и контраст',
    stepId: 'player',
    kicker: 'Идея геймдизайнера',
    prompt: 'Как сделать, чтобы герой не потерялся на зимнем фоне?',
    options: [
      {
        id: 'contrast',
        label: 'Контрастные цвета и чёткий силуэт',
        optimal: true,
        reaction: 'Да! В играх главный герой всегда выделяется по цвету и контуру, чтобы взгляд ловил его сразу.',
      },
      {
        id: 'same',
        label: 'Покрасить его в те же оттенки, что и фон',
        optimal: false,
        reaction: 'Это создаёт эффект маскировки — в игре на реакцию игроку будет тяжелее следить за героем.',
      },
    ],
    mentorLabel: 'Контраст персонажа на фоне',
    mentorQuestion: 'Какой цвет шарфа или детали лучше выделит героя на твоём фоне?',
  },
  gift: {
    id: 'des-gift-clarity',
    domain: 'design',
    skill: 'Визуальное отличие предметов',
    stepId: 'gift',
    kicker: 'Идея геймдизайнера',
    prompt: 'Как игрок за долю секунды поймёт, что этот предмет полезный?',
    options: [
      {
        id: 'warm',
        label: 'Тёплый яркий цвет и понятная форма',
        optimal: true,
        reaction: 'Точно! Тёплые акценты и знакомый силуэт подарка срабатывают без слов и инструкций.',
      },
      {
        id: 'tiny',
        label: 'Сделать его прозрачным и бледно-синим',
        optimal: false,
        reaction: 'Бледные оттенки теряются среди снежинок и могут выглядеть как опасная льдина.',
      },
    ],
    mentorLabel: 'Считываемость награды',
    mentorQuestion: 'Чем визуально должен отличаться подарок от опасного предмета?',
  },
  hazard: {
    id: 'des-hazard-distinction',
    domain: 'design',
    skill: 'Читаемость и контраст',
    stepId: 'hazard',
    kicker: 'Идея геймдизайнера',
    prompt: 'Чем опасная льдина должна отличаться от подарка на экране?',
    options: [
      {
        id: 'shape_color',
        label: 'Другой формой (острые грани) и цветом',
        optimal: true,
        reaction: 'Супер-приём: разные форма и цвет позволяют отличать угрозу даже боковым зрением.',
      },
      {
        id: 'similar',
        label: 'Такой же коробкой, просто без бантика',
        optimal: false,
        reaction: 'Игрок будет постоянно путаться при высокой скорости падения — лучше разная форма.',
      },
    ],
    mentorLabel: 'Различимость угрозы и награды',
    mentorQuestion: 'Как игрок за полсекунды поймёт, от чего уворачиваться, а что ловить?',
  },
};

export const CODING_IMPLICIT_CHECKS: Record<string, ImplicitCheckDef> = {
  'task-1': {
    id: 'code-t1-move',
    domain: 'coding',
    skill: 'Игровой цикл и движение',
    stepId: 'task-1',
    kicker: 'Мысль разработчика',
    prompt: 'Если герой должен бежать вправо, что меняется у его координаты x?',
    options: [
      {
        id: 'plus',
        label: 'x увеличивается (+=)',
        optimal: true,
        reaction: 'Верно! В играх отсчёт x идёт слева направо, поэтому движение вправо всегда прибавляет к x.',
      },
      {
        id: 'minus',
        label: 'x уменьшается (−=)',
        optimal: false,
        reaction: 'Уменьшение x уводит героя к левому краю (к нулю). Попробуй сравнить в живой игре!',
      },
    ],
    mentorLabel: 'Направление оси X',
    mentorQuestion: 'Куда движется герой, если написать player.x -= 200 * dt?',
  },
  'task-2': {
    id: 'code-t2-random',
    domain: 'coding',
    skill: 'Переменные и очки',
    stepId: 'task-2',
    kicker: 'Мысль разработчика',
    prompt: 'Что произойдёт, если подарок всегда появляется в одном и том же x?',
    options: [
      {
        id: 'boring',
        label: 'Игрок встанет в одну точку — станет скучно',
        optimal: true,
        reaction: 'Именно поэтому в аркадах используют random.randint — каждая попытка ощущается живой.',
      },
      {
        id: 'faster',
        label: 'Игра сама ускорится в два раза',
        optimal: false,
        reaction: 'Координата x отвечает только за место появления, а не за скорость падения.',
      },
    ],
    mentorLabel: 'Случайный спавн подарков',
    mentorQuestion: 'Зачем менять координату x подарка после того, как он долетел до низа?',
  },
  'task-3': {
    id: 'code-t3-overlap',
    domain: 'coding',
    skill: 'Столкновения и жизни',
    stepId: 'task-3',
    kicker: 'Мысль разработчика',
    prompt: 'Почему после поимки подарка его сразу переносят обратно наверх?',
    options: [
      {
        id: 'once',
        label: 'Чтобы не начислелось 100 очков за одно касание',
        optimal: true,
        reaction: 'Точное наблюдение! update работает десятки раз в секунду, поэтому перенос защищает счёт.',
      },
      {
        id: 'style',
        label: 'Просто чтобы подарок выглядел меньше',
        optimal: false,
        reaction: 'Перенос не меняет размер — без него игра бы засчитывала одно касание каждый кадр.',
      },
    ],
    mentorLabel: 'Обработка столкновения с подарком',
    mentorQuestion: 'Что случится со счётом, если забыть сбросить подарок наверх при касании?',
  },
  'task-4': {
    id: 'code-t4-lives',
    domain: 'coding',
    skill: 'Столкновения и жизни',
    stepId: 'task-4',
    kicker: 'Мысль разработчика',
    prompt: 'Какое событие в финальной игре должно отнимать жизнь?',
    options: [
      {
        id: 'hazard',
        label: 'Только столкновение с опасной льдиной',
        optimal: true,
        reaction: 'Классический баланс аркады: пропуск подарка просто сбивает серию, а удар — жизнь.',
      },
      {
        id: 'catch',
        label: 'Каждая поимка подарка',
        optimal: false,
        reaction: 'Тогда игрок бы проигрывал за то, что играет хорошо! Подарок добавляет очки, а не снимает жизни.',
      },
    ],
    mentorLabel: 'Правила потери жизней',
    mentorQuestion: 'Чем отличается реакция игры на подарок от реакции на опасную льдину?',
  },
};

