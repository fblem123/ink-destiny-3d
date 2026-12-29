import { CheckCircle2, Sparkles, X } from 'lucide-react';
import { useGameState } from '../core/gameStore';
import { storyEngine } from '../engine/storyEngine';
import { PHOENIX_BANQUET_STORY } from '../stories/phoenixBanquet';

export function ClueModal() {
  const state = useGameState();
  const clueId = state.activeClueModalId;
  const clue = PHOENIX_BANQUET_STORY.clues.find((c) => c.id === clueId);

  if (!clueId || !clue) return null;

  return (
    <div className="modal-backdrop" onClick={() => storyEngine.closeClueModal()}>
      <div
        className="modal-card glass-panel-strong"
        style={{ maxWidth: 520, borderColor: `${clue.color}66` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <span
              className="pill-badge"
              style={{
                background: `${clue.color}22`,
                border: `1px solid ${clue.color}66`,
                color: clue.color,
                marginBottom: 8,
              }}
            >
              <CheckCircle2 size={11} />
              已收入证物囊
            </span>
            <h3 className="serif" style={{ fontSize: 22, color: '#fff5df', fontWeight: 700 }}>
              {clue.name}
            </h3>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 3 }}>{clue.subtitle}</div>
          </div>
          <button
            type="button"
            className="btn-ghost"
            style={{ padding: '5px 8px' }}
            onClick={() => storyEngine.closeClueModal()}
          >
            <X size={15} />
          </button>
        </div>

        <p style={{ marginTop: 14, fontSize: 13.5, lineHeight: 1.75, color: '#ece5d7' }}>
          {clue.summary}
        </p>

        <div
          style={{
            marginTop: 12,
            padding: '12px 14px',
            borderRadius: 12,
            background: 'rgba(18, 24, 36, 0.84)',
            border: '1px solid rgba(218, 184, 122, 0.22)',
            fontSize: 13,
            lineHeight: 1.75,
            color: '#dfd5c3',
          }}
        >
          {clue.detail}
        </div>

        <div
          style={{
            marginTop: 12,
            padding: '10px 13px',
            borderRadius: 10,
            background: `${clue.color}16`,
            borderLeft: `3px solid ${clue.color}`,
            fontSize: 12.5,
            color: '#f3f7fa',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Sparkles size={15} style={{ color: clue.color, flexShrink: 0 }} />
          <span>{clue.plotHint}</span>
        </div>

        <div style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
            提示：与角色对话时可直接「出示线索」当场对质
          </span>
          <button type="button" className="btn-gold" onClick={() => storyEngine.closeClueModal()}>
            收起继续探索
          </button>
        </div>
      </div>
    </div>
  );
}
