import { BookOpen, Eye, Feather, RotateCcw, Sparkles } from 'lucide-react';
import { useGameState } from '../core/gameStore';
import { storyEngine } from '../engine/storyEngine';
import { PHOENIX_BANQUET_STORY } from '../stories/phoenixBanquet';

const TONE_MAP = {
  gold: { accent: '#ebc883', bg: 'rgba(235, 200, 131, 0.14)' },
  cyan: { accent: '#67e8f9', bg: 'rgba(103, 232, 249, 0.15)' },
  jade: { accent: '#6ee7b7', bg: 'rgba(110, 231, 183, 0.15)' },
  crimson: { accent: '#f87171', bg: 'rgba(248, 113, 113, 0.15)' },
};

export function EndingModal() {
  const state = useGameState();
  if (!state.endingId) return null;

  const ending = PHOENIX_BANQUET_STORY.endings.find((e) => e.id === state.endingId);
  if (!ending) return null;

  const palette = TONE_MAP[ending.tone];
  const origin = PHOENIX_BANQUET_STORY.origins.find((o) => o.id === state.originId);

  return (
    <div className="modal-backdrop">
      <div
        className="modal-card glass-panel-strong"
        style={{ maxWidth: 680, borderColor: `${palette.accent}70` }}
      >
        <div style={{ textAlign: 'center', paddingBottom: 16, borderBottom: '1px solid rgba(218, 184, 122, 0.18)' }}>
          <span
            className="pill-badge"
            style={{
              background: palette.bg,
              border: `1px solid ${palette.accent}66`,
              color: palette.accent,
              marginBottom: 10,
            }}
          >
            <Sparkles size={12} />
            {ending.badge} · {ending.subtitle}
          </span>
          <h2 className="serif" style={{ fontSize: 28, color: '#fff6e2', letterSpacing: '0.1em', fontWeight: 700 }}>
            {ending.title}
          </h2>
          <p style={{ marginTop: 8, fontSize: 13.5, color: palette.accent, lineHeight: 1.65 }}>
            {ending.summary}
          </p>
        </div>

        {/* Epilogue */}
        <div
          className="serif"
          style={{
            marginTop: 16,
            padding: '15px 18px',
            borderRadius: 14,
            background: 'rgba(17, 21, 32, 0.85)',
            borderLeft: `3px solid ${palette.accent}`,
            fontSize: 14,
            lineHeight: 1.9,
            color: '#f1e9d8',
          }}
        >
          {ending.epilogue}
        </div>

        {/* Run Summary Stats */}
        <div
          style={{
            marginTop: 14,
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: 10,
          }}
        >
          <div className="glass-panel" style={{ padding: '10px 12px', borderRadius: 11, textAlign: 'center' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>剧情偏离度</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--gold)', marginTop: 2 }}>{state.divergence}%</div>
          </div>
          <div className="glass-panel" style={{ padding: '10px 12px', borderRadius: 11, textAlign: 'center' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>搜集线索</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#a7f3d0', marginTop: 2 }}>
              {state.discoveredClues.length}/{PHOENIX_BANQUET_STORY.clues.length}
            </div>
          </div>
          <div className="glass-panel" style={{ padding: '10px 12px', borderRadius: 11, textAlign: 'center' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>读心金手指</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: state.mindRead.status === 'unlocked' ? '#67e8f9' : '#94a3b8', marginTop: 5 }}>
              <Eye size={13} style={{ verticalAlign: 'middle', marginRight: 3 }} />
              {state.mindRead.status === 'unlocked' ? '已觉醒' : '未解锁'}
            </div>
          </div>
          <div className="glass-panel" style={{ padding: '10px 12px', borderRadius: 11, textAlign: 'center' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>所选命格</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: origin?.accentColor ?? '#fff', marginTop: 5 }}>
              {origin?.name ?? '—'}
            </div>
          </div>
        </div>

        {/* Rewrite Comparison Scroll */}
        <div style={{ marginTop: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, color: 'var(--gold)', marginBottom: 8, fontWeight: 600 }}>
            <Feather size={14} />
            本局剧本改写批注回顾（原著 vs 你的改写）
          </div>
          {state.rewriteHistory.length === 0 ? (
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', padding: '10px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.03)' }}>
              本局未动用朱砂改写笔，原著剧本几乎按既定轨道推进。
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {state.rewriteHistory.map((rec) => (
                <div
                  key={rec.beatId}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 11,
                    background: 'rgba(22, 26, 38, 0.78)',
                    border: '1px solid rgba(218, 184, 122, 0.22)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <strong className="serif" style={{ fontSize: 13, color: '#fce8be' }}>{rec.actTitle}</strong>
                    <span className="pill-badge" style={{ background: 'rgba(235,200,131,0.18)', color: 'var(--gold)' }}>
                      {rec.isCustom ? '亲笔自定义 · ' : ''}{rec.tag}
                    </span>
                  </div>
                  <div className="script-original-struck" style={{ fontSize: 11.5 }}>{rec.originalText}</div>
                  <div style={{ marginTop: 5, fontSize: 12.5, color: '#fcebc4', lineHeight: 1.55 }}>
                    ✦ {rec.rewrittenText}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ marginTop: 20, display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-gold"
            onClick={() => storyEngine.restartToTitle()}
          >
            <RotateCcw size={14} />
            <span>重开一卷 · 体验不同命格与改写结局</span>
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              // Allow returning to explore the post-ending 3D pavilion
              storyEngine.startWithOrigin(state.originId ?? 'lingxi');
            }}
          >
            <BookOpen size={14} />
            <span>以当前命格快速重玩</span>
          </button>
        </div>
      </div>
    </div>
  );
}
