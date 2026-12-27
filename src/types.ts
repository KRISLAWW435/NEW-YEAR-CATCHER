export const SCHEMA_VERSION = 1;
export const APP_VERSION = '1.0.0';

export const DEFAULT_IMAGES = {
  hero: 'src/assets/images/hero_winter_arcade_1798278643905.jpg',
  wallpaper: 'src/assets/images/winter_wallpaper_bg_1798279358122.jpg',
  innerBg: 'src/assets/images/inner_winter_bg_1798280134386.jpg',
  frostTexture: 'src/assets/images/frost_glass_texture_1798279358766.jpg',
  player: 'src/assets/images/sprite_player_1798278644447.jpg',
  gift: 'src/assets/images/sprite_gift_1798278644255.jpg',
  background: 'src/assets/images/bg_winter_scene_1798278648292.jpg',
  bonus: 'src/assets/images/sprite_bonus_1798278645982.jpg',
  hazard: 'src/assets/images/sprite_hazard_1798278644327.jpg',
} as const;

export type ScreenId =
  | 'landing'
  | 'profile'
  | 'map'
  | 'diagnostic'
  | 'review'
  | 'role_choice'
  | 'lab'
  | 'assets'
  | 'assembly'
  | 'final'
  | 'mentor';

export type TrackChoice = 'coding' | 'design' | 'mixed';

export type AvatarId = 'snowflake' | 'pine' | 'star' | 'gift' | 'crystal' | 'compass';

export type AssetSlotId = 'player' | 'gift' | 'background' | 'bonus' | 'hazard' | 'ui_badge';

export type AssetStatus = 'not_created' | 'default' | 'uploaded' | 'verified' | 'in_use';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export type EventType =
  | 'session_started'
  | 'screen_visited'
  | 'profile_saved'
  | 'track_selected'
  | 'diagnostic_answered'
  | 'task_started'
  | 'code_run'
  | 'code_error'
  | 'code_mode_switched'
  | 'hint_opened'
  | 'task_completed'
  | 'style_locked'
  | 'design_check_toggled'
  | 'design_contrast_checked'
  | 'asset_library_picked'
  | 'asset_uploaded'
  | 'implicit_check'
  | 'project_tested'
  | 'project_exported'
  | 'session_paused'
  | 'session_completed';

export interface ImplicitCheckOption {
  id: string;
  label: string;
  optimal: boolean;
  reaction: string;
}

export interface ImplicitCheckDef {
  id: string;
  domain: 'coding' | 'design';
  skill: string;
  stepId: string;
  kicker: string;
  prompt: string;
  options: ImplicitCheckOption[];
  mentorLabel: string;
  mentorQuestion: string;
}

export interface Profile {
  id: string;
  nickname: string;
  participantCode?: string;
  avatarId: AvatarId;
  track?: TrackChoice;
  createdAt: string;
  updatedAt: string;
  schemaVersion: number;
}

export interface SessionRecord {
  id: string;
  participantId: string;
  groupCode: string;
  startedAt: string;
  lastActiveAt: string;
  activeSeconds: number;
  paused: boolean;
  completedAt?: string;
}

export interface DiagnosticAttemptEntry {
  attempt: number;
  correct: boolean;
  selectedOption?: string;
  codeInput?: string;
  errorType?: string;
  errorMessage?: string;
  hintUsed: boolean;
  durationSec?: number;
  answeredAt: string;
}

export interface DiagnosticAnswer {
  taskId: string;
  selectedOption?: string;
  codeInput?: string;
  correct: boolean;
  attempts: number;
  wrongAttempts?: number;
  errorType?: string;
  errorMessage?: string;
  durationSec?: number;
  hintUsed: boolean;
  fastTracked?: boolean;
  answeredAt: string;
  topic: string;
  history?: DiagnosticAttemptEntry[];
}

export interface ProgressRecord {
  participantId: string;
  completedStages: string[];
  completedTasks: string[];
  diagnosticAnswers: Record<string, DiagnosticAnswer>;
  diagnosticCompleted: boolean;
  reviewCompleted: boolean;
  assemblyChecksPassed: string[];
  projectCompleted: boolean;
  snowflakes: number;
  currentStageId: string;
  currentTaskId: string;
  updatedAt: string;
}

