import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Save, Volume2, VolumeX } from 'lucide-react';
import {
  AssetRecord,
  AttemptRecord,
  AvatarId,
  DEFAULT_IMAGES,
  DiagnosticAnswer,
  GameStyleConfig,
  LearningEvent,
  MentorNote,
  Profile,
  ProgressRecord,
  ProjectRecord,
  SaveStatus,
  ScreenId,
  SessionRecord,
  TrackChoice,
} from './types';
import { DEFAULT_MAIN_CODE, LAB_TASKS } from './data/curriculum';
import { createUid, storageService } from './services/storageService';
import { exportParticipantZip, restoreParticipantFromZip } from './services/exportService';
import { soundEffects } from './services/soundEffects';
import { SnowBackground } from './components/SnowBackground';
import { LandingScreen } from './components/LandingScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { AdventureMap } from './components/AdventureMap';
import { DiagnosticScreen } from './components/DiagnosticScreen';
import { MiniReviewScreen } from './components/MiniReviewScreen';
import { RoleChoiceScreen } from './components/RoleChoiceScreen';
import { GameLab } from './components/GameLab';
import { AssetStudio } from './components/AssetStudio';
import { AssemblyScreen } from './components/AssemblyScreen';
import { FinalScreen } from './components/FinalScreen';
import { MentorDesk } from './components/MentorDesk';

