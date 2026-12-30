import type {
  CameraMode,
  NpcEmotionCue,
  NpcId,
  ProjectedMarker,
  StoryPackId,
  WorldSceneFlags,
} from './types';

export interface AppEvents {
  'scene:npcClicked': { npcId: NpcId };
  'scene:clueClicked': { clueId: string };
  'scene:markersUpdated': { markers: ProjectedMarker[] };
  'scene:focusNpc': { npcId: NpcId | null };
  'scene:focusClue': { clueId: string | null };
  'scene:navigateTo': { position: [number, number, number] };
  'scene:cameraMode': { mode: CameraMode };
  'scene:worldUpdated': { flags: WorldSceneFlags; mindReadActive: boolean; discoveredClues: string[] };
  'scene:npcEmotion': { npcId: NpcId; cue: NpcEmotionCue };
  'scene:rewritePulse': { intensity: number };
  'scene:mindUnlockPulse': Record<string, never>;
  'scene:resetPlayer': Record<string, never>;
  'scene:storyPackChanged': { storyPackId: StoryPackId };
}

type Handler<T> = (payload: T) => void;

class TypedEventBus {
  private listeners = new Map<keyof AppEvents, Set<Handler<unknown>>>();

  on<K extends keyof AppEvents>(event: K, handler: Handler<AppEvents[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as Handler<unknown>);
    return () => {
      set?.delete(handler as Handler<unknown>);
    };
  }

  emit<K extends keyof AppEvents>(event: K, payload: AppEvents[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      (fn as Handler<AppEvents[K]>)(payload);
    }
  }
}

export const eventBus = new TypedEventBus();