export interface GameStyleConfig {
  moodId: string | null;
  moodCustom: string;
  paletteId: string | null;
  paletteCustom: string;
  artStyleId: string | null;
  artStyleCustom: string;
  styleCode: string;
  locked: boolean;
}

export interface ProjectSettings {
  gameTitle: string;
  playerSpeed: number;
  giftSpeed: number;
  initialLives: number;
  soundEnabled: boolean;
  accentColor: string;
  showGridHint: boolean;
  gameStyle?: GameStyleConfig;
}

export interface ProjectRecord {
  id: string;
  participantId: string;
  title: string;
  settings: ProjectSettings;
  taskCode: Record<string, string>;
  mainCode: string;
  updatedAt: string;
  schemaVersion: number;
}

export interface CodeSnapshot {
  id: string;
  participantId: string;
  taskId: string;
  code: string;
  reason: 'run' | 'complete' | 'manual';
  hadError: boolean;
  errorType?: string;
  createdAt: string;
}

export interface AssetRecord {
  id: string;
  participantId: string;
  slotId: AssetSlotId;
  name: string;
  fileName: string;
  mimeType: string;
  dataUrl: string;
  isCustom: boolean;
  sizeBytes: number;
  width: number;
  height: number;
  scale: number;
  offsetY: number;
  status: AssetStatus;
  origin?: 'default' | 'library' | 'upload';
  warnings: string[];
  updatedAt: string;
}

export interface AttemptRecord {
  id: string;
  participantId: string;
  taskId: string;
  success: boolean;
  errorType?: string;
  errorMessage?: string;
  fixedAfterError: boolean;
  hintUsed: boolean;
  durationSec: number;
  createdAt: string;
}

