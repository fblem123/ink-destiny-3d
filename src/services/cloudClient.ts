import type { ISaveStorageAdapter, LoadSlotResult, SaveSlotResult } from '../core/interfaces';
import { saveStorageRegistry } from '../core/registries';
import type { GameState, NpcDef, ScriptBeatDef, StoryPack } from '../core/types';
import { getStoryPack } from '../stories';

export interface CloudHealthStatus {
  online: boolean;
  runtime: 'cloud-run' | 'node-local' | 'offline';
  firestore: 'firestore' | 'memory' | 'offline';
  aiProvider: 'vertex' | 'gemini-api' | 'local';
  model: string;
}

const OFFLINE_STATUS: CloudHealthStatus = {
  online: false,
  runtime: 'offline',
  firestore: 'offline',
  aiProvider: 'local',
  model: 'local-engine',
};

let cachedHealth: CloudHealthStatus | null = null;

export async function fetchCloudHealth(force = false): Promise<CloudHealthStatus> {
  if (cachedHealth && !force) return cachedHealth;
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    if (!res.ok) {
      cachedHealth = OFFLINE_STATUS;
      return OFFLINE_STATUS;
    }
    const data = (await res.json()) as Partial<CloudHealthStatus> & { ok?: boolean };
    if (!data.ok) {
      cachedHealth = OFFLINE_STATUS;
      return OFFLINE_STATUS;
    }
    cachedHealth = {
      online: true,
      runtime: data.runtime ?? 'node-local',
      firestore: data.firestore ?? 'memory',
      aiProvider: data.aiProvider ?? 'local',
      model: data.model ?? 'gemini-2.5-flash',
    };
    return cachedHealth;
  } catch {
    cachedHealth = OFFLINE_STATUS;
    return OFFLINE_STATUS;
  }
}

export async function requestCloudDialogue(
  npc: NpcDef,
  userInput: string,
  state: GameState,
  pack?: StoryPack
) {
  const health = await fetchCloudHealth();
  if (!health.online || health.aiProvider === 'local') return null;

  const activePack = pack ?? getStoryPack(state.storyPackId);
  const npcState = state.npcs[npc.id];
  const discoveredClues = state.discoveredClues
    .map((id) => activePack.clues.find((c) => c.id === id)?.name)
    .filter((x): x is string => Boolean(x));

  try {
    const res = await fetch('/api/dialogue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        npcName: npc.name,
        npcTitle: npc.title,
        roleTag: npc.roleTag,
        publicBio: npc.publicBio,
        hiddenSecret: npc.hiddenSecret,
        trust: npcState?.trust ?? 50,
        suspicion: npcState?.suspicion ?? 50,
        divergence: state.divergence,
        discoveredClues,
        userInput,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      fallback?: boolean;
      result?: {
        reply: string;
        innerThought: string;
        trustDelta: number;
        suspicionDelta: number;
        divergenceDelta: number;
        marksContradiction: boolean;
      };
    };
    if (data.fallback || !data.result) return null;
    return data.result;
  } catch {
    return null;
  }
}

export async function requestCloudRewrite(beat: ScriptBeatDef, userDraft: string, state: GameState) {
  const health = await fetchCloudHealth();
  if (!health.online || health.aiProvider === 'local') return null;

  try {
    const res = await fetch('/api/rewrite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        actTitle: beat.actTitle,
        originalText: beat.originalText,
        userDraft,
        divergence: state.divergence,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      fallback?: boolean;
      result?: {
        rewrittenScript: string;
        tag: string;
        sceneFeedback: string;
      };
    };
    if (data.fallback || !data.result) return null;
    return data.result;
  } catch {
    return null;
  }
}

function sanitizeStateForPersistence(state: GameState): GameState {
  return {
    ...state,
    activeClueModalId: null,
    activeNpcId: null,
    settingsModalOpen: false,
    fateModalOpen: false,
    snapshotModalOpen: false,
    llmConfig: { ...state.llmConfig, apiKey: '' },
  };
}

export const cloudSaveAdapter: ISaveStorageAdapter = {
  id: 'cloud',
  label: 'Google Cloud Run / Firestore 云端档',
  async save(slotId: string, state: GameState, pack: StoryPack): Promise<SaveSlotResult> {
    try {
      const sanitized = sanitizeStateForPersistence(state);
      const res = await fetch(`/api/saves/${encodeURIComponent(slotId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slotId,
          bookTitle: pack.bookTitle,
          originId: state.originId,
          divergence: state.divergence,
          canonPressure: state.canonPressure,
          mindReadStatus: state.mindRead.status,
          payloadJson: JSON.stringify(sanitized),
        }),
      });
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      const data = (await res.json()) as { backend: string; savedAt: string };
      return { ok: true, backend: data.backend, savedAt: data.savedAt };
    } catch {
      return { ok: false, error: '当前处于纯离线前端模式，已可改用本地存档或连接 Cloud Run 同步。' };
    }
  },
  async load(slotId: string): Promise<LoadSlotResult> {
    try {
      const res = await fetch(`/api/saves/${encodeURIComponent(slotId)}`, { cache: 'no-store' });
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      const data = (await res.json()) as {
        backend: string;
        doc: { payloadJson: string; updatedAt: string } | null;
      };
      if (!data.doc) return { ok: false, error: '该云端档位暂无存档记录' };
      const parsed = JSON.parse(data.doc.payloadJson) as GameState;
      return { ok: true, state: parsed, backend: data.backend, updatedAt: data.doc.updatedAt };
    } catch {
      return { ok: false, error: '无法连接云端存档服务' };
    }
  },
};

export const localStorageSaveAdapter: ISaveStorageAdapter = {
  id: 'local',
  label: '浏览器本地离线档',
  async save(slotId: string, state: GameState): Promise<SaveSlotResult> {
    try {
      const key = `ink-destiny-save:${slotId}`;
      const savedAt = new Date().toISOString();
      localStorage.setItem(key, JSON.stringify({ savedAt, state: sanitizeStateForPersistence(state) }));
      return { ok: true, backend: 'localStorage', savedAt };
    } catch {
      return { ok: false, error: '浏览器本地存储不可用' };
    }
  },
  async load(slotId: string): Promise<LoadSlotResult> {
    try {
      const raw = localStorage.getItem(`ink-destiny-save:${slotId}`);
      if (!raw) return { ok: false, error: '本地该档位尚无存档' };
      const parsed = JSON.parse(raw) as { savedAt: string; state: GameState };
      return { ok: true, state: parsed.state, backend: 'localStorage', updatedAt: parsed.savedAt };
    } catch {
      return { ok: false, error: '读取本地存档失败' };
    }
  },
};

saveStorageRegistry.register(cloudSaveAdapter);
saveStorageRegistry.register(localStorageSaveAdapter);

export async function saveGameToCloud(slotId: string, state: GameState): Promise<SaveSlotResult> {
  const pack = getStoryPack(state.storyPackId);
  const cloudRes = await cloudSaveAdapter.save(slotId, state, pack);
  // Mirror to localStorage seamlessly so offline recovery always works too
  await localStorageSaveAdapter.save(slotId, state, pack);
  return cloudRes;
}

export async function loadGameFromCloud(slotId: string): Promise<LoadSlotResult> {
  return cloudSaveAdapter.load(slotId);
}
