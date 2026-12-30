export type FateOriginId = string;

export type MindReadStatus = 'locked' | 'resonating' | 'unlocked';

export type CameraMode = 'third' | 'first';

/** Decoupled identifier types so any future StoryPack can define its own cast, props, and scenes */
export type NpcId = string;

export type ClueMeshType = string;

export type SceneThemeId = string;

export type StoryPackId = string;

export type WorldMood = 'moonlit' | 'tense' | 'exposed' | 'triumph' | 'eclipse';

export type NpcPropType = 'sword' | 'fan' | 'mantle' | 'lantern_tray' | 'none' | string;

export type NpcExpression = 'regal' | 'gentle' | 'stoic' | 'timid';

export type NpcGender = 'male' | 'female';

export type NpcEmotionCue = 'shock' | 'trust' | 'alert';

export interface FateOriginDef {
  id: FateOriginId;
  name: string;
  subtitle: string;
  badge: string;
  description: string;
  perkSummary: string;
  mindReadHint: string;
  accentColor: string;
  initialRewritePower: number;
  initialDivergence: number;
  rewriteDivergenceMultiplier?: number;
  rewritePressureMultiplier?: number;
}

export interface WorldSceneFlags {
  mood: WorldMood;
  wineSwapped: boolean;
  wineShattered: boolean;
  guardsAlerted: boolean;
  allianceWithLu: boolean;
  linExposed: boolean;
  secretRevealed: boolean;
  /** Extensible story-specific flags for future story packs */
  custom?: Record<string, boolean | string | number>;
}

export interface ClueDef {
  id: string;
  name: string;
  subtitle: string;
  position: [number, number, number];
  color: string;
  meshType: ClueMeshType;
  summary: string;
  detail: string;
  plotHint: string;
  keyClue?: boolean;
  triggersResonance?: boolean;
  worldStateReaction?: 'winepot' | string;
}

export interface DialogueOption {
  id: string;
  label: string;
  tone: 'probe' | 'bluff' | 'expose' | 'ally' | 'soft' | 'bold';
  requiresClueId?: string;
  requiresMindRead?: boolean;
  npcReply: string;
  innerThought: string;
  trustDelta?: number;
  suspicionDelta?: number;
  divergenceDelta?: number;
  marksContradiction?: boolean;
  setFlag?: Partial<WorldSceneFlags>;
  narrativeLog?: string;
}

export interface ClueReaction {
  reply: string;
  thought: string;
  trustDelta: number;
  suspicionDelta: number;
  divergenceDelta: number;
  marksContradiction?: boolean;
  setFlag?: Partial<WorldSceneFlags>;
  narrativeLog: string;
}

export type DialogueIntent = 'poison' | 'expose' | 'ally' | 'threat' | 'soft' | 'meta' | 'fallback';

export interface NpcIntentReactionRule {
  intents: DialogueIntent[];
  trustDelta?: number;
  suspicionDelta?: number;
  divergenceDelta?: number;
  marksContradiction?: boolean;
  setFlag?: Partial<WorldSceneFlags>;
}

export interface NpcDef {
  id: NpcId;
  name: string;
  title: string;
  roleTag: string;
  avatarColor: string;
  accentColor: string;
  robeColor: string;
  sashColor: string;
  hairStyle: 'crown' | 'bun' | 'ponytail' | 'twin' | string;
  gender?: NpcGender;
  expression?: NpcExpression;
  propType?: NpcPropType;
  position: [number, number, number];
  rotationY: number;
  publicBio: string;
  hiddenSecret: string;
  greeting: string;
  greetingThought: string;
  ambientThoughts: string[];
  initialTrust: number;
  initialSuspicion: number;
  dialogueOptions: DialogueOption[];
  clueReactions: Record<string, ClueReaction>;
  intentReactionRules?: NpcIntentReactionRule[];
  freeReplyPersona: {
    poisonReply: string;
    poisonThought: string;
    exposeReply: string;
    exposeThought: string;
    allyReply: string;
    allyThought: string;
    threatReply: string;
    threatThought: string;
    softReply: string;
    softThought: string;
    metaReply: string;
    metaThought: string;
    fallbackReply: string;
    fallbackThought: string;
  };
}

export interface RewritePreset {
  id: string;
  title: string;
  tag: string;
  description: string;
  rewrittenScript: string;
  divergenceDelta: number;
  canonPressureDelta: number;
  trustChanges?: Partial<Record<NpcId, number>>;
  suspicionChanges?: Partial<Record<NpcId, number>>;
  worldFlags?: Partial<WorldSceneFlags>;
  sceneFeedback: string;
  endingTag?: string;
}

