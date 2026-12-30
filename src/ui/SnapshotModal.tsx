import { useState } from 'react';
import { BookmarkPlus, History, RotateCcw, Trash2, X } from 'lucide-react';
import { useGameState } from '../core/gameStore';
import { storyEngine } from '../engine/storyEngine';

/**
 * Immutable Timeline Snapshot & Branch Rewind Modal ("墨卷回溯台").
 * Implements GameStore's snapshot architecture so players can branch freely
 * before rewrites and explore all 5 endings without repeating early exploration.
 */
export function SnapshotModal() {
  const state = useGameState();
  const [label, setLabel] = useState('');

  if (!state.snapshotModalOpen) return null;

  const handleCapture = () => {
    storyEngine.saveManualSnapshot(label);
    setLabel('');
  };

  return (
    <div className="modal-backdrop" onClick={() => storyEngine.setSnapshotModalOpen(false)}>
      <div
        className="modal-card glass-panel-strong ornate-frame"
        style={{ maxWidth: 560 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <History size={18} style={{ color: 'var(--gold)' }} />
            <h3 className="serif" style={{ fontSize: 20, color: '#fff4dd', fontWeight: 700 }}>
              墨卷回溯台 · 命运快照
            </h3>
          </div>
          <button
            type="button"
            className="btn-ghost"
            style={{ padding: '5px 8px' }}
            onClick={() => storyEngine.setSnapshotModalOpen(false)}
          >
            <X size={15} />
          </button>
        </div>

        <p style={{ marginTop: 8, fontSize: 12.5, lineHeight: 1.65, color: 'var(--text-muted)' }}>
          每次动用朱砂笔改写剧本前，系统会自动留存一份不可变回溯快照；你也可在此手动留影，随时退回关键节点尝试截然不同的分支结局。
        </p>

        {/* Manual Snapshot Input */}
        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <input
            type="text"
            className="ink-input"
            placeholder={`快照备注（可选，如：查齐证物准备掀桌）`}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
          <button type="button" className="btn-gold" style={{ flexShrink: 0 }} onClick={handleCapture}>
            <BookmarkPlus size={14} />
            <span>留存此刻</span>
          </button>
        </div>

        {/* Snapshots List */}
        <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 9 }}>
          {state.snapshots.length === 0 ? (
            <div
              style={{
                padding: '18px 14px',
                borderRadius: 12,
                background: 'rgba(16, 22, 34, 0.72)',
                border: '1px dashed rgba(218, 184, 122, 0.22)',
                fontSize: 12.5,
                color: 'var(--text-muted)',
                textAlign: 'center',
              }}
            >
              尚无回溯快照，点击上方「留存此刻」或改写任意一幕即可生成节点。
            </div>
          ) : (
            state.snapshots.map((snap) => (
              <div
                key={snap.id}
                style={{
                  padding: '11px 13px',
                  borderRadius: 12,
                  background: 'rgba(17, 23, 35, 0.82)',
                  border: '1px solid rgba(218, 184, 122, 0.22)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div>
                  <div className="serif" style={{ fontSize: 14, color: '#fff2d8', fontWeight: 600 }}>
                    {snap.label}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>
                    第 {snap.actNumber} 幕 · 偏离度 {snap.divergence}% · 已改写 {snap.rewrittenCount} 幕 ·{' '}
                    {new Date(snap.createdAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  <button
                    type="button"
                    className="btn-gold"
                    style={{ padding: '6px 11px', fontSize: 12 }}
                    onClick={() => storyEngine.rewindToSnapshot(snap.id)}
                  >
                    <RotateCcw size={12} />
                    <span>回溯</span>
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: '6px 8px' }}
                    onClick={() => storyEngine.deleteSnapshot(snap.id)}
                    title="删除快照"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
