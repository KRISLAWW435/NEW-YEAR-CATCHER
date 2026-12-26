import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { GameEngine, GameEngineSnapshot } from '../services/gameEngine';
import { soundEffects } from '../services/soundEffects';

interface GameCanvasProps {
  engine: GameEngine;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  snapshot: GameEngineSnapshot | null;
  onRestart: () => void;
  showControlsHint?: boolean;
  missionOverlay?: React.ReactNode;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  engine,
  canvasRef,
  snapshot,
  onRestart,
  showControlsHint = true,
  missionOverlay,
}) => {
  const [soundOn, setSoundOn] = useState<boolean>(() => soundEffects.isEnabled());

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.closest('.cm-editor'));
      if (inEditable) return;

      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) {
        e.preventDefault();
      }
      engine.setKeyDown(e.key, true);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engine.setKeyDown(e.key, false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [engine]);

  const togglePause = () => {
    if (!snapshot) return;
    engine.setPaused(!snapshot.paused);
  };

  const toggleSound = () => {
    const next = soundEffects.toggle();
    setSoundOn(next);
    engine.setSoundEnabled(next);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="relative w-full aspect-[700/520] rounded-2xl overflow-hidden border border-[#D5E0E8] bg-[#E5EDF2] shadow-[0_6px_18px_rgba(38,49,59,0.06)]">
        <canvas
          ref={canvasRef}
          className="w-full h-full block"
          aria-label="Игровое поле NEW YEAR CATCHER"
        />
        {missionOverlay}
      </div>

      {/* Controls bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRestart}
            className="h-10 px-3.5 rounded-xl bg-[#E5EDF2] hover:bg-[#D7E3EB] text-[#26313B] font-semibold text-[13.5px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw size={15} />
            <span>Заново</span>
          </button>
          <button
            type="button"
            onClick={togglePause}
            disabled={!snapshot || snapshot.ended}
            className="h-10 px-3.5 rounded-xl bg-white border border-[#D5E0E8] hover:bg-[#F4F8FB] disabled:opacity-50 text-[#26313B] font-semibold text-[13.5px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {snapshot?.paused ? <Play size={15} /> : <Pause size={15} />}
            <span>{snapshot?.paused ? 'Продолжить' : 'Пауза'}</span>
          </button>
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundOn ? 'Выключить звук' : 'Включить звук'}
            title={soundOn ? 'Выключить звук' : 'Включить звук'}
            className="h-10 w-10 rounded-xl bg-white border border-[#D5E0E8] hover:bg-[#F4F8FB] text-[#26313B] flex items-center justify-center cursor-pointer"
          >
            {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} className="text-[#6B7E8C]" />}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Двигать влево"
            data-no-click-sound="true"
            onPointerDown={() => engine.setVirtualKey('LEFT', true)}
            onPointerUp={() => engine.setVirtualKey('LEFT', false)}
            onPointerLeave={() => engine.setVirtualKey('LEFT', false)}
            onPointerCancel={() => engine.setVirtualKey('LEFT', false)}
            className="h-10 w-11 rounded-xl bg-white border border-[#D5E0E8] hover:bg-[#E0F5F6] active:bg-[#06B8BE] active:text-white text-[#26313B] flex items-center justify-center cursor-pointer select-none touch-none"
          >
            <ArrowLeft size={18} />
          </button>
          <button
            type="button"
            aria-label="Двигать вправо"
            data-no-click-sound="true"
            onPointerDown={() => engine.setVirtualKey('RIGHT', true)}
            onPointerUp={() => engine.setVirtualKey('RIGHT', false)}
            onPointerLeave={() => engine.setVirtualKey('RIGHT', false)}
            onPointerCancel={() => engine.setVirtualKey('RIGHT', false)}
            className="h-10 w-11 rounded-xl bg-white border border-[#D5E0E8] hover:bg-[#E0F5F6] active:bg-[#06B8BE] active:text-white text-[#26313B] flex items-center justify-center cursor-pointer select-none touch-none"
          >
            <ArrowRight size={18} />
          </button>
        </div>
      </div>

      {showControlsHint && (
        <div className="text-[13px] text-[#566875] flex flex-wrap items-center justify-between gap-2">
          <span>Управление: ← → или A / D (вне редактора)</span>
          {snapshot && (
            <span className="tabular-nums font-medium">
              Спрайтов: {snapshot.sprites.length}
              {snapshot.combo >= 2 ? ` · Комбо ×${snapshot.combo}` : ''}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