export default function App() {
  const [screen, setScreen] = useState<ScreenId>('landing');
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [labTaskId, setLabTaskId] = useState<string | undefined>(undefined);
  const [reducedMotion, setReducedMotion] = useState(false);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [session, setSession] = useState<SessionRecord | null>(null);
  const [progress, setProgress] = useState<ProgressRecord | null>(null);
  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [events, setEvents] = useState<LearningEvent[]>([]);
  const [mentorNotes, setMentorNotes] = useState<MentorNote[]>([]);

  const saveTimerRef = useRef<number | null>(null);
  const pendingProjectRef = useRef<ProjectRecord | null>(null);
  const prevScreenRef = useRef<ScreenId>('landing');
  const headerLoginInputRef = useRef<HTMLInputElement | null>(null);
  const [loginToast, setLoginToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [manualSaving, setManualSaving] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => soundEffects.isEnabled());

  const handleToggleSound = () => {
    const next = soundEffects.toggle();
    setSoundEnabled(next);
  };

  // Detect system prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches || storageService.getReducedMotionPref());
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Scroll to top when moving between screens
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [screen]);

  // Play crisp click sound on enabled UI button presses
  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button, [role="button"], a[href]');
      if (!btn || btn.hasAttribute('data-no-click-sound')) return;
      if ((btn as HTMLButtonElement).disabled || btn.getAttribute('aria-disabled') === 'true') {
        return;
      }
      soundEffects.playClick();
    };
    document.addEventListener('click', handleDocumentClick);
    return () => document.removeEventListener('click', handleDocumentClick);
  }, []);

  // Load last active participant from IndexedDB on boot
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const lastId = storageService.getActiveProfileId();
        if (lastId) {
          const loaded = await storageService.loadFullParticipant(lastId);
          if (loaded && active) {
            setProfile(loaded.profile);
            setSession(loaded.session);
            setProgress(loaded.progress);
            setProject(loaded.project);
            setAssets(loaded.assets);
            setAttempts(loaded.attempts);
            setEvents(loaded.events);
            setMentorNotes(loaded.mentorNotes);
            setSaveStatus('saved');
          }
        }
      } catch {
        // Fallback gracefully if IndexedDB is blocked
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Track active session time (pauses when tab hidden)
  useEffect(() => {
    if (!session || screen === 'landing' || screen === 'profile' || screen === 'mentor') return;
    let hidden = document.hidden;
    const onVis = () => {
      hidden = document.hidden;
    };
    document.addEventListener('visibilitychange', onVis);

    const interval = window.setInterval(() => {
      if (hidden) return;
      setSession((prev) => {
        if (!prev) return prev;
        const next = { ...prev, activeSeconds: prev.activeSeconds + 15, lastActiveAt: new Date().toISOString() };
        storageService.saveSession(next).catch(() => {});
        return next;
      });
    }, 15000);

    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.clearInterval(interval);
    };
  }, [session?.id, screen]);

  const safeLogEvent = useCallback(
    async (
      type: LearningEvent['type'],
      taskId?: string,
      payload?: Record<string, string | number | boolean | null>
    ) => {
      if (!profile || !session) return;
      try {
        const evt = await storageService.logEvent(profile.id, session.id, type, taskId, payload);
        setEvents((prev) => [...prev, evt]);
      } catch {
        // ignore telemetry write error
      }
    },
    [profile, session]
  );

  // Quietly track screen visits for full-lesson timeline analytics
  useEffect(() => {
    const prev = prevScreenRef.current;
    if (prev !== screen) {
      prevScreenRef.current = screen;
      if (profile && session && screen !== 'mentor') {
        safeLogEvent('screen_visited', screen, { screen, prevScreen: prev });
      }
    }
  }, [screen, profile?.id, session?.id, safeLogEvent]);

  const handleSaveProfileNow = async () => {
    if (!profile || !session || !progress || !project || manualSaving === 'saving') return;
    setManualSaving('saving');
    setSaveStatus('saving');
    try {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const projectToSave = pendingProjectRef.current ?? project;
      pendingProjectRef.current = null;
      const now = new Date().toISOString();
      const freshSession = { ...session, lastActiveAt: now };
      const freshProgress = { ...progress, updatedAt: now };
      const freshProject = { ...projectToSave, updatedAt: now };

      await Promise.all([
        storageService.saveProfile({ ...profile, updatedAt: now }),
        storageService.saveSession(freshSession),
        storageService.saveProgress(freshProgress),
        storageService.saveProject(freshProject),
      ]);

      setSession(freshSession);
      setProgress(freshProgress);
      setProject(freshProject);

      const savedEvt = await storageService.logEvent(profile.id, session.id, 'profile_saved', screen, {
        source: 'header_button',
      });
      const nextEvents = [...events, savedEvt];
      setEvents(nextEvents);

      await exportParticipantZip({
        profile: { ...profile, updatedAt: now },
        session: freshSession,
        progress: freshProgress,
        project: freshProject,
        attempts,
        events: nextEvents,
        assets,
        mentorNotes,
      });

      setSaveStatus('saved');
      setManualSaving('saved');
      soundEffects.playFeedback('success');
      setLoginToast({
        ok: true,
        text: 'Профиль сохранён в браузере и скачан архивом (ZIP).',
      });
      window.setTimeout(() => setManualSaving('idle'), 2200);
      window.setTimeout(() => setLoginToast(null), 4000);
    } catch {
      setSaveStatus('error');
      setManualSaving('idle');
      soundEffects.playFeedback('error');
      setLoginToast({
        ok: false,
        text: 'Не удалось сохранить профиль. Попробуй ещё раз.',
      });
      window.setTimeout(() => setLoginToast(null), 4000);
    }
  };

  const handleCreateProfile = async (nickname: string, avatarId: AvatarId, participantCode?: string) => {
    setSaveStatus('saving');
    try {
      const created = await storageService.createDefaultParticipant(nickname, avatarId, participantCode);
      setProfile(created.profile);
      setSession(created.session);
      setProgress(created.progress);
      setProject(created.project);
      setAssets(created.assets);
      setAttempts([]);
      setEvents([]);
      setMentorNotes([]);
      setSaveStatus('saved');
      setScreen('map');
    } catch {
      setSaveStatus('error');
    }
  };

  const handleRestoreZip = async (file: File): Promise<{ ok: boolean; message: string }> => {
    const res = await restoreParticipantFromZip(file);
    if (!res.ok || !res.participant) {
      return { ok: false, message: res.message };
    }
    const p = res.participant;
    try {
      await storageService.restoreParticipantBundle({
        profile: p.profile,
        session: p.session,
        progress: p.progress,
        project: p.project,
        assets: p.assets,
        attempts: p.attempts,
        events: p.events,
        mentorNotes: p.mentorNotes,
      });
      setProfile(p.profile);
      setSession(p.session);
      setProgress(p.progress);
      setProject(p.project);
      setAssets(p.assets);
      setAttempts(p.attempts);
      setEvents(p.events);
      setMentorNotes(p.mentorNotes);
      setSaveStatus('saved');
      setScreen('map');
      return { ok: true, message: res.message };
    } catch {
      return { ok: false, message: 'Не удалось сохранить восстановленный профиль в браузере.' };
    }
  };

  const handleSelectTrack = async (track: TrackChoice) => {
    if (!profile) return;
    const updated = { ...profile, track, updatedAt: new Date().toISOString() };
    setProfile(updated);
    try {
      await storageService.saveProfile(updated);
      safeLogEvent('track_selected', track, { track });
    } catch {
      setSaveStatus('error');
    }
  };

  const handleChooseRole = async (track: TrackChoice) => {
    await handleSelectTrack(track);
    if (track === 'design') {
      setScreen('assets');
    } else {
      setLabTaskId(progress?.currentTaskId || LAB_TASKS[0].id);
      setScreen('lab');
    }
  };

  const handleOpenStage = (targetScreen: ScreenId, taskId?: string) => {
    if (taskId) setLabTaskId(taskId);
    setScreen(targetScreen);
    if (taskId) safeLogEvent('task_started', taskId);
  };

  const handleContinueFromMap = () => {
    if (!progress) return;
    if (!progress.diagnosticCompleted) {
      setScreen('diagnostic');
      return;
    }
    if (!profile?.track) {
      setScreen('role_choice');
      return;
    }
    if (profile.track === 'design') {
      const assetsDone = progress.completedStages.includes('stage-assets');
      if (!assetsDone && !progress.projectCompleted) {
        setScreen('assets');
        return;
      }
      if (!progress.projectCompleted) {
        setScreen('assembly');
        return;
      }
      setScreen('final');
      return;
    }
    const coreDone = LAB_TASKS.filter((t) => !t.isOptional).every((t) =>
      progress.completedTasks.includes(t.id)
    );
    if (!coreDone) {
      setLabTaskId(progress.currentTaskId || LAB_TASKS[0].id);
      setScreen('lab');
      return;
    }
    if (!progress.projectCompleted) {
      setScreen('assembly');
      return;
    }
    setScreen('final');
  };

  const handleDiagnosticAnswer = (answer: DiagnosticAnswer) => {
    if (!progress) return;
    const prev = progress.diagnosticAnswers[answer.taskId];
    const prevHistory =
      prev?.history && prev.history.length > 0
        ? prev.history
        : prev
        ? [
            {
              attempt: 1,
              correct: prev.correct,
              selectedOption: prev.selectedOption,
              codeInput: prev.codeInput,
              errorType: prev.errorType,
              errorMessage: prev.errorMessage,
              hintUsed: prev.hintUsed,
              durationSec: prev.durationSec,
              answeredAt: prev.answeredAt,
            },
          ]
        : [];

    const nextAttemptNum = prevHistory.length + 1;
    const newEntry = {
      attempt: nextAttemptNum,
      correct: answer.correct,
      selectedOption: answer.selectedOption,
      codeInput: answer.codeInput,
      errorType: answer.errorType,
      errorMessage: answer.errorMessage,
      hintUsed: answer.hintUsed,
      durationSec: answer.durationSec,
      answeredAt: answer.answeredAt,
    };
    const nextHistory = [...prevHistory, newEntry];
    const wrongAttempts = nextHistory.filter((h) => !h.correct).length;
    const totalDurationSec = nextHistory.reduce((sum, h) => sum + (h.durationSec ?? 0), 0);

    const mergedAnswer: DiagnosticAnswer = {
      ...answer,
      attempts: nextHistory.length,
      wrongAttempts,
      durationSec: totalDurationSec || answer.durationSec,
      hintUsed: Boolean(prev?.hintUsed || answer.hintUsed),
      history: nextHistory,
    };

    const nextProgress: ProgressRecord = {
      ...progress,
      diagnosticAnswers: {
        ...progress.diagnosticAnswers,
        [answer.taskId]: mergedAnswer,
      },
      snowflakes:
        answer.correct && !prev?.correct
          ? progress.snowflakes + 5
          : progress.snowflakes,
      updatedAt: new Date().toISOString(),
    };
    setProgress(nextProgress);
    storageService.saveProgress(nextProgress).catch(() => setSaveStatus('error'));
    safeLogEvent('diagnostic_answered', answer.taskId, {
      correct: answer.correct,
      topic: answer.topic,
      hintUsed: answer.hintUsed,
      attempt: nextAttemptNum,
      wrongAttempts,
      selectedOption: answer.selectedOption ?? null,
      errorType: answer.errorType ?? null,
      errorMessage: answer.errorMessage ? answer.errorMessage.slice(0, 140) : null,
      durationSec: answer.durationSec ?? null,
      isFirstTry: nextAttemptNum === 1 && answer.correct,
    });
  };

  const handleDiagnosticComplete = () => {
    if (!progress) return;
    const nextProgress: ProgressRecord = {
      ...progress,
      diagnosticCompleted: true,
      reviewCompleted: true,
      completedStages: Array.from(
        new Set([...progress.completedStages, 'stage-diagnostic', 'stage-review'])
      ),
      snowflakes: progress.diagnosticCompleted ? progress.snowflakes : progress.snowflakes + 35,
      updatedAt: new Date().toISOString(),
    };
    setProgress(nextProgress);
    storageService.saveProgress(nextProgress).catch(() => setSaveStatus('error'));
    setScreen('role_choice');
  };

  const handleReviewComplete = () => {
    if (!progress) return;
    const nextProgress: ProgressRecord = {
      ...progress,
      reviewCompleted: true,
      completedStages: Array.from(new Set([...progress.completedStages, 'stage-review'])),
      snowflakes: progress.reviewCompleted ? progress.snowflakes : progress.snowflakes + 15,
      updatedAt: new Date().toISOString(),
    };
    setProgress(nextProgress);
    storageService.saveProgress(nextProgress).catch(() => setSaveStatus('error'));
    setLabTaskId('task-1');
    setScreen('lab');
  };

  const handleCodeChange = (taskId: string, code: string) => {
    if (!project) return;
    const updated: ProjectRecord = {
      ...project,
      taskCode: {
        ...project.taskCode,
        [taskId]: code,
      },
      // Keep mainCode synced when editing main game tasks (task-2..task-11)
      mainCode:
        taskId === 'task-1' && project.mainCode.includes('overlaps')
          ? project.mainCode
          : code,
      updatedAt: new Date().toISOString(),
    };
    setProject(updated);
    pendingProjectRef.current = updated;
    setSaveStatus('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await storageService.saveProject(updated);
        pendingProjectRef.current = null;
        setSaveStatus('saved');
      } catch {
        setSaveStatus('error');
      }
    }, 600);
  };

  const handleCodeRun = (opts: {
    taskId: string;
    code: string;
    ok: boolean;
    passedTask: boolean;
    errorType?: string;
    errorMessage?: string;
    fixedAfterError: boolean;
    hintUsed: boolean;
    durationSec: number;
  }) => {
    if (!profile || !progress) return;
    const attempt: AttemptRecord = {
      id: createUid('att'),
      participantId: profile.id,
      taskId: opts.taskId,
      success: opts.ok && opts.passedTask,
      errorType: opts.errorType,
      errorMessage: opts.errorMessage,
      fixedAfterError: opts.fixedAfterError,
      hintUsed: opts.hintUsed,
      durationSec: opts.durationSec,
      createdAt: new Date().toISOString(),
    };
    setAttempts((prev) => [...prev, attempt]);
    storageService.saveAttempt(attempt).catch(() => {});

    storageService
      .saveCodeSnapshot({
        id: createUid('snap'),
        participantId: profile.id,
        taskId: opts.taskId,
        code: opts.code,
        reason: opts.passedTask ? 'complete' : 'run',
        hadError: !opts.ok,
        errorType: opts.errorType,
        createdAt: new Date().toISOString(),
      })
      .catch(() => {});

    safeLogEvent(opts.ok ? 'code_run' : 'code_error', opts.taskId, {
      errorType: opts.errorType ?? null,
      passedTask: opts.passedTask,
    });

    if (opts.passedTask) {
      const wasDone = progress.completedTasks.includes(opts.taskId);
      const nextCompleted = Array.from(new Set([...progress.completedTasks, opts.taskId]));
      const nextProgress: ProgressRecord = {
        ...progress,
        completedTasks: nextCompleted,
        currentTaskId: opts.taskId,
        snowflakes: wasDone ? progress.snowflakes : progress.snowflakes + (opts.fixedAfterError ? 18 : 12),
        updatedAt: new Date().toISOString(),
      };
      setProgress(nextProgress);
      storageService.saveProgress(nextProgress).catch(() => {});
      if (!wasDone) safeLogEvent('task_completed', opts.taskId);
    }
  };

  const handleHintOpened = (taskId: string, level: 1 | 2 | 3 = 1) => {
    safeLogEvent('hint_opened', taskId, { level });
  };

  const handleUpdateAsset = async (updated: AssetRecord) => {
    setSaveStatus('saving');
    const nextAssets = assets.some((a) => a.slotId === updated.slotId)
      ? assets.map((a) => (a.slotId === updated.slotId ? updated : a))
      : [...assets, updated];
    setAssets(nextAssets);
    try {
      await storageService.saveAsset(updated);
      setSaveStatus('saved');
      if (updated.isCustom) {
        safeLogEvent('asset_uploaded', updated.slotId, { sizeBytes: updated.sizeBytes });
      }
    } catch {
      setSaveStatus('error');
    }
  };

  const handleMarkAssetsStageDone = () => {
    if (!progress || progress.completedStages.includes('stage-assets')) return;
    const nextProgress: ProgressRecord = {
      ...progress,
      completedStages: [...progress.completedStages, 'stage-assets'],
      snowflakes: progress.snowflakes + 25,
      updatedAt: new Date().toISOString(),
    };
    setProgress(nextProgress);
    storageService.saveProgress(nextProgress).catch(() => {});
  };

  const handleRenameGame = (gameTitle: string) => {
    if (!project) return;
    const updated: ProjectRecord = {
      ...project,
      title: gameTitle,
      settings: { ...project.settings, gameTitle },
      updatedAt: new Date().toISOString(),
    };
    setProject(updated);
    storageService.saveProject(updated).catch(() => {});
  };

  const handleUpdateStyle = (gameStyle: GameStyleConfig) => {
    if (!project) return;
    const updated: ProjectRecord = {
      ...project,
      settings: { ...project.settings, gameStyle },
      updatedAt: new Date().toISOString(),
    };
    setProject(updated);
    storageService.saveProject(updated).catch(() => {});
  };

  const handleSoloContinueWithFullCode = () => {
    if (!project) return;
    const updated: ProjectRecord = {
      ...project,
      mainCode: DEFAULT_MAIN_CODE,
      updatedAt: new Date().toISOString(),
    };
    setProject(updated);
    storageService.saveProject(updated).catch(() => {});
    handleMarkAssetsStageDone();
    setScreen('assembly');
  };

  const handleUpdatePassedChecks = useCallback(
    (ids: string[]) => {
      setProgress((prev) => {
        if (!prev) return prev;
        if (prev.assemblyChecksPassed.join(',') === ids.join(',')) return prev;
        const next = { ...prev, assemblyChecksPassed: ids, updatedAt: new Date().toISOString() };
        storageService.saveProgress(next).catch(() => {});
        return next;
      });
    },
    []
  );

  const handleFinishProject = () => {
    if (!progress) return;
    const nextProgress: ProgressRecord = {
      ...progress,
      projectCompleted: true,
      completedStages: Array.from(new Set([...progress.completedStages, 'stage-assembly', 'stage-final'])),
      snowflakes: progress.projectCompleted ? progress.snowflakes : progress.snowflakes + 50,
      updatedAt: new Date().toISOString(),
    };
    setProgress(nextProgress);
    storageService.saveProgress(nextProgress).catch(() => {});
    safeLogEvent('project_tested', 'assembly', { checksPassed: nextProgress.assemblyChecksPassed.length });
    safeLogEvent('session_completed');
    setScreen('final');
  };

  const handleAddMentorNote = (note: MentorNote) => {
    setMentorNotes((prev) => [note, ...prev]);
    storageService.saveMentorNote(note).catch(() => {});
  };

  const subtleSnow = screen === 'lab' || screen === 'mentor' || screen === 'assets';
  const isHeroBackdrop = screen === 'landing' || screen === 'profile';
  const showStudentNav = Boolean(profile) && !isHeroBackdrop && screen !== 'mentor';

  const currentStudentBundle =
    profile && session && progress && project
      ? { profile, session, progress, project, attempts, events, assets, mentorNotes }
      : null;

  return (
    <div className="min-h-screen bg-[#F4F8FB] text-[#26313B] relative overflow-x-hidden">
      {/* Optical ice-lens refraction filter for frosted glass buttons */}
      <svg width="0" height="0" aria-hidden="true" className="absolute pointer-events-none">
        <defs>
          <filter id="ice-lens" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.012 0.024" numOctaves="2" seed="7" result="noise" />
            <feGaussianBlur in="noise" stdDeviation="2.2" result="softNoise" />
            <feDisplacementMap in="SourceGraphic" in2="softNoise" scale="11" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      {/* Full-bleed Winter Screensaver Background (dusk on entry/profile, airy light winter inside) */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <img
          src={isHeroBackdrop ? DEFAULT_IMAGES.wallpaper : DEFAULT_IMAGES.innerBg}
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover"
        />
        {isHeroBackdrop && (
          <div className="absolute inset-0 bg-gradient-to-b from-[#1A354A]/30 via-[#1D4054]/10 to-[#142D40]/35" />
        )}
      </div>

      <SnowBackground hero={isHeroBackdrop} subtle={subtleSnow} reducedMotion={reducedMotion} />

      <input
        ref={headerLoginInputRef}
        type="file"
        accept=".zip"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) {
            const res = await handleRestoreZip(f);
            setLoginToast({ ok: res.ok, text: res.message });
            window.setTimeout(() => setLoginToast(null), 4000);
          }
          e.currentTarget.value = '';
        }}
      />

      {loginToast && (
        <div
          className={`fixed top-20 right-6 z-50 px-5 py-3 rounded-2xl border text-[14px] font-semibold text-white backdrop-blur-xl shadow-lg ${
            loginToast.ok
              ? 'bg-[#1E8261]/85 border-white/35'
              : 'bg-[#B83A3A]/90 border-white/35'
          }`}
        >
          {loginToast.text}
        </div>
      )}

      {/* Clean 3-Zone Top Bar Contract */}
      <header
        className={`sticky top-0 z-30 transition-colors ${
          isHeroBackdrop
            ? 'bg-[#0F2A3E]/40 backdrop-blur-xl border-b border-white/25'
            : 'bg-[#F4F8FB]/90 backdrop-blur-md border-b border-[#DCE5EC]'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            onClick={() => setScreen(profile ? 'map' : 'landing')}
            className={`font-display text-[18px] font-extrabold tracking-tight transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isHeroBackdrop
                ? 'text-white hover:text-[#D5F7F9]'
                : 'text-[#26313B] hover:text-[#04898E]'
            }`}
          >
            NEW YEAR CATCHER
          </button>

          <nav
            className={`flex items-center gap-4 md:gap-6 text-[14px] md:text-[14.5px] font-semibold overflow-x-auto ${
              isHeroBackdrop ? 'text-white/85' : 'text-[#566875]'
            }`}
          >
            {showStudentNav ? (
              <>
                <button
                  onClick={() => setScreen('map')}
                  className={`hover:text-[#26313B] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    screen === 'map' ? 'text-[#04898E]' : ''
                  }`}
                >
                  Карта
                </button>
                <button
                  onClick={() => setScreen('diagnostic')}
                  className={`hover:text-[#26313B] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    screen === 'diagnostic' ? 'text-[#04898E]' : ''
                  }`}
                >
                  Разминка
                </button>
                {profile?.track === 'design' ? (
                  <button
                    onClick={() => setScreen('assets')}
                    className={`hover:text-[#26313B] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      screen === 'assets' ? 'text-[#04898E]' : ''
                    }`}
                  >
                    Дизайн игры
                  </button>
                ) : profile?.track === 'coding' ? (
                  <button
                    onClick={() => setScreen('lab')}
                    className={`hover:text-[#26313B] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      screen === 'lab' ? 'text-[#04898E]' : ''
                    }`}
                  >
                    Код игры
                  </button>
                ) : progress?.diagnosticCompleted ? (
                  <button
                    onClick={() => setScreen('role_choice')}
                    className={`hover:text-[#26313B] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      screen === 'role_choice' ? 'text-[#04898E]' : ''
                    }`}
                  >
                    Выбор роли
                  </button>
                ) : null}
                {profile?.track && (
                  <button
                    onClick={() => setScreen('role_choice')}
                    className={`hover:text-[#26313B] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      screen === 'role_choice' ? 'text-[#04898E]' : ''
                    }`}
                  >
                    Сменить роль
                  </button>
                )}
                <button
                  onClick={() => setScreen('assembly')}
                  className={`hover:text-[#26313B] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    screen === 'assembly' ? 'text-[#04898E]' : ''
                  }`}
                >
                  Сборка
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => setScreen('landing')}
                  className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isHeroBackdrop
                      ? screen === 'landing' ? 'text-white' : 'hover:text-white'
                      : 'hover:text-[#26313B]'
                  }`}
                >
                  Главная
                </button>
                <button
                  onClick={() => setScreen('mentor')}
                  className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isHeroBackdrop ? 'hover:text-white' : 'hover:text-[#26313B]'
                  }`}
                >
                  Наставнику
                </button>
              </>
            )}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleSound}
              data-no-click-sound
              aria-label={soundEnabled ? 'Выключить звук' : 'Включить звук'}
              title={soundEnabled ? 'Звук включён (нажми, чтобы выключить)' : 'Звук выключен (нажми, чтобы включить)'}
              className={`h-10 w-10 rounded-xl border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                isHeroBackdrop
                  ? 'bg-white/15 hover:bg-white/25 border-white/30 text-white'
                  : 'bg-white hover:bg-[#E5EDF2] border-[#D5E0E8] text-[#26313B]'
              }`}
            >
              {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} className="opacity-75" />}
            </button>

            {screen === 'mentor' ? (
              <button
                onClick={() => setScreen(profile ? 'map' : 'landing')}
                className="h-10 px-4 rounded-xl bg-[#04898E] hover:bg-[#03767A] text-white text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                К ученику
              </button>
            ) : isHeroBackdrop ? (
              <button
                onClick={() => headerLoginInputRef.current?.click()}
                className="frost-btn h-10 px-5 rounded-xl text-white text-[14px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="relative z-10 drop-shadow-sm">Войти</span>
              </button>
            ) : profile ? (
              <>
                <button
                  type="button"
                  onClick={handleSaveProfileNow}
                  disabled={manualSaving === 'saving'}
                  title="Сохранить прогресс в браузере и скачать ZIP-архив профиля"
                  className={`h-10 px-4 rounded-xl text-[13.5px] font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-70 ${
                    manualSaving === 'saved'
                      ? 'bg-[#1E8261] text-white border border-[#1E8261]'
                      : 'bg-[#04898E] hover:bg-[#03767A] text-white'
                  }`}
                >
                  {manualSaving === 'saved' ? <Check size={15} /> : <Save size={15} />}
                  <span>
                    {manualSaving === 'saving'
                      ? 'Сохраняем…'
                      : manualSaving === 'saved'
                      ? 'Сохранено'
                      : 'Сохранить профиль'}
                  </span>
                </button>
                <button
                  onClick={() => setScreen('mentor')}
                  className="h-10 px-4 rounded-xl bg-white border border-[#D5E0E8] hover:bg-[#E5EDF2] text-[#26313B] text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Mentor Desk
                </button>
              </>
            ) : null}
          </div>
        </div>
      </header>

      <main className={`relative z-10 ${isHeroBackdrop ? '' : 'pb-10'}`}>
        {loading ? (
          <div className="max-w-[600px] mx-auto px-6 py-20 text-center text-white/90 text-[16px]">
            Открываем зимнюю лабораторию…
          </div>
        ) : screen === 'landing' ? (
          <LandingScreen
            existingProfile={profile}
            onStart={() => setScreen('profile')}
            onContinue={() => setScreen('map')}
            onRestoreZip={handleRestoreZip}
            onOpenMentor={() => setScreen('mentor')}
          />
        ) : screen === 'profile' ? (
          <ProfileScreen
            onBack={() => setScreen('landing')}
            onCreate={handleCreateProfile}
          />
        ) : screen === 'mentor' ? (
          <MentorDesk
            currentStudent={currentStudentBundle}
            onAddMentorNote={handleAddMentorNote}
            onBack={() => setScreen(profile ? 'map' : 'landing')}
          />
        ) : !profile || !session || !progress || !project ? (
          <ProfileScreen
            onBack={() => setScreen('landing')}
            onCreate={handleCreateProfile}
          />
        ) : screen === 'map' ? (
          <AdventureMap
            profile={profile}
            progress={progress}
            onSelectTrack={handleSelectTrack}
            onOpenStage={handleOpenStage}
            onContinue={handleContinueFromMap}
          />
        ) : screen === 'diagnostic' ? (
          <DiagnosticScreen
            progress={progress}
            track={profile.track}
            onSelectTrack={handleSelectTrack}
            onAnswer={handleDiagnosticAnswer}
            onHintOpen={(taskId) => safeLogEvent('hint_opened', taskId, { level: 1, source: 'diagnostic' })}
            onComplete={handleDiagnosticComplete}
            onBack={() => setScreen('map')}
          />
        ) : screen === 'review' ? (
          <MiniReviewScreen
            onComplete={handleReviewComplete}
            onBack={() => setScreen('map')}
          />
        ) : screen === 'role_choice' ? (
          <RoleChoiceScreen
            profile={profile}
            onChooseRole={handleChooseRole}
            onBackDiagnostic={() => setScreen('diagnostic')}
          />
        ) : screen === 'lab' ? (
          <GameLab
            project={project}
            progress={progress}
            assets={assets}
            events={events}
            initialTaskId={labTaskId}
            saveStatus={saveStatus}
            onCodeChange={handleCodeChange}
            onCodeRun={handleCodeRun}
            onHintOpened={handleHintOpened}
            onLogEvent={safeLogEvent}
            onGoAssets={() => setScreen('assets')}
            onGoAssembly={() => setScreen('assembly')}
            onBackMap={() => setScreen('map')}
          />
        ) : screen === 'assets' ? (
          <AssetStudio
            assets={assets}
            project={project}
            events={events}
            onUpdateAsset={handleUpdateAsset}
            onUpdateStyle={handleUpdateStyle}
            onSoloContinueWithFullCode={handleSoloContinueWithFullCode}
            onMarkStageDone={handleMarkAssetsStageDone}
            onLogEvent={safeLogEvent}
            onBackMap={() => setScreen('map')}
            onOpenLab={() => setScreen('lab')}
            onGoAssembly={() => setScreen('assembly')}
          />
        ) : screen === 'assembly' ? (
          <AssemblyScreen
            project={project}
            assets={assets}
            onUpdateAsset={handleUpdateAsset}
            onRenameGame={handleRenameGame}
            onUpdatePassedChecks={handleUpdatePassedChecks}
            onJumpToTask={(tid) => {
              setLabTaskId(tid);
              setScreen('lab');
            }}
            onFinish={handleFinishProject}
            onBackMap={() => setScreen('map')}
          />
        ) : (
          <FinalScreen
            profile={profile}
            session={session}
            progress={progress}
            project={project}
            assets={assets}
            attempts={attempts}
            events={events}
            mentorNotes={mentorNotes}
            onExported={(kind) => safeLogEvent('project_exported', kind)}
            onBackMap={() => setScreen('map')}
            onOpenMentor={() => setScreen('mentor')}
          />
        )}
      </main>
    </div>
  );
}
