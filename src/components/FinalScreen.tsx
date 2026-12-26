import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Code2,
  Download,
  FileArchive,
  Play,
  Share2,
  Snowflake,
} from 'lucide-react';
import {
  AssetRecord,
  AttemptRecord,
  LearningEvent,
  MentorNote,
  Profile,
  ProgressRecord,
  ProjectRecord,
  SessionRecord,
} from '../types';
import { ASSET_TEMPLATES } from '../data/curriculum';
import { GameEngine, GameEngineSnapshot } from '../services/gameEngine';
import { sharedPythonRuntime } from '../services/pythonRuntime';
import {
  exportParticipantZip,
  exportProjectZip,
  exportSingleAssetPng,
  exportStandaloneHtml,
} from '../services/exportService';
import { GameCanvas } from './GameCanvas';

interface FinalScreenProps {
  profile: Profile;
  session: SessionRecord;
  progress: ProgressRecord;
  project: ProjectRecord;
  assets: AssetRecord[];
  attempts: AttemptRecord[];
  events: LearningEvent[];
  mentorNotes: MentorNote[];
  onExported: (kind: string) => void;
  onBackMap: () => void;
  onOpenMentor: () => void;
}

export const FinalScreen: React.FC<FinalScreenProps> = ({
  profile,
  session,
  progress,
  project,
  assets,
  attempts,
  events,
  mentorNotes,
  onExported,
  onBackMap,
  onOpenMentor,
}) => {
  const engine = useMemo(() => new GameEngine(assets), []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [snapshot, setSnapshot] = useState<GameEngineSnapshot | null>(null);
  const [exportStatus, setExportStatus] = useState<string>('');
  const [busy, setBusy] = useState<string | null>(null);

  const playGame = async () => {
    engine.syncAssets(assets);
    await sharedPythonRuntime.runGameCode(project.mainCode, engine);
  };

  useEffect(() => {
    engine.syncAssets(assets);
    engine.onStateChange(setSnapshot);
    engine.attachCanvas(canvasRef.current);
    playGame();
    return () => {
      engine.stopLoop();
      engine.attachCanvas(null);
    };
  }, [engine]);

  useEffect(() => {
    engine.syncAssets(assets);
    engine.render();
  }, [assets, engine]);

  const handleExportHtml = async () => {
    setBusy('html');
    try {
      await exportStandaloneHtml(profile, project, assets);
      onExported('html');
      setExportStatus('HTML-версия игры скачана! Открой файл в браузере, чтобы поиграть.');
    } finally {
      setBusy(null);
    }
  };

  const handleExportProjectZip = async () => {
    setBusy('project');
    try {
      await exportProjectZip(profile, project, assets);
      onExported('project_zip');
      setExportStatus('Архив new-year-catcher-project.zip готов! Внутри code/main.py, assets/ и game/index.html.');
    } finally {
      setBusy(null);
    }
  };

  const handleExportParticipantZip = async () => {
    setBusy('mentor');
    try {
      await exportParticipantZip({
        profile,
        session,
        progress,
        project,
        attempts,
        events,
        assets,
        mentorNotes,
      });
      onExported('participant_zip');
      setExportStatus('Архив данных участника скачан! Передай его наставнику для импорта в MENTOR DESK.');
    } finally {
      setBusy(null);
    }
  };

  const achievements = [
    {
      label: 'Разогрев Python',
      earned: progress.diagnosticCompleted,
    },
    {
      label: 'Своя игровая механика',
      earned: progress.completedTasks.length >= 4,
    },
    {
      label: 'Художник аркады',
      earned: assets.some((a) => a.isCustom),
    },
    {
      label: 'Аркада завершена',
      earned: progress.projectCompleted || progress.completedTasks.length >= 6,
    },
  ];

  return (
    <div className="relative z-10 max-w-[1200px] mx-auto px-6 py-8 md:py-10 animate-card-enter">
      {/* Celebration header */}
      <div className="bg-white rounded-[24px] border border-[#D5E0E8] p-8 md:p-10 mb-8 text-center shadow-[0_10px_30px_rgba(38,49,59,0.05)]">
        <div className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#1E8261] mb-3">
          <Snowflake size={18} className="text-[#04898E]" />
          <span>Создатель: {profile.nickname}</span>
          <span aria-hidden="true">·</span>
          <span>{progress.snowflakes} снежинок</span>
        </div>

        <h1 className="text-[34px] md:text-[44px] font-extrabold text-[#26313B] tracking-[-0.02em] mb-3">
          ТВОЯ ИГРА ГОТОВА!
        </h1>
        <p className="text-[19px] text-[#566875] max-w-2xl mx-auto">
          Ты создал собственную зимнюю аркаду «{project.settings.gameTitle || project.title}» на Python.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-[14.5px]">
          {achievements.map((ach) => (
            <div
              key={ach.label}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl font-semibold ${
                ach.earned
                  ? 'bg-[#FEF6D4] text-[#5C4800]'
                  : 'bg-[#F4F8FB] text-[#7D909D]'
              }`}
            >
              <Award size={17} />
              <span>{ach.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
        {/* Live Game Preview */}
        <div className="lg:col-span-7 bg-white rounded-[22px] border border-[#D5E0E8] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[20px] font-bold text-[#26313B]">Твоя аркада в действии</h2>
            <button
              onClick={playGame}
              className="h-10 px-4 rounded-xl bg-[#04898E] hover:bg-[#03767A] text-white font-semibold text-[14px] inline-flex items-center gap-2 cursor-pointer"
            >
              <Play size={15} />
              <span>Играть ещё раз</span>
            </button>
          </div>
          <GameCanvas
            engine={engine}
            canvasRef={canvasRef}
            snapshot={snapshot}
            onRestart={playGame}
          />
        </div>

        {/* Export actions */}
        <div className="lg:col-span-5 bg-white rounded-[22px] border border-[#D5E0E8] p-6 flex flex-col justify-between gap-6">
          <div>
            <h2 className="text-[22px] font-bold text-[#26313B] mb-2">Скачай свой результат</h2>
            <p className="text-[15.5px] text-[#566875] mb-6">
              Сохрани игру на компьютер, чтобы делиться ей с друзьями, или выгрузи архив для кабинета наставника.
            </p>

            <div className="space-y-3">
              <button
                onClick={handleExportProjectZip}
                disabled={busy !== null}
                className="frost-btn frost-btn-accent w-full h-14 px-5 rounded-2xl disabled:opacity-60 text-white font-semibold text-[16px] inline-flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <FileArchive size={20} className="relative z-10" />
                <span className="relative z-10">{busy === 'project' ? 'Собираем ZIP…' : 'Скачать проект (ZIP)'}</span>
              </button>

              <button
                onClick={handleExportHtml}
                disabled={busy !== null}
                className="w-full h-13 px-5 rounded-2xl bg-[#E0F5F6] hover:bg-[#CDEEEF] disabled:opacity-60 text-[#036468] font-semibold text-[15.5px] inline-flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <Download size={19} />
                <span>{busy === 'html' ? 'Создаём HTML…' : 'Скачать игру (HTML)'}</span>
              </button>

              <button
                onClick={handleExportParticipantZip}
                disabled={busy !== null}
                className="w-full h-13 px-5 rounded-2xl bg-[#FEF6D4] hover:bg-[#F7E89E] disabled:opacity-60 text-[#5C4800] font-semibold text-[15.5px] inline-flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <Share2 size={19} />
                <span>{busy === 'mentor' ? 'Упаковываем…' : 'Скачать данные моего занятия'}</span>
              </button>
            </div>

            {exportStatus && (
              <div className="mt-4 p-3.5 rounded-xl bg-[#DDF4ED]/70 border border-[#2DAD83]/40 text-[14px] text-[#144735] font-medium">
                {exportStatus}
              </div>
            )}
          </div>

          <div className="pt-5 border-t border-[#E5EDF2] space-y-2.5">
            <div className="text-[13.5px] text-[#566875] flex items-center justify-between">
              <span>Выполнено заданий</span>
              <span className="font-bold text-[#26313B] tabular-nums">{progress.completedTasks.length}</span>
            </div>
            <div className="text-[13.5px] text-[#566875] flex items-center justify-between">
              <span>Своих изображений</span>
              <span className="font-bold text-[#26313B] tabular-nums">
                {assets.filter((a) => a.isCustom).length}
              </span>
            </div>
            <div className="text-[13.5px] text-[#566875] flex items-center justify-between">
              <span>Запусков кода</span>
              <span className="font-bold text-[#26313B] tabular-nums">{attempts.length}</span>
            </div>

            <div className="flex gap-2.5 pt-3">
              <button
                onClick={onBackMap}
                className="flex-1 h-11 rounded-xl bg-[#F4F8FB] hover:bg-[#E5EDF2] text-[#26313B] font-semibold text-[14px] cursor-pointer"
              >
                На карту этапов
              </button>
              <button
                onClick={onOpenMentor}
                className="flex-1 h-11 rounded-xl bg-white border border-[#D5E0E8] hover:bg-[#F4F8FB] text-[#26313B] font-semibold text-[14px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Code2 size={15} />
                <span>Mentor Desk</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Individual PNG files ready to drag into Figma */}
      <div className="mt-7 bg-white rounded-[22px] border border-[#D5E0E8] p-6">
        <div className="mb-4">
          <h2 className="text-[19px] font-bold text-[#26313B]">
            Скачать графику по одному файлу (для Figma)
          </h2>
          <p className="text-[14px] text-[#566875]">
            Каждый файл выгружается в PNG уже с нужным размером игры.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {ASSET_TEMPLATES.map((tpl) => {
            const a = assets.find((item) => item.slotId === tpl.slotId);
            return (
              <button
                key={tpl.slotId}
                type="button"
                onClick={() => {
                  exportSingleAssetPng(a, tpl);
                  onExported(`png_${tpl.slotId}`);
                }}
                className="p-3 rounded-xl bg-[#F4F8FB] hover:bg-[#E5F6F7] border border-[#DCE6EE] hover:border-[#04898E] text-left transition-colors cursor-pointer"
              >
                <div className="text-[14px] font-bold text-[#26313B] truncate">{tpl.title}</div>
                <div className="text-[12px] font-mono text-[#566875] tabular-nums mb-2">
                  {tpl.targetWidth}×{tpl.targetHeight} px
                </div>
                <div className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#026468]">
                  <Download size={13} />
                  <span>Скачать PNG</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
