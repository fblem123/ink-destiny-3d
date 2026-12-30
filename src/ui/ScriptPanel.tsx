import { useState } from 'react';
import { BookOpen, CheckCircle2, Feather, Flame, History, Lock, Sparkles, X } from 'lucide-react';
import { useActiveStoryPack, useGameState } from '../core/gameStore';
import { storyEngine } from '../engine/storyEngine';

export function ScriptPanel() {
  const state = useGameState();
  const pack = useActiveStoryPack();
  const [editingBeatId, setEditingBeatId] = useState<string | null>(null);
  const [customDraft, setCustomDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!state.started || state.endingId) return null;

  const rewrittenCount = Object.values(state.beats).filter((b) => b.rewritten).length;

  if (!state.scriptPanelOpen) {
    return (
      <button
        id="btn-script-tab"
        type="button"
        className="script-toggle-tab glass-panel"
        onClick={() => storyEngine.setScriptPanelOpen(true)}
      >
        <Feather size={14} />
        <span>原著剧本残卷</span>
      </button>
    );
  }

  const handleCustomSubmit = async (beatId: string) => {
    if (!customDraft.trim() || submitting) return;
    setSubmitting(true);
    try {
      await storyEngine.applyCustomRewrite(beatId, customDraft);
      setCustomDraft('');
      setEditingBeatId(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <aside className="script-drawer glass-panel-strong ornate-frame">
      {/* Header */}
      <div
        style={{
          padding: '14px 16px',
          borderBottom: '1px solid rgba(218, 184, 122, 0.18)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BookOpen size={16} style={{ color: 'var(--gold)' }} />
            <h2 className="serif" style={{ fontSize: 16.5, color: '#fff4dd', fontWeight: 700, letterSpacing: '0.06em' }}>
              原著剧本残卷 · 朱砂改命台
            </h2>
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>
            剩余朱砂执笔：<strong style={{ color: '#fda4af' }}>{state.rewritePower} 次</strong> · 已改写 {rewrittenCount}/{pack.beats.length} 幕
          </div>
        </div>
        <button
          id="btn-close-script"
          type="button"
          className="btn-ghost"
          style={{ padding: '5px 8px' }}
          onClick={() => storyEngine.setScriptPanelOpen(false)}
        >
          <X size={15} />
        </button>
      </div>

      {/* Beats Scroll List */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '13px 15px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {pack.beats.map((beat) => {
          const bState = state.beats[beat.id] ?? { id: beat.id, revealedRedacted: false, rewritten: false };
          const hasEnoughClues = state.discoveredClues.length >= beat.minCluesToRewrite;
          const canRewrite = beat.rewritable && hasEnoughClues && state.rewritePower > 0;
          const isEditing = editingBeatId === beat.id;

          return (
            <div key={beat.id} className={`script-beat-card ${bState.rewritten ? 'rewritten' : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div>
                  <span className="serif" style={{ fontSize: 14.5, fontWeight: 700, color: '#fae6be' }}>
                    {beat.actTitle}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 8 }}>{beat.timeLabel}</span>
                </div>
                {bState.rewritten ? (
                  <span className="pill-badge" style={{ background: 'rgba(235,200,131,0.18)', color: 'var(--gold)', border: '1px solid rgba(235,200,131,0.48)' }}>
                    <CheckCircle2 size={11} />
                    已改写 · {bState.rewriteTag}
                  </span>
                ) : (
                  <span className="pill-badge" style={{ background: 'rgba(217,83,79,0.16)', color: '#fca5a5' }}>
                    原著宿命
                  </span>
                )}
              </div>

              {/* Original Canon Paragraph */}
              <p
                className={bState.rewritten ? 'script-original-struck' : ''}
                style={{ fontSize: 12.5, lineHeight: 1.66, color: bState.rewritten ? undefined : '#dcd3c2' }}
              >
                {beat.originalText}
              </p>

              {/* Redacted / Fog Spoiler Layer */}
              {bState.revealedRedacted ? (
                <div className="script-revealed-box">
                  <Sparkles size={11} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                  {beat.redactedText}
                </div>
              ) : (
                <div className="script-fog-box">
                  <Lock size={11} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                  【原著墨雾未显】在 3D 场景中搜集相关线索即可驱散此段隐藏剧透。
                </div>
              )}

              {/* Rewritten Text Box */}
              {bState.rewritten && bState.rewrittenText && (
                <div className="script-rewritten-box">
                  <div style={{ fontSize: 11, color: 'var(--gold)', marginBottom: 3, fontWeight: 600 }}>
                    ✦ 朱砂改写后新剧本（{bState.rewriteTitle}）
                  </div>
                  {bState.rewrittenText}
                </div>
              )}

              {/* Rewrite Trigger */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 2, gap: 8 }}>
                {!hasEnoughClues ? (
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    需在 3D 场景查验至少 {beat.minCluesToRewrite} 件线索方可执笔（当前 {state.discoveredClues.length}）
                  </span>
                ) : (
                  <span style={{ fontSize: 11, color: '#9ee8c7' }}>
                    {bState.rewritten ? '可再次覆写（改写前自动保存回溯点）' : '线索已备，改写前将自动留存回溯快照'}
                  </span>
                )}

                <button
                  type="button"
                  className={isEditing ? 'btn-ghost' : 'btn-crimson'}
                  style={{ padding: '5px 11px', fontSize: 11.5 }}
                  disabled={!canRewrite}
                  onClick={() => setEditingBeatId(isEditing ? null : beat.id)}
                >
                  <Feather size={12} />
                  <span>{isEditing ? '收起执笔' : bState.rewritten ? '重新改写' : '执笔改写'}</span>
                </button>
              </div>

              {/* Expanded Rewrite Presets + Free Authoring */}
              {isEditing && canRewrite && (
                <div
                  style={{
                    marginTop: 4,
                    padding: 11,
                    borderRadius: 11,
                    background: 'rgba(10, 14, 22, 0.88)',
                    border: '1px solid rgba(217, 83, 79, 0.36)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ fontSize: 11.5, color: '#fca5a5', fontWeight: 600 }}>
                    方式一 · 选用短剧高能反转模板：
                  </div>
                  {beat.presetRewrites.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        storyEngine.applyPresetRewrite(beat.id, preset);
                        setEditingBeatId(null);
                      }}
                      style={{
                        textAlign: 'left',
                        padding: '8px 10px',
                        borderRadius: 9,
                        border: '1px solid rgba(235, 200, 131, 0.24)',
                        background: 'rgba(26, 31, 45, 0.86)',
                        color: 'var(--text-main)',
                        cursor: 'pointer',
                        transition: 'border-color 0.16s ease',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                        <strong className="serif" style={{ fontSize: 13, color: 'var(--gold)' }}>
                          {preset.title}
                        </strong>
                        <span className="pill-badge" style={{ background: 'rgba(217,83,79,0.2)', color: '#fecaca' }}>
                          {preset.tag}
                        </span>
                      </div>
                      <div style={{ fontSize: 11.5, color: '#cbc3b4', lineHeight: 1.5 }}>{preset.description}</div>
                    </button>
                  ))}

                  <div style={{ fontSize: 11.5, color: 'var(--gold)', fontWeight: 600, marginTop: 4 }}>
                    方式二 · 自由手写全新剧本（高自由度）：
                  </div>
                  <textarea
                    rows={3}
                    className="ink-input"
                    style={{ resize: 'vertical', lineHeight: 1.55 }}
                    placeholder="亲手写下你想改写的剧情！例如：“我当众掀翻茶案并宣布退婚，联合陆沉舟生擒三皇子暗桩，把毒酒反灌林婉柔”"
                    value={customDraft}
                    onChange={(e) => setCustomDraft(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-gold"
                    disabled={!customDraft.trim() || submitting}
                    onClick={() => handleCustomSubmit(beat.id)}
                  >
                    <Flame size={14} />
                    <span>{submitting ? '朱砂落笔中...' : '落笔定局 · 改写后续剧本'}</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer: Snapshot Quick Link + Settle Ending */}
      <div
        style={{
          padding: '12px 15px',
          borderTop: '1px solid rgba(218, 184, 122, 0.18)',
          background: 'rgba(8, 12, 19, 0.8)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>
            {rewrittenCount === 0
              ? '尚未改写剧本（直接结算易受原著反噬）'
              : `已改写 ${rewrittenCount} 幕 · 可随时定稿揭晓结局`}
          </span>
          <button
            type="button"
            onClick={() => storyEngine.setSnapshotModalOpen(true)}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--gold-soft)',
              fontSize: 11.5,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <History size={12} />
            <span>回溯点 ({state.snapshots.length})</span>
          </button>
        </div>
        <button id="btn-finalize-ending" type="button" className="btn-gold" style={{ width: '100%' }} onClick={() => storyEngine.finalizeEnding()}>
          <Sparkles size={15} />
          <span>定稿收束 · 揭晓你的穿书结局</span>
        </button>
      </div>
    </aside>
  );
}
