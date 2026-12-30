import type {
  CameraMode,
  NpcEmotionCue,
  NpcId,
  ProjectedMarker,
  StoryPackId,
  WorldSceneFlags,
} from '../core/types';

export type RenderEngineKind = 'three' | 'unity-webgl';

export interface UnityBridgeStatus {
  preferredEngine: RenderEngineKind;
  activeEngine: RenderEngineKind;
  unityBuildDetected: boolean;
  unityReady: boolean;
  loadingProgress: number; // 0..1
  protocolVersion: string;
  statusMessage: string;
}

/**
 * Strongly-typed JSON protocol shared verbatim between React Web (TypeScript)
 * and Unity 2022.3 LTS WebGL (Assets/Scripts/Bridge/WebGLBridgeController.cs).
 */
export type WebToUnityCommand =
  | { type: 'LOAD_STORY_PACK'; storyPackId: StoryPackId; apiBaseUrl: string }
  | { type: 'SET_STARTED'; started: boolean }
  | { type: 'SET_CAMERA_MODE'; mode: CameraMode }
  | { type: 'FOCUS_NPC'; npcId: NpcId | null }
  | { type: 'FOCUS_CLUE'; clueId: string | null }
  | { type: 'NAVIGATE_TO'; x: number; y: number; z: number }
  | { type: 'NPC_EMOTION'; npcId: NpcId; cue: NpcEmotionCue }
  | {
      type: 'SYNC_WORLD';
      flags: WorldSceneFlags;
      mindReadActive: boolean;
      discoveredClues: string[];
    }
  | { type: 'REWRITE_PULSE'; intensity: number }
  | { type: 'MIND_UNLOCK_PULSE' }
  | { type: 'RESET_PLAYER' };

export type UnityToWebEvent =
  | { type: 'UNITY_READY'; engineVersion: string; pipeline: string }
  | { type: 'NPC_CLICKED'; npcId: NpcId }
  | { type: 'CLUE_CLICKED'; clueId: string }
  | { type: 'MARKERS_UPDATED'; markers: ProjectedMarker[] }
  | { type: 'FOOTSTEP_PING' };

export const UNITY_PROTOCOL_VERSION = '1.0.0';
