import { useSyncExternalStore } from 'react';
import { PHOENIX_BANQUET_STORY } from '../stories/phoenixBanquet';
import type {
  FateOriginId,
  GameState,
  NpcId,
  NpcRuntimeState,
  ScriptBeatState,
} from './types';

function buildInitialNpcs(): Record<NpcId, NpcRuntimeState> {
  const result = {} as Record<NpcId, NpcRuntimeState>;
  for (const npc of PHOENIX_BANQUET_STORY.npcs) {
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

function buildInitialBeats(originId: FateOriginId | null): Record<string, ScriptBeatState> {
  const result: Record<string, ScriptBeatState> = {};
  for (const beat of PHOENIX_BANQUET_STORY.beats) {
    result[beat.id] = {
      id: beat.id,
      revealedRedacted: Boolean(originId && beat.revealByOrigin === originId),
      rewritten: false,
    };
  }
  return result;
}

function buildInitialConversations(): Record<NpcId, []> {
  return {
    xiao_jingheng: [],
    lin_wanrou: [],
    lu_chenzhou: [],
    chuntao: [],
  };
}

export function createInitialGameState(originId: FateOriginId | null = null): GameState {
  const origin = PHOENIX_BANQUET_STORY.origins.find((o) => o.id === originId);
  return {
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
    npcs: buildInitialNpcs(),
    beats: buildInitialBeats(originId),
    conversations: buildInitialConversations(),
    rewriteHistory: [],
    eventLog: origin
      ? [
          `你以【${origin.name}】命格穿入《凤鸣九霄》第三回「水榭毒酒夜宴」。`,
          origin.id === 'prophet'
            ? '先知记忆苏醒：原著剧本残卷中的多处墨雾已自动为你驱散！'
            : origin.id === 'lingxi'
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
  };
}

type Listener = () => void;

class GameStore {
  private state: GameState = createInitialGameState(null);
  private listeners = new Set<Listener>();

  getState = (): GameState => this.state;

  setState = (updater: (prev: GameState) => GameState): void => {
    this.state = updater(this.state);
    for (const listener of this.listeners) {
      listener();
    }
  };

  reset = (originId: FateOriginId | null = null): void => {
    const prevLlm = this.state.llmConfig;
    const prevAudio = this.state.audioEnabled;
    const next = createInitialGameState(originId);
    next.llmConfig = prevLlm;
    next.audioEnabled = prevAudio;
    this.state = next;
    for (const listener of this.listeners) {
      listener();
    }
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
