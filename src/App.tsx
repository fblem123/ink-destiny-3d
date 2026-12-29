import { useEffect, useRef } from 'react';
import { Compass, Sparkles } from 'lucide-react';
import { eventBus } from './core/eventBus';
import { gameStore, useGameState } from './core/gameStore';
import { storyEngine } from './engine/storyEngine';
import { SceneManager } from './scene3d/SceneManager';
import { ClueModal } from './ui/ClueModal';
import { DialogueDrawer } from './ui/DialogueDrawer';
import { EndingModal } from './ui/EndingModal';
import { FateTalentModal } from './ui/FateTalentModal';
import { IntroOverlay } from './ui/IntroOverlay';
import { MindUnlockToast } from './ui/MindUnlockToast';
import { ScriptPanel } from './ui/ScriptPanel';
import { SettingsModal } from './ui/SettingsModal';
import { TopHud } from './ui/TopHud';
import { WorldMarkers } from './ui/WorldMarkers';

export function App() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const state = useGameState();

  // Initialize Three.js SceneManager once and connect Scene -> Engine events
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const sceneManager = new SceneManager(el);
    const unsubNpc = eventBus.on('scene:npcClicked', ({ npcId }) => {
      storyEngine.openNpcDialogue(npcId);
    });
    const unsubClue = eventBus.on('scene:clueClicked', ({ clueId }) => {
      storyEngine.inspectClue(clueId);
    });

    const onKeyShortcuts = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      if (activeEl && ['INPUT', 'TEXTAREA'].includes(activeEl.tagName)) return;
      if (e.code === 'KeyV') {
        const cur = gameStore.getState().cameraMode;
        storyEngine.setCameraMode(cur === 'third' ? 'first' : 'third');
      } else if (e.code === 'Escape') {
        storyEngine.closeNpcDialogue();
        storyEngine.closeClueModal();
        storyEngine.setFateModalOpen(false);
        storyEngine.setSettingsModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyShortcuts);

    return () => {
      window.removeEventListener('keydown', onKeyShortcuts);
      unsubNpc();
      unsubClue();
      sceneManager.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mindVisionOn = state.mindRead.status === 'unlocked' && state.mindRead.enabled;

  return (
    <main className="game-root">
      {/* 3D Lightweight WebGL Canvas */}
      <div ref={hostRef} className="scene-canvas-host" />

      {/* Ethereal Mind-Reading Edge Vignette (only when unlocked & enabled) */}
      {state.started && mindVisionOn && <div className="mind-aura-vignette" />}

      {/* 3D Projected World Markers & Floating 3D Inner Thoughts */}
      <WorldMarkers />

      {/* Main In-Game Minimalist HUD */}
      {state.started && !state.endingId && (
        <>
          <TopHud />
          <ScriptPanel />
          <MindUnlockToast />

          {/* Bottom-Left Compact Narrative Feed & Controls Hint (hidden while dialogue open to keep UI clean) */}
          {!state.activeNpcId && (
            <div className="bottom-left-dock">
              <div className="mini-feed glass-panel">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--gold)', marginBottom: 4 }}>
                  <Sparkles size={12} />
                  <span>穿书动态</span>
                </div>
                <div style={{ color: '#f0e8d7' }}>{state.eventLog[0]}</div>
                {state.eventLog[1] && (
                  <div style={{ color: 'var(--text-muted)', fontSize: 11, marginTop: 4 }}>
                    {state.eventLog[1]}
                  </div>
                )}
              </div>

              <div className="controls-chip glass-panel">
                <Compass size={12} style={{ color: 'var(--gold-soft)' }} />
                <span><span className="kbd">WASD</span> / 点击地面行走</span>
                <span>拖拽环视</span>
                <span>点击人物对话 · 点发光物搜证</span>
              </div>
            </div>
          )}

          <DialogueDrawer />
        </>
      )}

      {/* Modals & Overlays */}
      {!state.started && <IntroOverlay />}
      <ClueModal />
      <FateTalentModal />
      <SettingsModal />
      <EndingModal />
    </main>
  );
}
