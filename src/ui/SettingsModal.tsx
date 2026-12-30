import { useEffect, useState, useSyncExternalStore } from 'react';
import { Box, Cloud, CloudDownload, CloudUpload, Cpu, HardDrive, Layers, RotateCcw, X } from 'lucide-react';
import { useActiveStoryPack, useGameState } from '../core/gameStore';
import { narrativeProviderRegistry, sceneThemeRegistry, storyPackRegistry } from '../core/registries';
import { storyEngine } from '../engine/storyEngine';
import { renderEngineHost } from '../scene3d/unityWebGLBridge';
import {
  fetchCloudHealth,
  loadGameFromCloud,
  localStorageSaveAdapter,
  saveGameToCloud,
  type CloudHealthStatus,
} from '../services/cloudClient';

export function SettingsModal() {
  const state = useGameState();
  const pack = useActiveStoryPack();
  const engineStatus = useSyncExternalStore(
    renderEngineHost.subscribe,
    renderEngineHost.getStatus,
    renderEngineHost.getStatus
  );
  const [draft, setDraft] = useState(state.llmConfig);
  const [cloudHealth, setCloudHealth] = useState<CloudHealthStatus | null>(null);
  const [slotId, setSlotId] = useState('default-slot');
  const [cloudMsg, setCloudMsg] = useState<string | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);

  useEffect(() => {
    if (!state.settingsModalOpen) return;
    setDraft(state.llmConfig);
    setCloudMsg(null);
    fetchCloudHealth(true).then(setCloudHealth);
  }, [state.settingsModalOpen, state.llmConfig]);

  if (!state.settingsModalOpen) return null;

  const handleSave = () => {
    storyEngine.updateLlmConfig(draft);
    storyEngine.setSettingsModalOpen(false);
  };

  const handleCloudSave = async () => {
    setCloudBusy(true);
    setCloudMsg(null);
    const id = slotId.trim() || 'default-slot';
    const res = await saveGameToCloud(id, state);
    setCloudBusy(false);
    if (res.ok) {
      setCloudMsg(`已同步至云端与本地（${res.backend === 'firestore' ? 'Google Cloud Firestore' : 'Cloud Run 内存档'} · 档位 ${id}）`);
    } else {
      setCloudMsg(`云端未连接，已自动保存至浏览器本地档位「${id}」。`);
    }
  };

  const handleCloudLoad = async () => {
    setCloudBusy(true);
    setCloudMsg(null);
    const id = slotId.trim() || 'default-slot';
    const res = await loadGameFromCloud(id);
    setCloudBusy(false);
    if (res.ok && res.state) {
      storyEngine.restoreCloudState(res.state);
    } else {
      setCloudMsg(res.error || '云端读取失败');
    }
  };

  const handleLocalLoad = async () => {
    setCloudBusy(true);
    setCloudMsg(null);
    const id = slotId.trim() || 'default-slot';
    const res = await localStorageSaveAdapter.load(id);
    setCloudBusy(false);
    if (res.ok && res.state) {
      storyEngine.restoreCloudState(res.state);
    } else {
      setCloudMsg(res.error || '本地读取失败');
    }
  };

  const providers = narrativeProviderRegistry.getOrdered();
  const themes = sceneThemeRegistry.list();
  const packs = storyPackRegistry.list();

  return (
    <div className="modal-backdrop" onClick={() => storyEngine.setSettingsModalOpen(false)}>
      <div
        className="modal-card glass-panel-strong ornate-frame"
        style={{ maxWidth: 590 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 className="serif" style={{ fontSize: 20, color: '#fff4dd', fontWeight: 700 }}>
            设置、存档与可扩展内核接口
          </h3>
          <button
            type="button"
            className="btn-ghost"
            style={{ padding: '5px 8px' }}
            onClick={() => storyEngine.setSettingsModalOpen(false)}
          >
            <X size={15} />
          </button>
        </div>

        {/* Cloud + Local Dual Save Section */}
        <div
          style={{
            marginTop: 14,
            padding: '13px 15px',
            borderRadius: 12,
            background: 'rgba(13, 23, 35, 0.84)',
            border: '1px solid rgba(110, 231, 183, 0.26)',
            display: 'flex',
            flexDirection: 'column',
            gap: 9,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: '#6ee7b7', fontSize: 13.5, fontWeight: 600 }}>
              <Cloud size={15} />
              双模存档（Cloud Run 云端 + 浏览器离线）
            </div>
            <span
              className="pill-badge"
              style={{
                background: cloudHealth?.online ? 'rgba(16, 185, 129, 0.2)' : 'rgba(148, 163, 184, 0.16)',
                color: cloudHealth?.online ? '#6ee7b7' : '#cbd5e1',
              }}
            >
              {cloudHealth?.online
                ? `${cloudHealth.runtime === 'cloud-run' ? 'Cloud Run 在线' : '本地全栈在线'} · ${
                    cloudHealth.firestore === 'firestore' ? 'Firestore' : '内存档'
                  } · AI:${cloudHealth.aiProvider}`
                : '纯前端离线模式'}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              type="text"
              className="ink-input"
              style={{ flex: 1, minWidth: 130 }}
              placeholder="档位名（如 player-1）"
              value={slotId}
              onChange={(e) => setSlotId(e.target.value)}
            />
            <button type="button" className="btn-ghost" disabled={cloudBusy} onClick={handleCloudSave}>
              <CloudUpload size={13} />
              <span>保存进度</span>
            </button>
            <button type="button" className="btn-ghost" disabled={cloudBusy} onClick={handleCloudLoad}>
              <CloudDownload size={13} />
              <span>云端读档</span>
            </button>
            <button type="button" className="btn-ghost" disabled={cloudBusy} onClick={handleLocalLoad}>
              <HardDrive size={13} />
              <span>本地读档</span>
            </button>
          </div>
          {cloudMsg && <div style={{ fontSize: 11.5, color: '#a7f3d0' }}>{cloudMsg}</div>}
        </div>

        {/* Real-Time 2D/3D Render Engine & Unity WebGL Bridge */}
        <div
          style={{
            marginTop: 12,
            padding: '12px 14px',
            borderRadius: 12,
            background: 'rgba(14, 24, 36, 0.84)',
            border: '1px solid rgba(94, 234, 212, 0.24)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#5eead4', fontSize: 13, fontWeight: 600 }}>
              <Box size={14} />
              实时 2D/3D 交互引擎（Unity 2022.3 LTS URP 双端桥接）
            </div>
            <span
              className="pill-badge"
              style={{
                background: engineStatus.activeEngine === 'unity-webgl' ? 'rgba(94,234,212,0.18)' : 'rgba(235,200,131,0.16)',
                color: engineStatus.activeEngine === 'unity-webgl' ? '#5eead4' : 'var(--gold)',
              }}
            >
              当前：{engineStatus.activeEngine === 'unity-webgl' ? 'Unity WebGL (URP 14)' : 'Three.js 轻量模式'} · 协议 v{engineStatus.protocolVersion}
            </span>
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            {engineStatus.statusMessage}
          </div>
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-ghost"
              style={engineStatus.activeEngine === 'unity-webgl' ? { borderColor: '#5eead4', color: '#5eead4' } : undefined}
              onClick={() => void renderEngineHost.switchEngine('unity-webgl')}
            >
              切换至 Unity WebGL 引擎
            </button>
            <button
              type="button"
              className="btn-ghost"
              style={engineStatus.activeEngine === 'three' ? { borderColor: 'var(--gold)', color: 'var(--gold)' } : undefined}
              onClick={() => void renderEngineHost.switchEngine('three')}
            >
              切换至内置 Three.js 引擎
            </button>
          </div>
        </div>

        {/* Registered Extensible Architecture Modules */}
        <div
          style={{
            marginTop: 12,
            padding: '11px 14px',
            borderRadius: 12,
            background: 'rgba(16, 21, 33, 0.82)',
            border: '1px solid rgba(218, 184, 122, 0.18)',
            fontSize: 11.8,
            lineHeight: 1.68,
            color: '#d6cebf',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--gold)', fontSize: 13, marginBottom: 4, fontWeight: 600 }}>
            <Layers size={14} />
            已装载可扩展架构注册表
          </div>
          <div>• <strong>剧本包 (`StoryPackRegistry`)</strong>：已载入 {packs.length} 卷（当前：{pack.bookTitle}）</div>
          <div>• <strong>3D 场景主题 (`SceneThemeRegistry`)</strong>：{themes.map((t) => `${t.label}(${t.themeId})`).join('、')}</div>
          <div>• <strong>叙事适配链 (`NarrativeProviderRegistry`)</strong>：{providers.map((p) => p.id).join(' → ')}</div>
        </div>

        {/* Optional Custom LLM API Override */}
        <div
          style={{
            marginTop: 12,
            padding: '13px 15px',
            borderRadius: 12,
            background: 'rgba(16, 21, 33, 0.82)',
            border: '1px solid rgba(94, 234, 212, 0.24)',
            display: 'flex',
            flexDirection: 'column',
            gap: 9,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: '#99f6e4', fontSize: 13, fontWeight: 600 }}>
              <Cpu size={15} />
              自定义大模型 API 适配（优先级高于云端与本地引擎）
            </div>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
              />
              <span>启用</span>
            </label>
          </div>

          <input
            type="text"
            className="ink-input"
            placeholder="API Endpoint（如 https://api.openai.com/v1/chat/completions）"
            value={draft.endpoint}
            onChange={(e) => setDraft({ ...draft, endpoint: e.target.value })}
            disabled={!draft.enabled}
          />
          <input
            type="text"
            className="ink-input"
            placeholder="模型名称（如 gpt-4o-mini / gemini-2.5-flash）"
            value={draft.model}
            onChange={(e) => setDraft({ ...draft, model: e.target.value })}
            disabled={!draft.enabled}
          />
          <input
            type="password"
            className="ink-input"
            placeholder="API Key（仅保存在当前会话内存，绝不上传）"
            value={draft.apiKey}
            onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
            disabled={!draft.enabled}
          />
        </div>

        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              storyEngine.setSettingsModalOpen(false);
              storyEngine.restartToTitle();
            }}
          >
            <RotateCcw size={13} />
            <span>重置本局 / 重选命格</span>
          </button>

          <button type="button" className="btn-gold" onClick={handleSave}>
            保存设置
          </button>
        </div>
      </div>
    </div>
  );
}
