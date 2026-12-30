import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Compass, Navigation, Sparkles } from 'lucide-react';
import { useActiveStoryPack, useGameState } from '../core/gameStore';
import { storyEngine } from '../engine/storyEngine';

/**
 * Low-occlusion bottom-left narrative feed + collapsible 3D spatial compass.
 * Lets players orient effortlessly across the moonlit pavilion without cluttering the viewport.
 */
export function SceneGuideBar() {
  const state = useGameState();
  const pack = useActiveStoryPack();
  const [compassOpen, setCompassOpen] = useState(false);

  if (!state.started || state.endingId || state.activeNpcId) return null;

  return (
    <div className="bottom-left-dock">
      <div className="mini-feed glass-panel">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--gold)' }}>
            <Sparkles size={12} />
            <span>穿书动态</span>
          </div>
          <button
            type="button"
            onClick={() => setCompassOpen((v) => !v)}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--gold-soft)',
              fontSize: 11,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
            }}
          >
            <Navigation size={11} />
            <span>水榭寻踪</span>
            {compassOpen ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
          </button>
        </div>

        <div style={{ color: '#f1e9d9' }}>{state.eventLog[0]}</div>
        {state.eventLog[1] && (
          <div style={{ color: 'var(--text-muted)', fontSize: 11, marginTop: 4 }}>{state.eventLog[1]}</div>
        )}
      </div>

      {compassOpen && (
        <div className="compass-bar glass-panel">
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>点击快速走近人物或查验线索：</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {pack.npcs.map((npc) => (
              <button
                key={npc.id}
                type="button"
                className="compass-chip"
                onClick={() => storyEngine.openNpcDialogue(npc.id)}
              >
                <span className="npc-dot" style={{ background: npc.accentColor }} />
                <span>{npc.name}</span>
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {pack.clues.map((clue) => {
              const found = state.discoveredClues.includes(clue.id);
              return (
                <button
                  key={clue.id}
                  type="button"
                  className={`compass-chip ${found ? 'done' : ''}`}
                  onClick={() => {
                    storyEngine.navigateToPosition(clue.position);
                    storyEngine.inspectClue(clue.id);
                  }}
                >
                  {found ? <Check size={10} /> : <Sparkles size={10} style={{ color: clue.color }} />}
                  <span>{clue.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="controls-chip glass-panel">
        <Compass size={12} style={{ color: 'var(--gold-soft)' }} />
        <span>
          <span className="kbd">WASD</span> / 点击地面行走
        </span>
        <span>
          <span className="kbd">V</span> 切视角
        </span>
        <span>拖拽环视 · 点人物/发光物互动</span>
      </div>
    </div>
  );
}
