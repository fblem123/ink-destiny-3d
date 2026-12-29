import { Eye, Sparkles, X } from 'lucide-react';
import { useGameState } from '../core/gameStore';
import { storyEngine } from '../engine/storyEngine';

export function MindUnlockToast() {
  const state = useGameState();
  if (!state.mindRead.justUnlockedBanner || state.activeClueModalId) return null;

  return (
    <div className="mind-unlock-toast">
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', gap: 12 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: 'rgba(34, 211, 238, 0.22)',
              border: '1px solid rgba(103, 232, 249, 0.65)',
              display: 'grid',
              placeItems: 'center',
              color: '#67e8f9',
              flexShrink: 0,
            }}
          >
            <Eye size={20} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#67e8f9', fontSize: 12, fontWeight: 600 }}>
              <Sparkles size={13} />
              剧情金手指觉醒
            </div>
            <div className="serif" style={{ fontSize: 18, color: '#ecfeff', fontWeight: 700, marginTop: 2 }}>
              「心声洞察 · 读心术」已解锁！
            </div>
            <p style={{ fontSize: 12.5, lineHeight: 1.6, color: '#cffafe', marginTop: 5 }}>
              {state.mindRead.unlockReason} 现在你可以在 3D 水榭中看见角色头顶飘浮的真实心声，并在对话中解锁专属【心声诛心】反杀选项！
            </p>
          </div>
        </div>
        <button
          type="button"
          className="btn-ghost"
          style={{ padding: '4px 7px' }}
          onClick={() => storyEngine.dismissMindUnlockBanner()}
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
