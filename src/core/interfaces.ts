import type * as THREE from 'three';
import type {
  ClueDef,
  GameState,
  NpcDef,
  NpcId,
  ScriptBeatDef,
  StoryPack,
  WorldMood,
  WorldSceneFlags,
} from './types';

/**
 * Extension Point 1: Pluggable AI / Semantic Narrative Provider
 * Allows seamless registration of Local Semantic Engine, Cloud Run Vertex/Gemini,
 * OpenAI-compatible endpoints, or future local WebLLM adapters.
 */
export interface NarrativeDialogueContext {
  pack: StoryPack;
  npc: NpcDef;
  userInput: string;
  state: GameState;
}

export interface NarrativeDialogueOutput {
  reply: string;
  innerThought: string;
  trustDelta: number;
  suspicionDelta: number;
  divergenceDelta: number;
  marksContradiction: boolean;
  setFlag?: Partial<WorldSceneFlags>;
  narrativeLog: string;
  providerId: string;
  usedLlm: boolean;
}

export interface NarrativeRewriteContext {
  pack: StoryPack;
  beat: ScriptBeatDef;
  userDraft: string;
  state: GameState;
}

export interface NarrativeRewriteOutput {
  rewrittenScript: string;
  tag: string;
  title: string;
  divergenceDelta: number;
  canonPressureDelta: number;
  trustChanges: Partial<Record<NpcId, number>>;
  suspicionChanges: Partial<Record<NpcId, number>>;
  worldFlags: Partial<WorldSceneFlags>;
  sceneFeedback: string;
  providerId: string;
  usedLlm: boolean;
}

export interface INarrativeProvider {
  readonly id: string;
  readonly name: string;
  /** Higher priority runs first; returns null to fall through to next provider */
  readonly priority: number;
  generateDialogue(ctx: NarrativeDialogueContext): Promise<NarrativeDialogueOutput | null>;
  generateRewrite(ctx: NarrativeRewriteContext): Promise<NarrativeRewriteOutput | null>;
}

/**
 * Extension Point 2: Pluggable 3D Scene Theme Builder
 * Swap ancient moonlit pavilion for modern luxury banquet, Republic-era train, or immortal peak
 * simply by registering a new ISceneThemeBuilder under a themeId.
 */
export interface ObstacleCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WorldHandles {
  root: THREE.Group;
  walkableMeshes: THREE.Object3D[];
  colliders: ObstacleCollider[];
  update: (elapsed: number, dt: number, flags: WorldSceneFlags, mindReadActive: boolean) => void;
  setMood: (mood: WorldMood) => void;
  triggerRewritePulse: () => void;
  triggerMindPulse: () => void;
  dispose: () => void;
}

export interface ISceneThemeBuilder {
  readonly themeId: string;
  readonly label: string;
  build(scene: THREE.Scene, pack: StoryPack): WorldHandles;
}

/**
 * Extension Point 3: Pluggable 3D Clue Prop Factory
 * Register custom procedural or GLTF-backed 3D clue prop visuals by meshType.
 */
export interface CluePropBuildResult {
  visual: THREE.Group;
  shardsGroup?: THREE.Group;
  animate?: (elapsed: number, dt: number, collected: boolean, flags: WorldSceneFlags) => void;
}

export interface ICluePropFactory {
  readonly propType: string;
  build(def: ClueDef): CluePropBuildResult;
}

/**
 * Extension Point 4: Pluggable Save Storage Adapter
 * Supports Cloud Run / Firestore saves, browser localStorage, or future IndexedDB adapters.
 */
export interface SaveSlotResult {
  ok: boolean;
  backend?: string;
  savedAt?: string;
  error?: string;
}

export interface LoadSlotResult {
  ok: boolean;
  state?: GameState;
  backend?: string;
  updatedAt?: string;
  error?: string;
}

export interface ISaveStorageAdapter {
  readonly id: string;
  readonly label: string;
  save(slotId: string, state: GameState, pack: StoryPack): Promise<SaveSlotResult>;
  load(slotId: string): Promise<LoadSlotResult>;
}

/**
 * Extension Point 5: Pluggable Audio Soundscape Driver
 */
export type SfxKind =
  | 'click'
  | 'clueFound'
  | 'rewrite'
  | 'mindUnlock'
  | 'ending'
  | 'contradiction'
  | 'snapshot'
  | 'footstep';

export interface IAudioDriver {
  play(kind: SfxKind): void;
  setAmbientMood(mood: WorldMood): void;
  syncEnabled(enabled: boolean): void;
}
