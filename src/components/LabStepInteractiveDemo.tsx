import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Gift, Heart, RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import { DEFAULT_IMAGES } from '../types';

interface LabStepInteractiveDemoProps {
  taskId: string;
}

export const LabStepInteractiveDemo: React.FC<LabStepInteractiveDemoProps> = ({ taskId }) => {
  const [heroX, setHeroX] = useState(310);
  const [moveDir, setMoveDir] = useState<'LEFT' | 'RIGHT' | null>(null);

  const [giftY, setGiftY] = useState(40);
  const [giftX, setGiftX] = useState(300);

  const [catchX, setCatchX] = useState(140);
  const [catchScore, setCatchScore] = useState(0);

  const [livesCount, setLivesCount] = useState(3);
  const [hazardNote, setHazardNote] = useState('Попробуй оба варианта:');
  const [shaking, setShaking] = useState(false);

  const [hudLives, setHudLives] = useState(3);
  const [bonusScore, setBonusScore] = useState(4);
  const [comboScore, setComboScore] = useState(5);
  const [giftsCount, setGiftsCount] = useState(2);

  if (taskId === 'task-1') {
    return (
      <div className="space-y-3.5">
        <div className="relative h-24 rounded-2xl bg-gradient-to-b from-[#E5F4FA] to-[#F7FBFE] border border-[#CFE0E8] overflow-hidden px-4 flex items-center">
          <div className="absolute inset-x-4 bottom-2.5 flex justify-between text-[12px] font-mono text-[#687C8A]">
            <span>x = 0 (лево)</span>
            <span>x = {heroX}</span>
            <span>x = 620 (право)</span>
          </div>
          <img
            src={DEFAULT_IMAGES.player}
            alt="Герой"
            style={{ left: `${Math.round((heroX / 620) * 82 + 4)}%` }}
            className="absolute top-2.5 w-14 h-14 object-contain transition-all duration-150"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setHeroX((x) => Math.max(0, x - 60));
                setMoveDir('LEFT');
              }}
              className="h-11 px-4 rounded-xl bg-white border border-[#C6D5E0] hover:border-[#04898E] text-[#1D2A35] font-semibold text-[15px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft size={16} />
              <span>Влево (-= 60)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setHeroX((x) => Math.min(620, x + 60));
                setMoveDir('RIGHT');
              }}
              className="h-11 px-4 rounded-xl bg-[#04898E] hover:bg-[#03767A] text-white font-semibold text-[15px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Вправо (+= 60)</span>
              <ArrowRight size={16} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setHeroX(310);
              setMoveDir(null);
            }}
            aria-label="Сбросить пример"
            className="h-11 w-11 rounded-xl bg-white border border-[#C6D5E0] hover:bg-[#EEF4F8] text-[#3F5361] flex items-center justify-center cursor-pointer"
          >
            <RotateCcw size={16} />
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-white border border-[#CFE0E8] text-[14.5px] text-[#1D2A35] space-y-1">
          {moveDir === 'RIGHT' ? (
            <>
              <div className="font-mono font-bold text-[#167353]">
                player.x += speed * dt → стало {heroX}
              </div>
              <div className="text-[#4C5F6E]">
                За 1 кадр компьютер умножает <strong>300 × 0.016 ≈ +5 шажков</strong>, поэтому герой едет вправо плавно!
              </div>
            </>
          ) : moveDir === 'LEFT' ? (
            <>
              <div className="font-mono font-bold text-[#026468]">
                player.x -= speed * dt → стало {heroX}
              </div>
              <div className="text-[#4C5F6E]">
                Минус <strong>−=</strong> уменьшает число <strong>x</strong>, и герой едет влево.
              </div>
            </>
          ) : (
            <span className="text-[#4C5F6E]">
              Нажимай кнопки выше и смотри, как меняется <strong className="font-mono text-[#1D2A35]">player.x</strong>.
            </span>
          )}
        </div>
      </div>
    );
  }

  if (taskId === 'task-2') {
    const fellOut = giftY > 140;
    return (
      <div className="space-y-3.5">
        <div className="relative h-40 rounded-2xl bg-gradient-to-b from-[#E5F4FA] to-[#F7FBFE] border border-[#CFE0E8] overflow-hidden p-3">
          <div className="text-[12.5px] font-mono text-[#566875]">
            gift.x = {giftX} · gift.y = {giftY} {fellOut ? '(вышел за низ!)' : ''}
          </div>
          <img
            src={DEFAULT_IMAGES.gift}
            alt="Подарок"
            style={{
              left: `${Math.round(((giftX - 20) / 560) * 78 + 8)}%`,
              top: `${Math.min(115, Math.max(18, giftY))}px`,
            }}
            className="absolute w-11 h-11 object-contain transition-all duration-200"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              if (giftY + 45 > 155) {
                setGiftY(-10);
              } else {
                setGiftY((y) => y + 45);
              }
            }}
            className="h-11 px-4 rounded-xl bg-[#04898E] hover:bg-[#03767A] text-white font-semibold text-[15px] cursor-pointer"
          >
            {giftY + 45 > 155 ? 'Вернуть наверх (gift.y = -40)' : 'Лететь вниз (gift.y += 45)'}
          </button>
        </div>
      </div>
    );
  }

  if (taskId === 'task-3') {
    const overlapsGift = Math.abs(catchX - 220) <= 55;
    const overlapsHazard = Math.abs(catchX - 440) <= 55;
    return (
      <div className="space-y-3.5">
        <div className="relative h-24 rounded-2xl bg-gradient-to-b from-[#E5F4FA] to-[#F7FBFE] border border-[#CFE0E8] overflow-hidden px-4">
          <div className="pt-2 flex items-center justify-between text-[13.5px] font-bold">
            <span className="text-[#026468]">Очки: {catchScore} · Жизни: {livesCount}</span>
            <span className={overlapsGift ? 'text-[#167353]' : overlapsHazard ? 'text-[#B83A3A]' : 'text-[#566875]'}>
              {overlapsGift ? 'if подарок → +1' : overlapsHazard ? 'elif льдина → −1' : 'Подведи к подарку или льдине'}
            </span>
          </div>
          <img
            src={DEFAULT_IMAGES.gift}
            alt="Подарок"
            style={{ left: '34%' }}
            className="absolute bottom-4 w-10 h-10 object-contain"
          />
          <img
            src={DEFAULT_IMAGES.hazard}
            alt="Льдина"
            style={{ left: '68%' }}
            className="absolute bottom-4 w-10 h-10 object-contain"
          />
          <img
            src={DEFAULT_IMAGES.player}
            alt="Герой"
            style={{ left: `${Math.round((catchX / 620) * 82 + 4)}%` }}
            className="absolute bottom-2 w-12 h-12 object-contain transition-all duration-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="range"
            min={40}
            max={560}
            value={catchX}
            onChange={(e) => {
              const next = Number(e.target.value);
              const wasGift = Math.abs(catchX - 220) <= 55;
              const nowGift = Math.abs(next - 220) <= 55;
              const wasHaz = Math.abs(catchX - 440) <= 55;
              const nowHaz = Math.abs(next - 440) <= 55;
              setCatchX(next);
              if (!wasGift && nowGift) setCatchScore((s) => s + 1);
              if (!wasHaz && nowHaz) setLivesCount((l) => Math.max(0, l - 1));
            }}
            className="flex-1 min-w-[180px] accent-[#04898E] cursor-pointer"
          />
          <span className="inline-flex items-center gap-1.5 text-[13.5px] font-mono font-bold text-[#026468]">
            {overlapsGift ? 'score += 1' : overlapsHazard ? 'lives -= 1' : 'двигай героя'}
          </span>
        </div>
      </div>
    );
  }

  if (taskId === 'task-4') {
    const won = catchScore >= 5;
    const lost = hudLives <= 0;
    return (
      <div className="space-y-3.5">
        <div className="p-4 rounded-2xl bg-[#1F2E3A] text-white flex flex-wrap items-center justify-between gap-4">
          <span className="font-bold text-[15.5px]">Очки: {catchScore} / 5</span>
          {won ? (
            <span className="px-3 py-1 rounded-lg bg-[#06B8BE] text-white font-bold text-[14px]">
              Победа! Молодец!
            </span>
          ) : lost ? (
            <span className="px-3 py-1 rounded-lg bg-[#E05C5C] text-white font-bold text-[14px]">
              Игра окончена!
            </span>
          ) : (
            <div className="flex items-center gap-1">
              {[0, 1, 2].map((i) => (
                <Heart
                  key={i}
                  size={22}
                  className={i < hudLives ? 'fill-[#E05C5C] text-[#E05C5C]' : 'text-white/25'}
                />
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCatchScore(5)}
            className="h-10 px-4 rounded-xl bg-[#04898E] hover:bg-[#03767A] text-white font-semibold text-[14px] cursor-pointer"
          >
            Набрать цель (score &gt;= target)
          </button>
          <button
            type="button"
            onClick={() => {
              setCatchScore(2);
              setHudLives((l) => Math.max(0, l - 1));
            }}
            className="h-10 px-4 rounded-xl bg-[#FCEAEA] border border-[#E66C6C]/60 text-[#8A2626] font-semibold text-[14px] cursor-pointer"
          >
            −1 жизнь (сейчас: {hudLives})
          </button>
          <button
            type="button"
            onClick={() => {
              setCatchScore(0);
              setHudLives(3);
            }}
            className="h-10 px-4 rounded-xl bg-white border border-[#C6D5E0] text-[#1D2A35] font-semibold text-[14px] cursor-pointer"
          >
            Сброс
          </button>
        </div>
      </div>
    );
  }

  if (taskId === 'task-pro-effects') {
    return (
      <div className="space-y-3.5">
        <div
          className={`p-4 rounded-2xl bg-white border border-[#CFE0E8] flex flex-wrap items-center justify-between gap-3 transition-transform ${
            shaking ? 'translate-x-1' : ''
          }`}
        >
          <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#1D2A35]">
            <Volume2 size={18} className="text-[#04898E]" />
            <span>{hazardNote}</span>
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setHazardNote('Подарок: звон "catch" + всплывающий "+1"')}
            className="h-10 px-4 rounded-xl bg-[#E9F6F7] border border-[#04898E]/40 text-[#026468] font-semibold text-[14px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Gift size={16} />
            <span>Поймать подарок</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setHazardNote('Льдина: удар "hit" + "-1 жизнь"');
              setShaking(true);
              window.setTimeout(() => setShaking(false), 180);
            }}
            className="h-10 px-4 rounded-xl bg-[#FCEAEA] border border-[#E66C6C]/60 text-[#8A2626] font-semibold text-[14px] cursor-pointer"
          >
            Задеть льдину
          </button>
        </div>
      </div>
    );
  }

  if (taskId === 'task-pro-bonus') {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-[#CFE0E8]">
          <div className="text-[24px] font-extrabold font-mono text-[#027377]">
            score = {bonusScore}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setBonusScore((s) => s + 1)}
              className="h-10 px-3.5 rounded-xl bg-[#E9F6F7] text-[#026468] font-semibold text-[14px] cursor-pointer"
            >
              Подарок (+1)
            </button>
            <button
              type="button"
              onClick={() => setBonusScore((s) => s + 3)}
              className="h-10 px-3.5 rounded-xl bg-[#FEF6D4] border border-[#E8C55A] text-[#5C4400] font-semibold text-[14px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles size={15} />
              <span>Звезда (+3)</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (taskId === 'task-pro-combo') {
    const speedVal = Math.min(340, 195 + comboScore * 12);
    return (
      <div className="space-y-3">
        <div className="p-4 rounded-2xl bg-white border border-[#CFE0E8] flex flex-wrap items-center justify-between gap-3">
          <div className="font-mono text-[15px] text-[#1D2A35]">
            score = <strong>{comboScore}</strong> → скорость{' '}
            <strong className="text-[#026468]">{speedVal}</strong> (потолок 340)
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setComboScore((s) => s + 3)}
              className="h-10 px-3.5 rounded-xl bg-[#04898E] text-white font-semibold text-[14px] cursor-pointer"
            >
              +3 очка
            </button>
            <button
              type="button"
              onClick={() => setComboScore(0)}
              className="h-10 px-3.5 rounded-xl bg-[#F4F8FB] border border-[#C6D5E0] text-[#3F5361] font-semibold text-[14px] cursor-pointer"
            >
              Сброс
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="p-4 rounded-2xl bg-white border border-[#CFE0E8] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {Array.from({ length: giftsCount }).map((_, idx) => (
            <img key={idx} src={DEFAULT_IMAGES.gift} alt="Подарок" className="w-10 h-10 object-contain" />
          ))}
        </div>
        <button
          type="button"
          onClick={() => setGiftsCount((c) => (c >= 4 ? 1 : c + 1))}
          className="h-10 px-4 rounded-xl bg-[#04898E] text-white font-semibold text-[14px] cursor-pointer"
        >
          Подарков в списке: {giftsCount} (нажми +1)
        </button>
      </div>
    </div>
  );
};
