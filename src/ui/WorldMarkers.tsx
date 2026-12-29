import { useEffect, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { eventBus } from '../core/eventBus';
import { useGameState } from '../core/gameStore';
import type { NpcId, ProjectedMarker } from '../core/types';
import { storyEngine } from '../engine/storyEngine';

export function WorldMarkers() {
  const [markers, setMarkers] = useState<ProjectedMarker[]>([]);
  const state = useGameState();

  useEffect(() => {
    return eventBus.on('scene:markersUpdated', ({ markers: next }) => {
      setMarkers(next);
    });
  }, []);

  if (!state.started || state.endingId) return null;

  return (
    <div className="world-markers-layer">
      {markers.map((m) => {
        if (!m.visible) return null;

        if (m.kind === 'npc') {
          return (
            <div
              key={m.id}
              className="marker-anchor"
              style={{
                left: `${m.x}%`,
                top: `${m.y}%`,
                zIndex: m.isFocused ? 14 : 11,
              }}
            >
              {/* Floating Mind-Read 3D Thought Bubble — ONLY appears when unlocked & active */}
              {m.thought && (
                <div className="thought-bubble-3d">
                  <span style={{ color: '#67e8f9', fontStyle: 'normal', fontWeight: 600, marginRight: 4 }}>
                    心声:
                  </span>
                  “{m.thought}”
                </div>
              )}

              <button
                type="button"
                className="npc-tag-pill"
                onClick={() => storyEngine.openNpcDialogue(m.id as NpcId)}
              >
                <span className="npc-dot" style={{ background: m.accentColor, boxShadow: `0 0 8px ${m.accentColor}` }} />
                <span className="serif" style={{ fontSize: 12.5, fontWeight: 700, color: '#fff4dd' }}>
                  {m.label}
                </span>
                <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{m.sublabel}</span>
              </button>
            </div>
          );
        }

        return (
          <div
            key={m.id}
            className="marker-anchor"
            style={{
              left: `${m.x}%`,
              top: `${m.y}%`,
              zIndex: 10,
            }}
          >
            <button
              type="button"
              className={`clue-tag-pill ${m.collected ? 'collected' : ''}`}
              onClick={() => storyEngine.inspectClue(m.id)}
            >
              {m.collected ? <Check size={11} /> : <Sparkles size={11} style={{ color: m.accentColor }} />}
              <span>{m.label}</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
