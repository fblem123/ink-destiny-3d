import type { GameState, NpcDef, ScriptBeatDef } from '../core/types';
import { PHOENIX_BANQUET_STORY } from '../stories/phoenixBanquet';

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

export async function requestCloudDialogue(npc: NpcDef, userInput: string, state: GameState) {
  const health = await fetchCloudHealth();
  if (!health.online || health.aiProvider === 'local') return null;

  const npcState = state.npcs[npc.id];
  const discoveredClues = state.discoveredClues
    .map((id) => PHOENIX_BANQUET_STORY.clues.find((c) => c.id === id)?.name)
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
        trust: npcState.trust,
        suspicion: npcState.suspicion,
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

export async function saveGameToCloud(
  slotId: string,
  state: GameState
): Promise<{ ok: boolean; backend?: string; savedAt?: string; error?: string }> {
  try {
    // Strip sensitive custom API key before persisting to cloud
    const sanitized = {
      ...state,
      activeClueModalId: null,
      activeNpcId: null,
      settingsModalOpen: false,
      fateModalOpen: false,
      llmConfig: { ...state.llmConfig, apiKey: '' },
    };
    const res = await fetch(`/api/saves/${encodeURIComponent(slotId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slotId,
        bookTitle: PHOENIX_BANQUET_STORY.bookTitle,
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
    return { ok: false, error: '当前处于纯离线前端模式，启动 Cloud Run 服务端后即可云端同步。' };
  }
}

export async function loadGameFromCloud(
  slotId: string
): Promise<{ ok: boolean; state?: GameState; backend?: string; updatedAt?: string; error?: string }> {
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
}