export interface LearningEvent {
  id: string;
  participantId: string;
  sessionId: string;
  type: EventType;
  taskId?: string;
  payload?: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export interface MentorNote {
  id: string;
  participantId: string;
  question: string;
  answerSummary: string;
  criterion: string;
  result: 'understood' | 'needs_practice' | 'insufficient_data';
  comment: string;
  createdAt: string;
}

export interface AnnotatedCodeToken {
  code: string;
  label: string;
  tone?: 'keyword' | 'object' | 'operator' | 'value' | 'punctuation';
}

export interface AnnotatedCodeLine {
  indent?: number;
  tokens: AnnotatedCodeToken[];
}

export interface DiagnosticTaskDef {
  id: string;
  index: number;
  title: string;
  topic: string;
  kind: 'choice' | 'code';
  demoKind?: 'print' | 'variable' | 'plusminus' | 'if_colon' | 'indent_code' | 'design_png' | 'design_layers';
  compactSingleScreen?: boolean;
  roleScope?: 'all' | 'design';
  lesson?: string;
  designerLesson?: string;
  analogy?: string;
  keyRule?: string;
  keyCode?: string;
  keyCodeAnnotatedLines?: AnnotatedCodeLine[];
  keyCodeTranslation?: string;
  designerTranslation?: string;
  keyCodeParts?: { token: string; meaning: string }[];
  code: string;
  question: string;
  selectionMode?: 'single' | 'multi';
  findIncorrect?: boolean;
  modeLabel?: string;
  isCodeOptions?: boolean;
  options?: { id: string; label: string; isCorrect: boolean; reason?: string }[];
  starterCode?: string;
  templateLine?: string;
  hint: string;
  explanation: string;
  successOutput?: string;
}

export interface CommandPart {
  token: string;
  meaning: string;
  example?: string;
}

export interface CodeBreakdownItem {
  code: string;
  title: string;
  explanation: string;
}

export interface LabWriteStep {
  id: string;
  text: string;
  scaffoldText?: string;
  scratchText?: string;
  precompletedInScaffold?: boolean;
  codeSnippet?: string;
  check: (code: string, verified: boolean) => boolean;
}

export interface LabWhyStickerItem {
  label: string;
  tone?: 'neutral' | 'teal' | 'mint' | 'coral' | 'amber';
}

export interface LabTaskDef {
  id: string;
  index: number;
  title: string;
  shortTitle: string;
  durationLabel: string;
  isOptional: boolean;
  defaultMode?: 'scaffold' | 'scratch';
  isNewConcept?: boolean;
  newConceptBadge?: string;
  newConceptTabLabel?: string;
  newConceptAccordionTitle?: string;
  newConceptSubHint?: string;
  newConceptRuleNote?: string;
  goal: string;
  why: string;
  whySticker?: {
    title: string;
    items: LabWhyStickerItem[];
  };
  visualDiagram: 'player' | 'move' | 'gift' | 'fall' | 'respawn' | 'overlap' | 'hud' | 'lives' | 'end' | 'multi' | 'hazard' | 'bonus' | 'speed';
  commandBreakdown: CommandPart[];
  explainIntro?: string;
  rememberRule?: string;
  rememberCode?: string;
  rememberAnnotatedLines?: AnnotatedCodeLine[];
  rememberDetails?: { token: string; text: string; example?: string }[];
  rememberTranslation?: string;
  needSteps?: string[];
  codeBreakdown?: CodeBreakdownItem[];
  whyWrittenThisWay?: string[];
  hintIdea: string;
  hintFirstLine?: string;
  hintTemplate: string;
  hint: string;
  letWriteCodeIntro?: string;
  whereToWrite?: string;
  whereToWriteScratch?: string;
  writeSlotPrompt?: string;
  writeSlotLinePrompts?: string[];
  writeSlotFallbackAfter?: string;
  writeSteps?: LabWriteStep[];
  ghostHint?: string;
  testMission?: {
    playCta: string;
    title: string;
    checkKind:
      | 'edge_to_edge'
      | 'gift_positions'
      | 'gift_fall'
      | 'score_gain'
      | 'collision_both'
      | 'effects_both'
      | 'hazard_or_play'
      | 'hud_alive'
      | 'bonus_score'
      | 'combo_play'
      | 'multi_gift';
    speedExperimentHint?: boolean;
  };
  checkDescription: string;
  starterCode: string;
  solutionCode: string;
  concepts: string[];
  designerTip: string;
  validate: (code: string, ctx: LabValidationContext) => { passed: boolean; feedback: string };
}

export interface LabValidationContext {
  stdout: string[];
  sprites: { id: string; role: string; x: number; y: number; moved?: boolean; width: number; height: number }[];
  hasUpdate: boolean;
  hudCalls: number;
  overlapsChecked: boolean;
  endCalled: boolean;
  keysChecked: string[];
  randomUsed: boolean;
  giftRespawnXs?: number[];
  giftDidReset?: boolean;
  giftOverlapEffects?: {
    sampled: boolean;
    scoreGrew: boolean;
    popupShown: boolean;
    catchSoundPlayed: boolean;
  };
  errorCount: number;
  errorMessage?: string;
}

export interface MapStageDef {
  id: string;
  index: number;
  title: string;
  subtitle: string;
  screen: ScreenId;
  taskId?: string;
  durationLabel: string;
  isOptional?: boolean;
  snowflakesReward: number;
}

export interface AssetSlotTemplate {
  slotId: AssetSlotId;
  stepIndex: number;
  durationLabel: string;
  title: string;
  shortTitle?: string;
  description: string;
  stepGoal: string;
  stepHowTo: string[];
  balanceTip: string;
  contrastTip: string;
  required: boolean;
  flowRatioLabel: string;
  flowHint: string;
  needsPhotoroom: boolean;
  gameDisplaySize: string;
  recommendedSize: string;
  targetWidth: number;
  targetHeight: number;
  fitMode: 'contain' | 'cover';
  acceptedFormats: string;
  defaultImage: string;
  defaultWidth: number;
  defaultHeight: number;
  inGameRole: string;
}

export interface FriendlyPythonError {
  type: string;
  title: string;
  friendlyMessage: string;
  tip: string;
  line?: number;
  headerLine?: number;
  isEmptyBlock?: boolean;
  rawMessage: string;
}

export interface ImportedParticipant {
  participantId: string;
  sourceFileName: string;
  importedAt: string;
  schemaVersion: number;
  warnings: string[];
  profile: Profile;
  session: SessionRecord;
  progress: ProgressRecord;
  project: ProjectRecord;
  attempts: AttemptRecord[];
  events: LearningEvent[];
  assets: AssetRecord[];
  mentorNotes: MentorNote[];
}

export interface ImportReportItem {
  fileName: string;
  status: 'imported' | 'updated' | 'duplicate' | 'partial' | 'error';
  participantId?: string;
  nickname?: string;
  message: string;
  warnings: string[];
}
