import React from 'react';
import { ArrowRight, Check, Code2, Palette } from 'lucide-react';
import { Profile, TrackChoice } from '../types';

interface RoleChoiceScreenProps {
  profile: Profile;
  onChooseRole: (track: TrackChoice) => void;
  onBackDiagnostic: () => void;
}

export const RoleChoiceScreen: React.FC<RoleChoiceScreenProps> = ({
  profile,
  onChooseRole,
  onBackDiagnostic,
}) => {
  const firstName = profile.nickname.split(' ')[0] || profile.nickname;

  return (
    <div className="relative z-10 max-w-[1060px] mx-auto px-6 py-8 md:py-12 animate-card-enter">
      <div className="text-center max-w-2xl mx-auto mb-8">
        <div className="text-[14.5px] font-semibold text-[#027377] mb-2">
          Отлично, {firstName}! Разминка позади
        </div>
        <h1 className="text-[32px] md:text-[42px] font-bold text-[#1D2A35] leading-tight mb-3 text-balance">
          Выбери, чем хочешь заняться дальше
        </h1>
        <p className="text-[17px] leading-relaxed text-[#455A69]">
          У каждой роли своя пошаговая программа и свой редактор. Если захочешь, позже сможешь легко переключиться и во второй.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        {/* Developer Track Card */}
        <div className="bg-white/95 backdrop-blur-xl rounded-[26px] border border-white p-7 md:p-8 shadow-[0_16px_44px_rgba(32,62,84,0.10)] flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-[#E1F3F4] text-[#026468] flex items-center justify-center shrink-0">
                <Code2 size={25} />
              </div>
              <div>
                <div className="text-[13.5px] font-semibold text-[#027377]">
                  Редактор программиста · ~25 мин
                </div>
                <h2 className="text-[24px] font-bold text-[#1D2A35] leading-tight">
                  Разработчик игры
                </h2>
              </div>
            </div>

            {/* Visual preview of the Python code workspace */}
            <div className="mb-5 p-4 rounded-2xl bg-[#1F2E3A] text-[#ECF6F8] font-mono text-[13.5px] leading-relaxed space-y-1">
              <div className="text-[#8FA8B8] font-sans text-[12px] mb-1">
                Что тебя ждёт в редакторе кода:
              </div>
              <div>
                <span className="text-[#5EEAD4]">if</span> game.overlaps(player, gift):
              </div>
              <div className="pl-5">score += 1</div>
              <div className="pl-5 text-[#9BB0C0] italic">
                # При паузе 10 сек появится мягкая подсказка прямо в строке
              </div>
            </div>

            <ul className="space-y-2.5 text-[15.5px] text-[#2A3C49] mb-7">
              <li className="flex items-start gap-2.5">
                <Check size={18} className="text-[#04898E] shrink-0 mt-0.5" />
                <span>4 понятных шага ядра игры (движение, падение, столкновения, финал) + 5 PRO</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check size={18} className="text-[#04898E] shrink-0 mt-0.5" />
                <span>Пошаговое объяснение «Давай напишем код» и разбор каждой команды</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check size={18} className="text-[#04898E] shrink-0 mt-0.5" />
                <span>Призрачный текст-подсказка, если задумался на 10 секунд</span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={() => onChooseRole('coding')}
            className="frost-btn frost-btn-accent w-full h-13 px-6 rounded-2xl text-white font-semibold text-[16.5px] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="relative z-10 inline-flex items-center gap-2">
              <span>Выбрать код (Разработчик)</span>
              <ArrowRight size={18} />
            </span>
          </button>
        </div>

        {/* Designer Track Card */}
        <div className="bg-white/95 backdrop-blur-xl rounded-[26px] border border-white p-7 md:p-8 shadow-[0_16px_44px_rgba(32,62,84,0.10)] flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-[#E1F3F4] text-[#026468] flex items-center justify-center shrink-0">
                <Palette size={25} />
              </div>
              <div>
                <div className="text-[13.5px] font-semibold text-[#027377]">
                  Студия графики · ~15 мин
                </div>
                <h2 className="text-[24px] font-bold text-[#1D2A35] leading-tight">
                  Дизайнер игры
                </h2>
              </div>
            </div>

            {/* Visual preview of the 4 sized artboards for game & Figma */}
            <div className="mb-5 p-4 rounded-2xl bg-[#F4F8FB] border border-[#DCE6EE]">
              <div className="text-[#566875] text-[12px] font-medium mb-2.5">
                Подготовишь 4 элемента с автоподгонкой размеров:
              </div>
              <div className="grid grid-cols-4 gap-2 text-center font-mono text-[12px]">
                <div className="p-2 rounded-xl bg-white border border-[#DCE6EE]">
                  <div className="font-bold text-[#026468]">256×256</div>
                  <div className="font-sans text-[#455A69] mt-0.5 truncate">Герой</div>
                </div>
                <div className="p-2 rounded-xl bg-white border border-[#DCE6EE]">
                  <div className="font-bold text-[#026468]">192×192</div>
                  <div className="font-sans text-[#455A69] mt-0.5 truncate">Подарок</div>
                </div>
                <div className="p-2 rounded-xl bg-white border border-[#DCE6EE]">
                  <div className="font-bold text-[#026468]">160×160</div>
                  <div className="font-sans text-[#455A69] mt-0.5 truncate">Льдина</div>
                </div>
                <div className="p-2 rounded-xl bg-white border border-[#DCE6EE]">
                  <div className="font-bold text-[#026468]">1400×1040</div>
                  <div className="font-sans text-[#455A69] mt-0.5 truncate">Фон</div>
                </div>
              </div>
            </div>

            <ul className="space-y-2.5 text-[15.5px] text-[#2A3C49] mb-7">
              <li className="flex items-start gap-2.5">
                <Check size={18} className="text-[#04898E] shrink-0 mt-0.5" />
                <span>Пошаговое обучение: как рисовать, какие формы, контраст и размеры выбрать</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check size={18} className="text-[#04898E] shrink-0 mt-0.5" />
                <span>Автоматическая подгонка твоих картинок под нужные размеры + живой тест в игре</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check size={18} className="text-[#04898E] shrink-0 mt-0.5" />
                <span>Скачивание каждого PNG-файла по одному — удобно загружать в Figma</span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={() => onChooseRole('design')}
            className="frost-btn frost-btn-accent w-full h-13 px-6 rounded-2xl text-white font-semibold text-[16.5px] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="relative z-10 inline-flex items-center gap-2">
              <span>Выбрать дизайн (Графика)</span>
              <ArrowRight size={18} />
            </span>
          </button>
        </div>
      </div>

      <div className="text-center mt-6">
        <button
          type="button"
          onClick={onBackDiagnostic}
          className="text-[14.5px] font-medium text-[#566875] hover:text-[#1D2A35] cursor-pointer"
        >
          ← Вернуться к шпаргалке разминки
        </button>
      </div>
    </div>
  );
};
