import {
  AssetRecord,
  AttemptRecord,
  CodeSnapshot,
  EventType,
  LearningEvent,
  MentorNote,
  Profile,
  ProgressRecord,
  ProjectRecord,
  SCHEMA_VERSION,
  SessionRecord,
} from '../types';
import { ASSET_TEMPLATES, DEFAULT_MAIN_CODE, LAB_TASKS } from '../data/curriculum';

const DB_NAME = 'new-year-catcher-db';
const DB_VERSION = 1;
const LS_ACTIVE_PROFILE = 'nyc_active_profile_id';
const LS_REDUCED_MOTION = 'nyc_reduced_motion';

const STORES = [
  'profiles',
  'sessions',
  'progress',
  'projects',
  'codeSnapshots',
  'assets',
  'attempts',
  'events',
  'mentorNotes',
] as const;

type StoreName = (typeof STORES)[number];

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB недоступен в этом браузере.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const store of STORES) {
        if (!db.objectStoreNames.contains(store)) {
          if (store === 'progress') {
            db.createObjectStore(store, { keyPath: 'participantId' });
          } else {
            const os = db.createObjectStore(store, { keyPath: 'id' });
            if (store !== 'profiles') {
              os.createIndex('participantId', 'participantId', { unique: false });
            }
          }
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Не удалось открыть IndexedDB.'));
    };
  });
  return dbPromise;
}

async function putRecord<T>(store: StoreName, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(`Ошибка сохранения в ${store}`));
  });
}

async function getRecord<T>(store: StoreName, key: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error ?? new Error(`Ошибка чтения из ${store}`));
  });
}

async function getByParticipant<T>(store: Exclude<StoreName, 'profiles' | 'progress'>, participantId: string): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const idx = tx.objectStore(store).index('participantId');
    const req = idx.getAll(participantId);
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error(`Ошибка чтения списка из ${store}`));
  });
}

async function getAllRecords<T>(store: StoreName): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error(`Ошибка чтения ${store}`));
  });
}

