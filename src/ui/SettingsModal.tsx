import { useEffect, useState } from 'react';
import { Cloud, CloudDownload, CloudUpload, Cpu, RotateCcw, X } from 'lucide-react';
import { useGameState } from '../core/gameStore';
import { storyEngine } from '../engine/storyEngine';
import {
  fetchCloudHealth,
  loadGameFromCloud,
  saveGameToCloud,
  type CloudHealthStatus,
} from '../services/cloudClient';

export function SettingsModal() {
  const state = useGameState();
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
    const res = await saveGameToCloud(slotId.trim() || 'default-slot', state);
    setCloudBusy(false);
    if (res.ok) {
      setCloudMsg(`已同步至云端（${res.backend === 'firestore' ? 'Google Cloud Firestore' : 'Cloud Run 内存档'} · 档位 ${slotId}）`);
    } else {
      setCloudMsg(res.error || '云端保存失败');
    }
  };

  const handleCloudLoad = async () => {
    setCloudBusy(true);
    setCloudMsg(null);
    const res = await loadGameFromCloud(slotId.trim() || 'default-slot');
    setCloudBusy(false);
    if (res.ok && res.state) {
      storyEngine.restoreCloudState(res.state);
    } else {
      setCloudMsg(res.error || '云端读取失败');
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => storyEngine.setSettingsModalOpen(false)}>
      <div
        className="modal-card glass-panel-strong"
        style={{ maxWidth: 560 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 className="serif" style={{ fontSize: 20, color: '#fff4dd', fontWeight: 700 }}>
            设置、Google Cloud 云端存档与 AI 演绎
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

        {/* Cloud Run + Firestore + Vertex AI Status & Cloud Save */}
        <div
          style={{
            marginTop: 14,
            padding: '13px 15px',
            borderRadius: 12,
            background: 'rgba(14, 24, 38, 0.84)',
            border: '1px solid rgba(110, 231, 183, 0.28)',
            display: 'flex',
            flexDirection: 'column',
            gap: 9,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: '#6ee7b7', fontSize: 13.5, fontWeight: 600 }}>
              <Cloud size={15} />
              Google Cloud 全栈云端服务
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

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              type="text"
              className="ink-input"
              style={{ flex: 1, minWidth: 140 }}
              placeholder="云端档位名（如 player-1）"
              value={slotId}
              onChange={(e) => setSlotId(e.target.value)}
            />
            <button type="button" className="btn-ghost" disabled={cloudBusy} onClick={handleCloudSave}>
              <CloudUpload size={13} />
              <span>云端存档</span>
            </button>
            <button type="button" className="btn-ghost" disabled={cloudBusy} onClick={handleCloudLoad}>
              <CloudDownload size={13} />
              <span>云端读档</span>
            </button>
          </div>
          {cloudMsg && <div style={{ fontSize: 11.5, color: '#a7f3d0' }}>{cloudMsg}</div>}
        </div>

        {/* Controls Guide */}
        <div
          style={{
            marginTop: 12,
            padding: '11px 14px',
            borderRadius: 12,
            background: 'rgba(17, 22, 34, 0.8)',
            border: '1px solid rgba(218, 184, 122, 0.18)',
            fontSize: 12,
            lineHeight: 1.7,
            color: '#d6cebf',
          }}
        >
          <div className="serif" style={{ color: 'var(--gold)', fontSize: 13.5, marginBottom: 3, fontWeight: 600 }}>
            3D 水榭漫游操作说明
          </div>
          <div>• <strong>WASD / 方向键</strong> 或 <strong>点击石板地面</strong>：自由漫步；<strong>V 键</strong> 切换第一/三人称</div>
          <div>• <strong>拖拽环视</strong> · <strong>点击人物/发光物</strong> 触发电影运镜对话与搜证</div>
        </div>

        {/* Optional Custom LLM API Override */}
        <div
          style={{
            marginTop: 12,
            padding: '13px 15px',
            borderRadius: 12,
            background: 'rgba(17, 22, 34, 0.8)',
            border: '1px solid rgba(103, 232, 249, 0.24)',
            display: 'flex',
            flexDirection: 'column',
            gap: 9,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: '#a5f3fc', fontSize: 13, fontWeight: 600 }}>
              <Cpu size={15} />
              自定义大模型 API 覆盖（云端默认直连 Vertex AI / Gemini）
            </div>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
              />
              <span>手动覆盖</span>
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
            placeholder="API Key"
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
