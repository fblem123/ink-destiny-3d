import { useEffect, useState } from 'react';
import { Check, Eye, Sparkles } from 'lucide-react';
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

  // Prevent overlapping 3D Mind-Read bubbles: show bubbles on closest 2 NPCs (or focused NPC)
  // and stagger vertically if two visible NPC bubbles sit too close on screen.
  const visibleNpcIdsWithThought = new Set<string>();
  const thoughtCandidates = markers
    .filter((m) => m.kind === 'npc' && m.visible && Boolean(m.thought))
    .sort((a, b) => (a.isFocused ? -1 : b.isFocused ? 1 : a.distance - b.distance));

  const placedBubbles: { x: number; y: number }[] = [];
  const bubbleLift = new Map<string, number>();

  for (const cand of thoughtCandidates) {
    if (visibleNpcIdsWithThought.size >= 2 && !cand.isFocused) continue;
    let lift = 0;
    for (const prev of placedBubbles) {
      if (Math.abs(cand.x - prev.x) < 18 && Math.abs(cand.y - prev.y) < 14) {
        lift = 54;
      }
    }
    visibleNpcIdsWithThought.add(cand.id);
    placedBubbles.push({ x: cand.x, y: cand.y - lift * 0.12 });
    if (lift > 0) bubbleLift.set(cand.id, lift);
  }

  return (
    <div className="world-markers-layer">
      {markers.map((m) => {
        if (!m.visible) return null;
        const depthScale = Math.max(0.84, Math.min(1.04, 1.12 - m.distance * 0.015));

        if (m.kind === 'npc') {
          const showThought = Boolean(m.thought) && visibleNpcIdsWithThought.has(m.id);
          const extraLift = bubbleLift.get(m.id) ?? 0;
          return (
            <div
              key={m.id}
              className="marker-anchor"
              style={{
                left: `${m.x}%`,
                top: `${m.y}%`,
                zIndex: m.isFocused ? 14 : showThought ? 12 : 11,
                transform: `translate(-50%, -100%) scale(${depthScale.toFixed(3)})`,
              }}
            >
              {/* Floating 3D Mind-Read Thought Cloud — strictly gated & de-overlapped */}
              {showThought && (
                <div
                  className="thought-bubble-3d"
                  style={{
                    maxWidth: 215,
                    fontSize: 11,
                    marginBottom: extraLift ? extraLift : 0,
                  }}
                >
                  <span
                    style={{
                      color: '#5eead4',
                      fontStyle: 'normal',
                      fontWeight: 600,
                      marginRight: 5,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                    }}
                  >
                    <Eye size={10} />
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
              transform: `translate(-50%, -100%) scale(${depthScale.toFixed(3)})`,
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
