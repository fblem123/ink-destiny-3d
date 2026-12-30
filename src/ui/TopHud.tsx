import {
  BookOpen,
  Camera,
  Eye,
  EyeOff,
  Feather,
  History,
  Lock,
  Search,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useActiveStoryPack, useGameState } from '../core/gameStore';
import { storyEngine } from '../engine/storyEngine';

export function TopHud() {
  const state = useGameState();
  const pack = useActiveStoryPack();
  const origin = pack.origins.find((o) => o.id === state.originId);
  const rewrittenCount = Object.values(state.beats).filter((b) => b.rewritten).length;
  const totalClues = pack.clues.length;
  const totalBeats = pack.beats.length;

  const mindStatus = state.mindRead.status;
  const mindOn = mindStatus === 'unlocked' && state.mindRead.enabled;

  return (
    <header className="top-hud">
      {/* Brand Seal & Chapter */}
      <div className="hud-brand glass-panel">
        <div className="brand-seal">墨</div>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <span className="serif" style={{ fontSize: 14.5, fontWeight: 700, color: '#fff3d6', letterSpacing: '0.06em' }}>
              {pack.bookTitle}
            </span>
            {origin && (
              <button
                type="button"
                className="pill-badge"
                style={{
                  background: `${origin.accentColor}1a`,
                  border: `1px solid ${origin.accentColor}50`,
                  color: origin.accentColor,
                  cursor: 'pointer',
                }}
                onClick={() => storyEngine.setFateModalOpen(true)}
                title="查看命格与读心解锁条件"
              >
                {origin.name}
              </button>
            )}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
            {pack.chapterTitle} · 扮演：{pack.protagonistName}
          </div>
        </div>
      </div>

      {/* Minimalist Narrative Telemetry */}
      <div className="hud-meters glass-panel">
        <div className="meter-item" title="剧情偏离原著的程度，越高越容易打破炮灰死局">
          <div className="meter-head">
            <span>剧情偏离</span>
            <strong style={{ color: 'var(--gold)' }}>{state.divergence}%</strong>
          </div>
          <div className="meter-track">
            <div className="meter-fill-gold" style={{ width: `${state.divergence}%` }} />
          </div>
        </div>

        <div className="meter-item" title="原著天道修正力，通过搜证与改写可大幅削弱它">
          <div className="meter-head">
            <span>天道修正</span>
            <strong style={{ color: '#fca5a5' }}>{state.canonPressure}%</strong>
          </div>
          <div className="meter-track">
            <div className="meter-fill-crimson" style={{ width: `${state.canonPressure}%` }} />
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 11, paddingLeft: 8, borderLeft: '1px solid rgba(255,255,255,0.09)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#f3d79b' }} title="已发现线索数">
            <Search size={13} />
            <span>
              {state.discoveredClues.length}/{totalClues}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#fda4af' }} title="剩余朱砂执笔次数">
            <Feather size={13} />
            <span>{state.rewritePower}</span>
          </div>
        </div>
      </div>

      {/* Right Lightweight Controls */}
      <div className="hud-actions">
        <button
          id="btn-mind-read"
          type="button"
          className={`btn-ghost ${mindOn ? 'active-mind' : mindStatus === 'locked' ? 'locked-mind' : ''}`}
          onClick={() => storyEngine.toggleMindReadVision()}
          title={
            mindStatus === 'unlocked'
              ? '切换 3D 空间与对话读心显隐'
              : '读心术尚未觉醒，点击查看剧情解锁条件'
          }
        >
          {mindStatus === 'unlocked' ? (
            mindOn ? <Eye size={14} /> : <EyeOff size={14} />
          ) : mindStatus === 'resonating' ? (
            <Sparkles size={14} style={{ color: '#5eead4' }} />
          ) : (
            <Lock size={13} />
          )}
          <span>
            {mindStatus === 'unlocked'
              ? mindOn
                ? '读心·开启'
                : '读心·暂停'
              : mindStatus === 'resonating'
                ? '灵犀感应'
                : '读心未解锁'}
          </span>
        </button>

        <button
          id="btn-camera-mode"
          type="button"
          className="btn-ghost"
          onClick={() => storyEngine.setCameraMode(state.cameraMode === 'third' ? 'first' : 'third')}
          title="快捷键 V：切换第一人称沉浸 / 第三人称漫游"
        >
          <Camera size={14} />
          <span>{state.cameraMode === 'third' ? '第三人称' : '第一人称'}</span>
        </button>

        <button
          id="btn-snapshots"
          type="button"
          className="btn-ghost"
          onClick={() => storyEngine.setSnapshotModalOpen(true)}
          title="墨卷回溯快照：随时保存或回到改写前节点"
        >
          <History size={14} />
          <span>回溯 ({state.snapshots.length})</span>
        </button>

        <button
          id="btn-script-panel"
          type="button"
          className="btn-ghost"
          style={
            state.scriptPanelOpen
              ? { borderColor: 'var(--gold)', color: 'var(--gold)', background: 'rgba(235,200,131,0.16)' }
              : undefined
          }
          onClick={() => storyEngine.setScriptPanelOpen(!state.scriptPanelOpen)}
        >
          <BookOpen size={14} />
          <span>残卷 ({rewrittenCount}/{totalBeats})</span>
        </button>

        <button
          id="btn-audio-toggle"
          type="button"
          className="btn-ghost"
          style={{ padding: '6px 9px' }}
          onClick={() => storyEngine.toggleAudio()}
          title={state.audioEnabled ? '关闭古风五声音效' : '开启古风五声音效'}
        >
          {state.audioEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
        </button>

        <button
          id="btn-settings"
          type="button"
          className="btn-ghost"
          style={{ padding: '6px 9px' }}
          onClick={() => storyEngine.setSettingsModalOpen(true)}
          title="云端存档、扩展接口与大模型 API 设置"
        >
          <Settings size={14} />
        </button>
      </div>
    </header>
  );
}
