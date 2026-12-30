import { useSyncExternalStore } from 'react';
import { getStoryPack, registerBuiltInStoryPacks } from '../stories';
import type {
  ChatTurn,
  FateOriginId,
  GameSnapshot,
  GameState,
  NpcId,
  NpcRuntimeState,
  ScriptBeatState,
  StoryPack,
  StoryPackId,
} from './types';

registerBuiltInStoryPacks();

function buildInitialNpcs(pack: StoryPack): Record<NpcId, NpcRuntimeState> {
  const result: Record<NpcId, NpcRuntimeState> = {};
  for (const npc of pack.npcs) {
    result[npc.id] = {
      id: npc.id,
      trust: npc.initialTrust,
      suspicion: npc.initialSuspicion,
      talkedCount: 0,
      usedOptionIds: [],
      presentedClueIds: [],
      lastThoughtIndex: 0,
    };
  }
  return result;
}

function buildInitialBeats(pack: StoryPack, originId: FateOriginId | null): Record<string, ScriptBeatState> {
  const result: Record<string, ScriptBeatState> = {};
  for (const beat of pack.beats) {
    result[beat.id] = {
      id: beat.id,
      revealedRedacted: Boolean(originId && beat.revealByOrigin === originId),
      rewritten: false,
    };
  }
  return result;
}

function buildInitialConversations(pack: StoryPack): Record<NpcId, ChatTurn[]> {
  const result: Record<NpcId, ChatTurn[]> = {};
  for (const npc of pack.npcs) {
    result[npc.id] = [];
  }
  return result;
}

export function createInitialGameState(
  originId: FateOriginId | null = null,
  storyPackId?: StoryPackId
): GameState {
  const pack = getStoryPack(storyPackId);
  const origin = pack.origins.find((o) => o.id === originId);
  const isPrimaryMind = origin && origin.id === pack.mindReadRules.primaryOriginId;
  const hasRevealOrigin = Boolean(origin && pack.beats.some((b) => b.revealByOrigin === origin.id));

  return {
    storyPackId: pack.id,
    started: Boolean(originId),
    originId,
    cameraMode: 'third',
    audioEnabled: true,
    divergence: origin ? origin.initialDivergence : 5,
    canonPressure: 72,
    rewritePower: origin ? origin.initialRewritePower : 3,
    currentAct: 1,
    discoveredClues: [],
    activeClueModalId: null,
    activeNpcId: null,
    scriptPanelOpen: false,
    fateModalOpen: false,
    snapshotModalOpen: false,
    settingsModalOpen: false,
    mindRead: {
      status: 'locked',
      enabled: false,
      unlockReason: null,
      inspectedJade: false,
      sawContradiction: false,
      justUnlockedBanner: false,
    },
    worldFlags: {
      mood: 'moonlit',
      wineSwapped: false,
      wineShattered: false,
      guardsAlerted: false,
      allianceWithLu: false,
      linExposed: false,
      secretRevealed: false,
    },
    npcs: buildInitialNpcs(pack),
    beats: buildInitialBeats(pack, originId),
    conversations: buildInitialConversations(pack),
    rewriteHistory: [],
    eventLog: origin
      ? [
          `你以【${origin.name}】命格穿入${pack.bookTitle}${pack.chapterTitle}。`,
          hasRevealOrigin
            ? '先知记忆苏醒：原著剧本残卷中的多处墨雾已自动为你驱散！'
            : isPrimaryMind
              ? '灵犀执念隐隐悸动：寻觅灵犀媒介并识破伪装，或可唤醒读心之力。'
              : '执笔逆命生效：你获得了充沛的朱砂改写力，无需读心亦能硬核破局。',
        ]
      : ['穿书通道已开启，请先选择你的入书执念。'],
    endingId: null,
    llmConfig: {
      enabled: false,
      endpoint: 'https://api.openai.com/v1/chat/completions',
      apiKey: '',
      model: 'gpt-4o-mini',
    },
    snapshots: [],
  };
}

type Listener = () => void;

const MAX_SNAPSHOTS = 10;

class GameStore {
  private state: GameState = createInitialGameState(null);
  private listeners = new Set<Listener>();

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  getState = (): GameState => this.state;

  getActivePack = (): StoryPack => getStoryPack(this.state.storyPackId);

  setState = (updater: (prev: GameState) => GameState): void => {
    this.state = updater(this.state);
    this.notify();
  };

  /** Capture an immutable checkpoint snapshot for timeline rewind ("回溯快照") */
  captureSnapshot = (label: string): GameSnapshot => {
    const cur = this.state;
    const rewrittenCount = Object.values(cur.beats).filter((b) => b.rewritten).length;
    const serializable = {
      ...cur,
      activeClueModalId: null,
      activeNpcId: null,
      fateModalOpen: false,
      snapshotModalOpen: false,
      settingsModalOpen: false,
      endingId: null,
      snapshots: [],
      llmConfig: { ...cur.llmConfig, apiKey: '' },
    };
    const snap: GameSnapshot = {
      id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label,
      createdAt: Date.now(),
      actNumber: cur.currentAct,
      divergence: cur.divergence,
      rewrittenCount,
      stateJson: JSON.stringify(serializable),
    };
    this.state = {
      ...cur,
      snapshots: [snap, ...cur.snapshots].slice(0, MAX_SNAPSHOTS),
    };
    this.notify();
    return snap;
  };

  /** Restore a captured timeline snapshot while preserving current snapshots list & settings */
  restoreSnapshot = (snapshotId: string): boolean => {
    const target = this.state.snapshots.find((s) => s.id === snapshotId);
    if (!target) return false;
    try {
      const parsed = JSON.parse(target.stateJson) as GameState;
      const prev = this.state;
      this.state = {
        ...parsed,
        storyPackId: parsed.storyPackId || prev.storyPackId,
        audioEnabled: prev.audioEnabled,
        llmConfig: prev.llmConfig,
        snapshots: prev.snapshots,
        snapshotModalOpen: false,
        endingId: null,
        eventLog: [`【墨卷回溯】已回到节点「${target.label}」，可尝试全新剧情走向！`, ...(parsed.eventLog || [])].slice(0, 14),
      };
      this.notify();
      return true;
    } catch {
      return false;
    }
  };

  deleteSnapshot = (snapshotId: string): void => {
    this.state = {
      ...this.state,
      snapshots: this.state.snapshots.filter((s) => s.id !== snapshotId),
    };
    this.notify();
  };

  reset = (originId: FateOriginId | null = null, storyPackId?: StoryPackId): void => {
    const prevLlm = this.state.llmConfig;
    const prevAudio = this.state.audioEnabled;
    const targetPackId = storyPackId ?? this.state.storyPackId;
    const next = createInitialGameState(originId, targetPackId);
    next.llmConfig = prevLlm;
    next.audioEnabled = prevAudio;
    this.state = next;
    this.notify();
  };

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
}

export const gameStore = new GameStore();

export function useGameState(): GameState {
  return useSyncExternalStore(gameStore.subscribe, gameStore.getState, gameStore.getState);
}

export function useActiveStoryPack(): StoryPack {
  const storyPackId = useGameState().storyPackId;
  return getStoryPack(storyPackId);
}
