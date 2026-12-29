import { CheckCircle2, Circle, Eye, Lock, Sparkles, X } from 'lucide-react';
import { useGameState } from '../core/gameStore';
import { getMindReadRoadmap } from '../engine/mindReadSystem';
import { storyEngine } from '../engine/storyEngine';
import { PHOENIX_BANQUET_STORY } from '../stories/phoenixBanquet';

export function FateTalentModal() {
  const state = useGameState();
  if (!state.fateModalOpen) return null;

  const origin = PHOENIX_BANQUET_STORY.origins.find((o) => o.id === state.originId);
  const roadmap = getMindReadRoadmap(state);
  const unlocked = state.mindRead.status === 'unlocked';

  return (
    <div className="modal-backdrop" onClick={() => storyEngine.setFateModalOpen(false)}>
      <div
        className="modal-card glass-panel-strong"
        style={{ maxWidth: 560, borderColor: unlocked ? 'rgba(103,232,249,0.52)' : undefined }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              {unlocked ? (
                <span className="pill-badge" style={{ background: 'rgba(14,116,144,0.35)', color: '#a5f3fc', border: '1px solid rgba(103,232,249,0.55)' }}>
                  <Eye size={11} />
                  心声洞察已解锁
                </span>
              ) : (
                <span className="pill-badge" style={{ background: 'rgba(148,163,184,0.16)', color: '#cbd5e1', border: '1px solid rgba(148,163,184,0.32)' }}>
                  <Lock size={11} />
                  读心能力尚未解锁
                </span>
              )}
              {origin && (
                <span className="pill-badge" style={{ background: `${origin.accentColor}20`, color: origin.accentColor }}>
                  当前命格：{origin.name}
                </span>
              )}
            </div>
            <h3 className="serif" style={{ fontSize: 21, color: '#fff5df', fontWeight: 700 }}>
              命格与「心声洞察（读心术）」机制
            </h3>
          </div>
          <button
            type="button"
            className="btn-ghost"
            style={{ padding: '5px 8px' }}
            onClick={() => storyEngine.setFateModalOpen(false)}
          >
            <X size={15} />
          </button>
        </div>

        <p style={{ marginTop: 12, fontSize: 13, lineHeight: 1.7, color: '#d5cdbf' }}>
          {roadmap.explanation}
        </p>

        <div
          style={{
            marginTop: 14,
            padding: '14px 16px',
            borderRadius: 14,
            background: 'rgba(15, 20, 32, 0.84)',
            border: '1px solid rgba(218, 184, 122, 0.22)',
          }}
        >
          <div className="serif" style={{ fontSize: 14.5, color: 'var(--gold)', marginBottom: 10, fontWeight: 600 }}>
            {roadmap.routeTitle}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {roadmap.steps.map((step, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 13 }}>
                {step.done ? (
                  <CheckCircle2 size={16} style={{ color: '#6ee7b7', flexShrink: 0 }} />
                ) : (
                  <Circle size={16} style={{ color: 'var(--text-dim)', flexShrink: 0 }} />
                )}
                <span style={{ color: step.done ? '#d1fae5' : '#cfc7b8', textDecoration: step.done ? 'none' : 'none' }}>
                  {step.label}
                </span>
              </div>
            ))}
          </div>

          {unlocked && state.mindRead.unlockReason && (
            <div
              style={{
                marginTop: 12,
                padding: '9px 11px',
                borderRadius: 10,
                background: 'rgba(14, 116, 144, 0.22)',
                border: '1px solid rgba(103, 232, 249, 0.42)',
                color: '#cffafe',
                fontSize: 12.5,
                lineHeight: 1.55,
              }}
            >
              <Sparkles size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />
              {state.mindRead.unlockReason}
            </div>
          )}
        </div>

        <div style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              storyEngine.setFateModalOpen(false);
              storyEngine.restartToTitle();
            }}
          >
            重选入书命格
          </button>

          {unlocked ? (
            <button
              type="button"
              className="btn-gold"
              onClick={() => {
                if (!state.mindRead.enabled) storyEngine.toggleMindReadVision();
                storyEngine.setFateModalOpen(false);
              }}
            >
              <Eye size={14} />
              <span>{state.mindRead.enabled ? '心声洞察已开启' : '立即开启心声透视'}</span>
            </button>
          ) : (
            <button type="button" className="btn-gold" onClick={() => storyEngine.setFateModalOpen(false)}>
              返回水榭继续探索
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
