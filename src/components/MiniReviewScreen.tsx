import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Gift, Repeat, RotateCcw } from 'lucide-react';

interface MiniReviewScreenProps {
  onComplete: () => void;
  onBack: () => void;
}

export const MiniReviewScreen: React.FC<MiniReviewScreenProps> = ({ onComplete, onBack }) => {
  const [scoreDemo, setScoreDemo] = useState(0);
  const [giftPos, setGiftPos] = useState(24);
  const [loopCount, setLoopCount] = useState(3);
  const [frameTick, setFrameTick] = useState(0);

  const overlapping = giftPos >= 60 && giftPos <= 86;

  return (
    <div className="relative z-10 max-w-[1100px] mx-auto px-6 py-8 animate-card-enter">
      <div className="flex items-center justify-between gap-4 mb-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-[15px] font-medium text-[#566875] hover:text-[#26313B] cursor-pointer"
        >
          <ArrowLeft size={18} />
          <span>На карту</span>
        </button>
        <div className="text-[14px] text-[#566875]">Этап 2 · Мини-повторение</div>
      </div>

      <div className="mb-8">
        <h1 className="text-[32px] font-bold text-[#26313B] mb-2">
          5 понятий Python, из которых строится игра
        </h1>
        <p className="text-[17px] text-[#566875]">
          Покликай примеры ниже, чтобы увидеть связь между строкой кода и действием на сцене.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {/* 1. Variable */}
        <div className="bg-white rounded-[20px] border border-[#D5E0E8] p-6">
          <div className="text-[13px] font-medium text-[#566875] mb-1">01 · Переменная</div>
          <h2 className="text-[22px] font-bold text-[#26313B] mb-2">Коробка с очками</h2>
          <p className="text-[15.5px] text-[#566875] mb-4">
            Переменная хранит число, которое меняется во время игры.
          </p>
          <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#F4F8FB] border border-[#E5EDF2] mb-4">
            <div>
              <div className="text-[13px] text-[#566875]">Сейчас в коробке score</div>
              <div className="text-[34px] font-extrabold text-[#04898E] font-mono tabular-nums">
                {scoreDemo}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setScoreDemo((s) => s + 1)}
                className="h-11 px-4 rounded-xl bg-[#04898E] hover:bg-[#03767A] text-white font-semibold text-[14.5px] inline-flex items-center gap-2 cursor-pointer"
              >
                <Gift size={16} />
                <span>Поймать подарок</span>
              </button>
              <button
                onClick={() => setScoreDemo(0)}
                className="h-11 w-11 rounded-xl bg-[#E5EDF2] hover:bg-[#D7E3EB] text-[#26313B] flex items-center justify-center cursor-pointer"
                aria-label="Сбросить счёт"
              >
                <RotateCcw size={16} />
              </button>
            </div>
          </div>
          <pre className="p-3.5 rounded-xl bg-[#F9FBFD] border border-[#E5EDF2] font-mono text-[14px] text-[#26313B]">
            <code>{`score = ${scoreDemo}\nscore += 1  # прибавили 1`}</code>
          </pre>
        </div>

        {/* 2. if overlaps */}
        <div className="bg-white rounded-[20px] border border-[#D5E0E8] p-6">
          <div className="text-[13px] font-medium text-[#566875] mb-1">02 · Условие if</div>
          <h2 className="text-[22px] font-bold text-[#26313B] mb-2">Проверка касания</h2>
          <p className="text-[15.5px] text-[#566875] mb-4">
            Движок проверяет пересечение, а твой код решает, что сделать дальше.
          </p>
          <div className="p-4 rounded-2xl bg-[#F4F8FB] border border-[#E5EDF2] mb-4">
            <div className="relative h-24 rounded-xl bg-white border border-[#DCE5EC] overflow-hidden mb-3">
              <div
                className="w-10 h-10 rounded-lg bg-[#06B8BE] text-white flex items-center justify-center font-bold text-[12px] absolute left-1/2 -translate-x-1/2 transition-all duration-150"
                style={{ top: `${giftPos}%` }}
              >
                gift
              </div>
              <div className="w-20 h-6 rounded-md bg-[#26313B] text-white text-[12px] font-semibold flex items-center justify-center absolute left-1/2 -translate-x-1/2 bottom-2">
                player
              </div>
            </div>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="gift-slider" className="text-[14px] font-medium text-[#3D4E5B] whitespace-nowrap">
                Позиция Y: {giftPos}%
              </label>
              <input
                id="gift-slider"
                type="range"
                min={8}
                max={86}
                value={giftPos}
                onChange={(e) => setGiftPos(Number(e.target.value))}
                className="flex-1 accent-[#04898E]"
              />
              <span
                className={`text-[13.5px] font-bold whitespace-nowrap ${
                  overlapping ? 'text-[#1E8261]' : 'text-[#566875]'
                }`}
              >
                {overlapping ? 'Пересеклись!' : 'Не касаются'}
              </span>
            </div>
          </div>
          <pre className="p-3.5 rounded-xl bg-[#F9FBFD] border border-[#E5EDF2] font-mono text-[14px] text-[#26313B]">
            <code>{`if game.overlaps(player, gift):\n    score += 1`}</code>
          </pre>
        </div>

        {/* 3. for loop */}
        <div className="bg-white rounded-[20px] border border-[#D5E0E8] p-6">
          <div className="text-[13px] font-medium text-[#566875] mb-1">03 · Цикл for</div>
          <h2 className="text-[22px] font-bold text-[#26313B] mb-2">Много подарков сразу</h2>
          <p className="text-[15.5px] text-[#566875] mb-4">
            Вместо копирования кода цикл проходит по каждому подарку из списка.
          </p>
          <div className="p-4 rounded-2xl bg-[#F4F8FB] border border-[#E5EDF2] mb-4">
            <div className="flex items-center gap-3 mb-3 flex-wrap min-h-[40px]">
              {Array.from({ length: loopCount }, (_, i) => (
                <div
                  key={i}
                  className="w-10 h-10 rounded-xl bg-[#FEF6D4] border border-[#F4C914] text-[#9E7B00] flex items-center justify-center font-bold text-[14px] tabular-nums"
                >
                  {i + 1}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[14px] font-medium text-[#3D4E5B]">Подарков: {loopCount}</span>
              <input
                type="range"
                min={1}
                max={6}
                value={loopCount}
                onChange={(e) => setLoopCount(Number(e.target.value))}
                className="flex-1 accent-[#04898E]"
              />
            </div>
          </div>
          <pre className="p-3.5 rounded-xl bg-[#F9FBFD] border border-[#E5EDF2] font-mono text-[14px] text-[#26313B]">
            <code>{`for gift in gifts:\n    gift.y += 190 * dt`}</code>
          </pre>
        </div>

        {/* 4. update(dt) */}
        <div className="bg-white rounded-[20px] border border-[#D5E0E8] p-6">
          <div className="text-[13px] font-medium text-[#566875] mb-1">04 · Функция update(dt)</div>
          <h2 className="text-[22px] font-bold text-[#26313B] mb-2">Сердце игрового цикла</h2>
          <p className="text-[15.5px] text-[#566875] mb-4">
            Платформа вызывает update(dt) ~60 раз в секунду. dt — время одного кадра в секундах (≈0.016 с).
          </p>
          <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#F4F8FB] border border-[#E5EDF2] mb-4">
            <div>
              <div className="text-[13px] text-[#566875]">Сыграно кадров</div>
              <div className="text-[28px] font-extrabold text-[#26313B] font-mono tabular-nums">
                {frameTick}
              </div>
            </div>
            <button
              onClick={() => setFrameTick((f) => f + 1)}
              className="h-11 px-4 rounded-xl bg-[#E5EDF2] hover:bg-[#D7E3EB] text-[#26313B] font-semibold text-[14.5px] inline-flex items-center gap-2 cursor-pointer"
            >
              <Repeat size={16} />
              <span>Сделать 1 кадр</span>
            </button>
          </div>
          <pre className="p-3.5 rounded-xl bg-[#F9FBFD] border border-[#E5EDF2] font-mono text-[14px] text-[#26313B]">
            <code>{`def update(dt):\n    gift.y += 200 * dt`}</code>
          </pre>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          onClick={onComplete}
          className="frost-btn frost-btn-accent h-14 px-8 rounded-2xl text-white font-semibold text-[17px] inline-flex items-center gap-2.5 cursor-pointer"
        >
          <span className="relative z-10">Открыть Игровую лабораторию</span>
          <ArrowRight size={20} className="relative z-10" />
        </button>
      </div>
    </div>
  );
};
