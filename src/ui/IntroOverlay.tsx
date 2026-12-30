import { useState } from 'react';
import { BookOpen, Eye, Feather, Layers, Sparkles } from 'lucide-react';
import { useActiveStoryPack } from '../core/gameStore';
import { storyPackRegistry } from '../core/registries';
import type { FateOriginId } from '../core/types';
import { storyEngine } from '../engine/storyEngine';
import { UPCOMING_STORY_SLOTS } from '../stories';

export function IntroOverlay() {
  const pack = useActiveStoryPack();
  const registeredPacks = storyPackRegistry.list();
  const [selectedOrigin, setSelectedOrigin] = useState<FateOriginId>(pack.origins[0]?.id ?? 'lingxi');

  return (
    <div className="intro-overlay">
      <div className="intro-container glass-panel-strong ornate-frame">
        {/* Classical Seal & Title Composition */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 18, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', maxWidth: 700 }}>
            <div
              className="serif"
              style={{
                width: 48,
                height: 68,
                borderRadius: 10,
                background: 'linear-gradient(155deg, #b83232, #761920)',
                border: '1px solid rgba(242, 207, 141, 0.6)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff2d8',
                fontSize: 20,
                fontWeight: 700,
                lineHeight: 1.15,
                boxShadow: '0 8px 22px rgba(148, 28, 34, 0.42)',
                flexShrink: 0,
              }}
            >
              <span>墨</span>
              <span>命</span>
            </div>

            <div>
              <h1
                className="serif"
                style={{
                  fontSize: 'clamp(26px, 3.4vw, 36px)',
                  letterSpacing: '0.14em',
                  color: '#fdf5e2',
                  fontWeight: 700,
                  lineHeight: 1.2,
                }}
              >
                墨命 · 穿书改命录
              </h1>
              <div style={{ fontSize: 12.5, color: 'var(--gold-soft)', marginTop: 4, letterSpacing: '0.06em' }}>
                {pack.bookTitle} · {pack.chapterTitle} · 轻量化 3D 沉浸式剧本改写互动剧
              </div>
              <p style={{ marginTop: 10, fontSize: 13, lineHeight: 1.72, color: '#cfc7b8' }}>
                {pack.synopsis}
              </p>
            </div>
          </div>

          <div
            style={{
              textAlign: 'right',
              minWidth: 168,
              padding: '10px 14px',
              borderRadius: 12,
              background: 'rgba(18, 24, 36, 0.68)',
              border: '1px solid rgba(218, 184, 122, 0.18)',
            }}
          >
            <div style={{ fontSize: 11, color: 'var(--text-muted)', letterSpacing: '0.08em' }}>当前穿书身份</div>
            <div className="serif" style={{ fontSize: 20, color: 'var(--gold)', fontWeight: 700, marginTop: 2 }}>
              {pack.protagonistName}
            </div>
            <div style={{ fontSize: 11.5, color: '#d7a8a8', marginTop: 2 }}>{pack.protagonistRole}</div>
          </div>
        </div>

        {/* Hot-Pluggable Story Pack Shelf (Architecture Showcase) */}
        <div style={{ borderTop: '1px solid rgba(218, 184, 122, 0.14)', paddingTop: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--gold-soft)' }}>
              <Layers size={13} />
              可插拔剧本卷（已预留多题材剧本包与 3D 场景主题接口）
            </span>
            <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>已装载 {registeredPacks.length} 卷</span>
          </div>
          <div className="story-shelf">
            {registeredPacks.map((item) => (
              <div
                key={item.id}
                style={{
                  padding: '9px 12px',
                  borderRadius: 11,
                  background: 'rgba(36, 30, 22, 0.68)',
                  border: '1px solid rgba(235, 200, 131, 0.45)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 3,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span className="serif" style={{ fontSize: 13.5, fontWeight: 700, color: '#fff3d6' }}>
                    {item.bookTitle}
                  </span>
                  <span className="pill-badge" style={{ background: 'rgba(110, 231, 183, 0.16)', color: '#86efac' }}>
                    当前可玩
                  </span>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {item.genre} · {item.chapterTitle}
                </div>
              </div>
            ))}
            {UPCOMING_STORY_SLOTS.map((slot) => (
              <div
                key={slot.id}
                style={{
                  padding: '9px 12px',
                  borderRadius: 11,
                  background: 'rgba(15, 20, 30, 0.52)',
                  border: '1px dashed rgba(218, 184, 122, 0.18)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 3,
                  opacity: 0.72,
                }}
                title={slot.teaser}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span className="serif" style={{ fontSize: 13, fontWeight: 600, color: '#d8d0c0' }}>
                    {slot.bookTitle}
                  </span>
                  <span className="pill-badge" style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--text-muted)' }}>
                    扩展槽位
                  </span>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>{slot.genre}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Origin / Fate Choice */}
        <div style={{ borderTop: '1px solid rgba(218, 184, 122, 0.14)', paddingTop: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 11, flexWrap: 'wrap', gap: 8 }}>
            <div className="serif" style={{ fontSize: 15, color: 'var(--gold)', letterSpacing: '0.06em' }}>
              抉择你的「入书命格」（不同命格决定是否解锁读心能力与破局风格）
            </div>
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              所有玩家开局均未觉醒读心，需按剧情条件触发
            </span>
          </div>

          <div className="origin-grid">
            {pack.origins.map((origin) => {
              const active = selectedOrigin === origin.id;
              const Icon =
                origin.id === pack.mindReadRules.primaryOriginId
                  ? Eye
                  : origin.id === 'prophet'
                    ? BookOpen
                    : Feather;
              return (
                <button
                  key={origin.id}
                  id={`origin-card-${origin.id}`}
                  type="button"
                  className={`origin-card ${active ? 'selected' : ''}`}
                  onClick={() => setSelectedOrigin(origin.id)}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: 9,
                          display: 'grid',
                          placeItems: 'center',
                          background: `${origin.accentColor}1e`,
                          border: `1px solid ${origin.accentColor}58`,
                          color: origin.accentColor,
                          flexShrink: 0,
                        }}
                      >
                        <Icon size={15} />
                      </span>
                      <div className="serif" style={{ fontSize: 16, fontWeight: 700, color: '#fff5df' }}>
                        {origin.name}
                      </div>
                    </div>
                    <span
                      className="pill-badge"
                      style={{
                        background: `${origin.accentColor}18`,
                        border: `1px solid ${origin.accentColor}4a`,
                        color: origin.accentColor,
                      }}
                    >
                      {origin.badge}
                    </span>
                  </div>
                  <div style={{ fontSize: 11.2, color: 'var(--gold-soft)', marginTop: -2 }}>
                    {origin.subtitle}
                  </div>

                  <p style={{ fontSize: 12.2, lineHeight: 1.62, color: '#d7cfc0', marginTop: 2 }}>
                    {origin.description}
                  </p>

                  <div
                    style={{
                      marginTop: 'auto',
                      paddingTop: 8,
                      borderTop: '1px solid rgba(255,255,255,0.07)',
                      fontSize: 11.4,
                      lineHeight: 1.5,
                      color: origin.accentColor,
                    }}
                  >
                    <div>✦ {origin.perkSummary}</div>
                    <div style={{ color: 'var(--text-muted)', marginTop: 3 }}>{origin.mindReadHint}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, paddingTop: 2 }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            <span>• <strong style={{ color: '#e8dfc9' }}>WASD / 点击地面</strong> 漫游月下水榭</span>
            <span>• <strong style={{ color: '#e8dfc9' }}>点击人物/发光物</strong> 对话与搜证</span>
            <span>• <strong style={{ color: '#e8dfc9' }}>右侧卷轴</strong> 朱砂执笔改命 · 支持回溯快照</span>
          </div>

          <button
            id="btn-enter-story"
            type="button"
            className="btn-gold"
            style={{ padding: '11px 28px', fontSize: 14.5 }}
            onClick={() => storyEngine.startWithOrigin(selectedOrigin, pack.id)}
          >
            <Sparkles size={16} />
            提笔入书 · 踏入水榭夜宴
          </button>
        </div>
      </div>
    </div>
  );
}
