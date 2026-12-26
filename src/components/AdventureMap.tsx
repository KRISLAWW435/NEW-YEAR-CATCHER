import React from 'react';
import { Play } from 'lucide-react';
import { Profile, ProgressRecord, ScreenId, TrackChoice } from '../types';
import { LessonPreviewCanvas } from './LessonPreviewCanvas';

interface AdventureMapProps {
  profile: Profile;
  progress: ProgressRecord;
  onSelectTrack: (track: TrackChoice) => void;
  onOpenStage: (screen: ScreenId, taskId?: string) => void;
  onContinue: () => void;
}

export const AdventureMap: React.FC<AdventureMapProps> = ({
  profile,
  progress,
  onContinue,
}) => {
  const firstName = profile.nickname.split(' ')[0] || profile.nickname;
  const started = progress.diagnosticCompleted || progress.completedTasks.length > 0;

  return (
    <div className="relative z-10 max-w-[1120px] mx-auto px-6 py-8 md:py-12 animate-card-enter">
      <div className="bg-white/88 backdrop-blur-xl rounded-[26px] border border-white/95 p-7 md:p-10 shadow-[0_14px_40px_rgba(32,62,84,0.08)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="text-[14.5px] font-medium text-[#566875] mb-2">
              Привет, {firstName}
            </div>

            <h1 className="text-[30px] md:text-[36px] font-bold leading-[1.15] text-[#26313B] mb-4 text-balance">
              Сегодня создаём твою новогоднюю игру
            </h1>

            <p className="text-[16.5px] leading-[1.65] text-[#4C5F6E] mb-8">
              Сначала коротко разберём 5 базовых понятий Python в интерактивном разогреве. Потом напишем игру по шагам: герой ловит подарки, уворачивается от опасной льдины (жизни уходят только от неё), добавим свою графику и заберём готовую игру.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={onContinue}
                className="frost-btn frost-btn-accent h-14 px-8 rounded-2xl text-white font-semibold text-[16.5px] inline-flex items-center gap-2.5 cursor-pointer whitespace-nowrap"
              >
                <Play size={18} className="relative z-10" />
                <span className="relative z-10">
                  {started ? 'Продолжить урок' : 'Начать урок'}
                </span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center">
            <LessonPreviewCanvas />
          </div>
        </div>
      </div>
    </div>
  );
};
