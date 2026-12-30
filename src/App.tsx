import { useEffect, useRef } from 'react';
import { eventBus } from './core/eventBus';
import { gameStore, useGameState } from './core/gameStore';
import { storyEngine } from './engine/storyEngine';
import { renderEngineHost } from './scene3d/unityWebGLBridge';
import { ClueModal } from './ui/ClueModal';
import { DialogueDrawer } from './ui/DialogueDrawer';
import { EndingModal } from './ui/EndingModal';
import { FateTalentModal } from './ui/FateTalentModal';
import { IntroOverlay } from './ui/IntroOverlay';
import { MindUnlockToast } from './ui/MindUnlockToast';
import { SceneGuideBar } from './ui/SceneGuideBar';
import { ScriptPanel } from './ui/ScriptPanel';
import { SettingsModal } from './ui/SettingsModal';
import { SnapshotModal } from './ui/SnapshotModal';
import { TopHud } from './ui/TopHud';
import { WorldMarkers } from './ui/WorldMarkers';

export function App() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const state = useGameState();

  // Mount dual-engine RenderEngineHost (Unity 2022.3 LTS WebGL if exported, else lightweight Three.js)
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    void renderEngineHost.mount(el);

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
        storyEngine.setSnapshotModalOpen(false);
        storyEngine.setSettingsModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyShortcuts);

    return () => {
      window.removeEventListener('keydown', onKeyShortcuts);
      unsubNpc();
      unsubClue();
      renderEngineHost.dispose();
    };
  }, []);

  const mindVisionOn = state.mindRead.status === 'unlocked' && state.mindRead.enabled;

  return (
    <main className="game-root">
      {/* Pluggable 2D/3D Canvas Host (Unity WebGL or Three.js) */}
      <div ref={hostRef} className="scene-canvas-host" />

      {/* Ethereal Cyan-Jade Mind-Reading Edge Vignette (only when unlocked & enabled) */}
      {state.started && mindVisionOn && <div className="mind-aura-vignette" />}

      {/* 3D Projected World Markers & Floating 3D Inner Thoughts */}
      <WorldMarkers />

      {/* Main In-Game Minimalist HUD */}
      {state.started && !state.endingId && (
        <>
          <TopHud />
          <ScriptPanel />
          <MindUnlockToast />
          <SceneGuideBar />
          <DialogueDrawer />
        </>
      )}

      {/* Modals & Overlays */}
      {!state.started && <IntroOverlay />}
      <ClueModal />
      <FateTalentModal />
      <SnapshotModal />
      <SettingsModal />
      <EndingModal />
    </main>
  );
}