export interface ScriptBeatDef {
  id: string;
  actNumber: number;
  actTitle: string;
  timeLabel: string;
  originalText: string;
  redactedText: string;
  revealByClueIds?: string[];
  revealByOrigin?: FateOriginId;
  rewritable: boolean;
  minCluesToRewrite: number;
  presetRewrites: RewritePreset[];
}

export interface ScriptBeatState {
  id: string;
  revealedRedacted: boolean;
  rewritten: boolean;
  rewrittenText?: string;
  rewriteTag?: string;
  rewriteTitle?: string;
  isCustomRewrite?: boolean;
}

export interface EndingDef {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  tone: 'gold' | 'cyan' | 'crimson' | 'jade';
  summary: string;
  epilogue: string;
}

export interface MindReadRuleConfig {
  primaryOriginId: FateOriginId;
  resonanceClueId: string;
  hiddenBreakthroughKeyClues: number;
  hiddenBreakthroughDivergence: number;
  primaryRouteTitle: string;
  primaryStepClueLabel: string;
  primaryStepContradictionLabel: string;
  primaryUnlockReason: string;
  hiddenUnlockReason: string;
  resonanceClueLog: string;
  resonanceContradictionLog: string;
  primaryUnlockLog: string;
  hiddenUnlockLog: string;
}

export interface CustomRewriteRule {
  pattern: string;
  tag: string;
  divergenceBonus: number;
  pressureBonus?: number;
  trustChanges?: Partial<Record<NpcId, number>>;
  worldFlags?: Partial<WorldSceneFlags>;
  feedback?: string;
}

export interface StoryPack {
  id: StoryPackId;
  genre: string;
  sceneThemeId: SceneThemeId;
  bookTitle: string;
  chapterTitle: string;
  protagonistName: string;
  protagonistRole: string;
  synopsis: string;
  origins: FateOriginDef[];
  clues: ClueDef[];
  npcs: NpcDef[];
  beats: ScriptBeatDef[];
  endings: EndingDef[];
  mindReadRules: MindReadRuleConfig;
  customRewriteRules?: CustomRewriteRule[];
  resolveEnding?: (state: GameState) => string;
}

export interface MindReadState {
  status: MindReadStatus;
  enabled: boolean;
  unlockReason: string | null;
  inspectedJade: boolean;
  sawContradiction: boolean;
  justUnlockedBanner: boolean;
}

export interface NpcRuntimeState {
  id: NpcId;
  trust: number;
  suspicion: number;
  talkedCount: number;
  usedOptionIds: string[];
  presentedClueIds: string[];
  lastThoughtIndex: number;
}

export interface ChatTurn {
  id: string;
  speaker: 'player' | NpcId | 'system';
  speakerName: string;
  text: string;
  innerThought?: string;
  clueUsedName?: string;
  timestamp: number;
}

export interface RewriteRecord {
  beatId: string;
  actTitle: string;
  originalText: string;
  rewrittenText: string;
  tag: string;
  isCustom: boolean;
  divergenceAfter: number;
}

export interface LlmConfig {
  enabled: boolean;
  endpoint: string;
  apiKey: string;
  model: string;
}

export interface ProjectedMarker {
  id: string;
  kind: 'npc' | 'clue';
  x: number;
  y: number;
  visible: boolean;
  distance: number;
  label: string;
  sublabel: string;
  accentColor: string;
  thought?: string;
  collected?: boolean;
  isFocused?: boolean;
}

/** Immutable snapshot entry for branching / time-rewind ("回溯快照") */
export interface GameSnapshot {
  id: string;
  label: string;
  createdAt: number;
  actNumber: number;
  divergence: number;
  rewrittenCount: number;
  stateJson: string;
}

export interface GameState {
  storyPackId: StoryPackId;
  started: boolean;
  originId: FateOriginId | null;
  cameraMode: CameraMode;
  audioEnabled: boolean;
  divergence: number;       // 0 - 100 剧情偏离度
  canonPressure: number;    // 0 - 100 天道修正力
  rewritePower: number;     // 剩余朱砂执笔次数/强度
  currentAct: number;       // 1 - 4
  discoveredClues: string[];
  activeClueModalId: string | null;
  activeNpcId: NpcId | null;
  scriptPanelOpen: boolean;
  fateModalOpen: boolean;
  snapshotModalOpen: boolean;
  settingsModalOpen: boolean;
  mindRead: MindReadState;
  worldFlags: WorldSceneFlags;
  npcs: Record<NpcId, NpcRuntimeState>;
  beats: Record<string, ScriptBeatState>;
  conversations: Record<NpcId, ChatTurn[]>;
  rewriteHistory: RewriteRecord[];
  eventLog: string[];
  endingId: string | null;
  llmConfig: LlmConfig;
  snapshots: GameSnapshot[];
}
