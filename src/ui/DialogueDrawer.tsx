import { useEffect, useRef, useState } from 'react';
import { Eye, Lock, Send, Sparkles, X } from 'lucide-react';
import { useActiveStoryPack, useGameState } from '../core/gameStore';
import { storyEngine } from '../engine/storyEngine';

export function DialogueDrawer() {
  const state = useGameState();
  const pack = useActiveStoryPack();
  const [freeInput, setFreeInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const npcId = state.activeNpcId;
  const npc = pack.npcs.find((n) => n.id === npcId);
  const npcState = npcId ? state.npcs[npcId] : null;
  const turns = npcId ? state.conversations[npcId] ?? [] : [];

  const mindReadActive = state.mindRead.status === 'unlocked' && state.mindRead.enabled;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [turns.length, npcId]);

  if (!npcId || !npc || !npcState) return null;

  const availableClues = pack.clues.filter((c) => state.discoveredClues.includes(c.id));

  const handleSendFree = async () => {
    if (!freeInput.trim() || sending) return;
    const text = freeInput;
    setFreeInput('');
    setSending(true);
    try {
      await storyEngine.sendFreeDialogue(npcId, text);
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="dialogue-drawer glass-panel-strong ornate-frame">
      {/* Header with Portrait Seal & Dual Micro-Bars */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '11px 16px',
          borderBottom: '1px solid rgba(218, 184, 122, 0.16)',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 11, flexWrap: 'wrap' }}>
          <div
            className="serif"
            style={{
              width: 38,
              height: 38,
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              background: `${npc.avatarColor}cc`,
              border: `1.5px solid ${npc.accentColor}`,
              color: '#fff',
              fontSize: 16,
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {npc.name[0]}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="serif" style={{ fontSize: 16, fontWeight: 700, color: '#fff6e0' }}>
                {npc.name}
              </span>
              <span style={{ fontSize: 11.5, color: npc.accentColor }}>{npc.title}</span>
              <span className="pill-badge" style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--text-muted)' }}>
                {npc.roleTag}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 11, color: 'var(--text-muted)', marginTop: 4, flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                好感
                <span style={{ width: 46, height: 4, borderRadius: 99, background: 'rgba(255,255,255,0.09)', overflow: 'hidden', display: 'inline-block' }}>
                  <span style={{ display: 'block', width: `${npcState.trust}%`, height: '100%', background: '#6ee7b7' }} />
                </span>
                <strong style={{ color: '#6ee7b7' }}>{npcState.trust}</strong>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                戒心
                <span style={{ width: 46, height: 4, borderRadius: 99, background: 'rgba(255,255,255,0.09)', overflow: 'hidden', display: 'inline-block' }}>
                  <span style={{ display: 'block', width: `${npcState.suspicion}%`, height: '100%', background: '#f87171' }} />
                </span>
                <strong style={{ color: '#fda4af' }}>{npcState.suspicion}</strong>
              </span>
              <span
                style={{
                  color: mindReadActive ? '#5eead4' : 'var(--text-dim)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                {mindReadActive ? <Eye size={11} /> : <Lock size={11} />}
                {mindReadActive
                  ? '心声洞察生效中'
                  : state.mindRead.status === 'unlocked'
                    ? '心声已暂停'
                    : '读心未解锁（仅闻表面言辞）'}
              </span>
            </div>
          </div>
        </div>

        <button
          id="btn-close-dialogue"
          type="button"
          className="btn-ghost"
          style={{ padding: '5px 10px' }}
          onClick={() => storyEngine.closeNpcDialogue()}
        >
          <X size={14} />
          <span>离开对话</span>
        </button>
      </div>

      {/* Transcript */}
      <div
        ref={scrollRef}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '12px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          minHeight: 108,
        }}
      >
        {turns.map((turn) => {
          const isPlayer = turn.speaker === 'player';
          return (
            <div
              key={turn.id}
              style={{
                alignSelf: isPlayer ? 'flex-end' : 'flex-start',
                maxWidth: '88%',
                padding: '9px 13px',
                borderRadius: isPlayer ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                background: isPlayer
                  ? 'linear-gradient(135deg, rgba(206, 162, 82, 0.2), rgba(138, 92, 36, 0.26))'
                  : 'rgba(22, 28, 41, 0.84)',
                border: isPlayer
                  ? '1px solid rgba(235, 200, 131, 0.34)'
                  : '1px solid rgba(255, 255, 255, 0.08)',
              }}
            >
              <div style={{ fontSize: 11, color: isPlayer ? 'var(--gold)' : npc.accentColor, marginBottom: 3, fontWeight: 600 }}>
                {turn.speakerName}
                {turn.clueUsedName && (
                  <span style={{ marginLeft: 8, color: '#fde68a', fontWeight: 400 }}>
                    · 出示线索【{turn.clueUsedName}】
                  </span>
                )}
              </div>
              <div style={{ fontSize: 13.5, lineHeight: 1.68, color: '#f5efe2' }}>{turn.text}</div>

              {/* Inner Thought — Strictly gated by plot-unlocked Mind-Reading */}
              {!isPlayer && turn.innerThought && (
                mindReadActive ? (
                  <div className="mind-thought-card">
                    <span style={{ color: '#5eead4', fontStyle: 'normal', fontWeight: 700, marginRight: 6 }}>
                      【内心心声】
                    </span>
                    “{turn.innerThought}”
                  </div>
                ) : (
                  <button
                    type="button"
                    className="mind-locked-whisper"
                    style={{ width: '100%', cursor: 'pointer', textAlign: 'left' }}
                    onClick={() => storyEngine.setFateModalOpen(true)}
                  >
                    <Lock size={11} />
                    <span>
                      {state.mindRead.status === 'unlocked'
                        ? '内心想法已隐藏（点击顶栏「读心」开关可重新透视）'
                        : '你隐约觉得对方另有心思，但尚未解锁「心声洞察」（点击查看觉醒条件）'}
                    </span>
                  </button>
                )
              )}
            </div>
          );
        })}
      </div>

      {/* Action Area: Curated Strategic Choices + Clue Confrontation + Free Input */}
      <div
        style={{
          padding: '10px 16px 13px',
          borderTop: '1px solid rgba(218, 184, 122, 0.16)',
          background: 'rgba(8, 12, 19, 0.74)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {npc.dialogueOptions
            .filter((opt) => !opt.requiresMindRead || mindReadActive)
            .map((opt) => {
              const used = npcState.usedOptionIds.includes(opt.id);
              const isMindChoice = Boolean(opt.requiresMindRead);
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={used}
                  onClick={() => storyEngine.selectDialogueOption(npcId, opt)}
                  style={{
                    textAlign: 'left',
                    padding: '6px 11px',
                    borderRadius: 9,
                    fontSize: 12,
                    cursor: used ? 'default' : 'pointer',
                    opacity: used ? 0.42 : 1,
                    border: isMindChoice
                      ? '1px solid rgba(94, 234, 212, 0.58)'
                      : '1px solid rgba(218, 184, 122, 0.26)',
                    background: isMindChoice
                      ? 'linear-gradient(135deg, rgba(13, 86, 102, 0.42), rgba(15, 118, 110, 0.34))'
                      : 'rgba(22, 28, 42, 0.86)',
                    color: isMindChoice ? '#d8fffa' : '#efe6d4',
                    transition: 'all 0.16s ease',
                  }}
                >
                  {isMindChoice && <Sparkles size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />}
                  {opt.label}
                </button>
              );
            })}
        </div>

        {availableClues.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11, color: 'var(--gold-soft)' }}>出示线索对质：</span>
            {availableClues.map((clue) => {
              const shown = npcState.presentedClueIds.includes(clue.id);
              return (
                <button
                  key={clue.id}
                  type="button"
                  className="btn-ghost"
                  style={{
                    padding: '3px 9px',
                    fontSize: 11,
                    opacity: shown ? 0.55 : 1,
                    borderColor: `${clue.color}66`,
                    color: clue.color,
                  }}
                  onClick={() => storyEngine.presentClueToNpc(npcId, clue.id)}
                >
                  {clue.name}
                  {shown ? ' (已出示)' : ''}
                </button>
              );
            })}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendFree();
          }}
          style={{ display: 'flex', gap: 8 }}
        >
          <input
            id="dialogue-free-input"
            type="text"
            className="ink-input"
            placeholder={`自由输入你想对${npc.name}说的话或动作（如：“我已知晓酒茶合毒，你想如何收场？”）`}
            value={freeInput}
            onChange={(e) => setFreeInput(e.target.value)}
            disabled={sending}
          />
          <button type="submit" className="btn-gold" disabled={!freeInput.trim() || sending} style={{ flexShrink: 0 }}>
            <Send size={13} />
            <span>{sending ? '演绎中...' : '自由发言'}</span>
          </button>
        </form>
      </div>
    </section>
  );
}