export function createUid(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export const storageService = {
  getActiveProfileId(): string | null {
    try {
      return localStorage.getItem(LS_ACTIVE_PROFILE);
    } catch {
      return null;
    }
  },

  setActiveProfileId(id: string | null): void {
    try {
      if (id) localStorage.setItem(LS_ACTIVE_PROFILE, id);
      else localStorage.removeItem(LS_ACTIVE_PROFILE);
    } catch {
      // ignore localStorage failures
    }
  },

  getReducedMotionPref(): boolean {
    try {
      return localStorage.getItem(LS_REDUCED_MOTION) === 'true';
    } catch {
      return false;
    }
  },

  setReducedMotionPref(val: boolean): void {
    try {
      localStorage.setItem(LS_REDUCED_MOTION, val ? 'true' : 'false');
    } catch {
      // ignore
    }
  },

  async createDefaultParticipant(
    nickname: string,
    avatarId: Profile['avatarId'],
    participantCode?: string
  ): Promise<{
    profile: Profile;
    session: SessionRecord;
    progress: ProgressRecord;
    project: ProjectRecord;
    assets: AssetRecord[];
  }> {
    const now = new Date().toISOString();
    const id = createUid('nyc');
    const profile: Profile = {
      id,
      nickname: nickname.trim(),
      participantCode: participantCode?.trim() || undefined,
      avatarId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: SCHEMA_VERSION,
    };

    const session: SessionRecord = {
      id: createUid('sess'),
      participantId: id,
      groupCode: participantCode?.trim() || 'WINTER-LAB',
      startedAt: now,
      lastActiveAt: now,
      activeSeconds: 0,
      paused: false,
    };

    const progress: ProgressRecord = {
      participantId: id,
      completedStages: [],
      completedTasks: [],
      diagnosticAnswers: {},
      diagnosticCompleted: false,
      reviewCompleted: false,
      assemblyChecksPassed: [],
      projectCompleted: false,
      snowflakes: 10,
      currentStageId: 'stage-diagnostic',
      currentTaskId: LAB_TASKS[0].id,
      updatedAt: now,
    };

    const taskCode: Record<string, string> = {};
    for (const t of LAB_TASKS) {
      taskCode[t.id] = t.starterCode;
    }

    const project: ProjectRecord = {
      id: createUid('proj'),
      participantId: id,
      title: `Зимняя аркада — ${nickname.trim()}`,
      settings: {
        gameTitle: `New Year Catcher: ${nickname.trim()}`,
        playerSpeed: 290,
        giftSpeed: 205,
        initialLives: 3,
        soundEnabled: false,
        accentColor: '#06B8BE',
        showGridHint: false,
      },
      taskCode,
      mainCode: DEFAULT_MAIN_CODE,
      updatedAt: now,
      schemaVersion: SCHEMA_VERSION,
    };

    const assets: AssetRecord[] = ASSET_TEMPLATES.map((tpl) => ({
      id: `${id}_${tpl.slotId}`,
      participantId: id,
      slotId: tpl.slotId,
      name: tpl.title,
      fileName: `${tpl.slotId}.jpg`,
      mimeType: 'image/jpeg',
      dataUrl: tpl.defaultImage,
      isCustom: false,
      sizeBytes: 0,
      width: tpl.defaultWidth * 4,
      height: tpl.defaultHeight * 4,
      scale: 1,
      offsetY: 0,
      status: tpl.required ? 'default' : 'not_created',
      warnings: [],
      updatedAt: now,
    }));

    await putRecord('profiles', profile);
    await putRecord('sessions', session);
    await putRecord('progress', progress);
    await putRecord('projects', project);
    for (const a of assets) {
      await putRecord('assets', a);
    }

    this.setActiveProfileId(id);

    await this.logEvent(id, session.id, 'session_started', undefined, {
      nickname: profile.nickname,
    });

    return { profile, session, progress, project, assets };
  },

  async loadFullParticipant(participantId: string) {
    const profile = await getRecord<Profile>('profiles', participantId);
    if (!profile) return null;
    const [sessions, progress, projects, assets, attempts, events, codeSnapshots, mentorNotes] =
      await Promise.all([
        getByParticipant<SessionRecord>('sessions', participantId),
        getRecord<ProgressRecord>('progress', participantId),
        getByParticipant<ProjectRecord>('projects', participantId),
        getByParticipant<AssetRecord>('assets', participantId),
        getByParticipant<AttemptRecord>('attempts', participantId),
        getByParticipant<LearningEvent>('events', participantId),
        getByParticipant<CodeSnapshot>('codeSnapshots', participantId),
        getByParticipant<MentorNote>('mentorNotes', participantId),
      ]);

    const session = sessions.sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
    const project = projects[0];
    if (!session || !progress || !project) return null;

    // One-time safe migration from legacy 5-step route (task-3/4/5) to 4-step route (task-3/4)
    const isLegacyFiveStep =
      progress.completedTasks.includes('task-5') ||
      progress.currentTaskId === 'task-5' ||
      Boolean(project.taskCode?.['task-5']);
    if (isLegacyFiveStep) {
      const remappedCompleted = Array.from(
        new Set(
          progress.completedTasks.map((id) =>
            id === 'task-5' ? 'task-4' : id === 'task-4' ? 'task-3' : id
          )
        )
      );
      progress.completedTasks = remappedCompleted;
      if (progress.currentTaskId === 'task-5') progress.currentTaskId = 'task-4';
      else if (progress.currentTaskId === 'task-4') progress.currentTaskId = 'task-3';
      if (project.taskCode) {
        delete project.taskCode['task-5'];
      }
      await putRecord('progress', progress);
      await putRecord('projects', project);
    }

    return {
      profile,
      session,
      progress,
      project,
      assets,
      attempts,
      events,
      codeSnapshots,
      mentorNotes,
    };
  },

  async saveProfile(profile: Profile): Promise<void> {
    await putRecord('profiles', { ...profile, updatedAt: new Date().toISOString() });
  },

  async saveSession(session: SessionRecord): Promise<void> {
    await putRecord('sessions', { ...session, lastActiveAt: new Date().toISOString() });
  },

  async saveProgress(progress: ProgressRecord): Promise<void> {
    await putRecord('progress', { ...progress, updatedAt: new Date().toISOString() });
  },

  async saveProject(project: ProjectRecord): Promise<void> {
    await putRecord('projects', { ...project, updatedAt: new Date().toISOString() });
  },

  async saveAsset(asset: AssetRecord): Promise<void> {
    await putRecord('assets', { ...asset, updatedAt: new Date().toISOString() });
  },

  async saveCodeSnapshot(snapshot: CodeSnapshot): Promise<void> {
    await putRecord('codeSnapshots', snapshot);
  },

  async saveAttempt(attempt: AttemptRecord): Promise<void> {
    await putRecord('attempts', attempt);
  },

  async saveMentorNote(note: MentorNote): Promise<void> {
    await putRecord('mentorNotes', note);
  },

  async restoreParticipantBundle(bundle: {
    profile: Profile;
    session: SessionRecord;
    progress: ProgressRecord;
    project: ProjectRecord;
    assets: AssetRecord[];
    attempts: AttemptRecord[];
    events: LearningEvent[];
    mentorNotes: MentorNote[];
  }): Promise<void> {
    await putRecord('profiles', bundle.profile);
    await putRecord('sessions', bundle.session);
    await putRecord('progress', bundle.progress);
    await putRecord('projects', bundle.project);
    for (const a of bundle.assets) {
      await putRecord('assets', a);
    }
    for (const att of bundle.attempts) {
      await putRecord('attempts', att);
    }
    for (const ev of bundle.events) {
      await putRecord('events', ev);
    }
    for (const n of bundle.mentorNotes) {
      await putRecord('mentorNotes', n);
    }
    this.setActiveProfileId(bundle.profile.id);
  },

  async getAllProfiles(): Promise<Profile[]> {
    return getAllRecords<Profile>('profiles');
  },

  async getMentorNotes(participantId: string): Promise<MentorNote[]> {
    return getByParticipant<MentorNote>('mentorNotes', participantId);
  },

  async logEvent(
    participantId: string,
    sessionId: string,
    type: EventType,
    taskId?: string,
    payload?: Record<string, string | number | boolean | null>
  ): Promise<LearningEvent> {
    const evt: LearningEvent = {
      id: createUid('evt'),
      participantId,
      sessionId,
      type,
      taskId,
      payload,
      createdAt: new Date().toISOString(),
    };
    await putRecord('events', evt);
    return evt;
  },
};
