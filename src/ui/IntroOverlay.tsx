import { useState } from 'react';
import { BookOpen, Eye, Feather, Sparkles } from 'lucide-react';
import type { FateOriginId } from '../core/types';
import { storyEngine } from '../engine/storyEngine';
import { PHOENIX_BANQUET_STORY } from '../stories/phoenixBanquet';

export function IntroOverlay() {
  const [selectedOrigin, setSelectedOrigin] = useState<FateOriginId>('lingxi');

  return (
    <div className="intro-overlay">
      <div className="intro-container glass-panel-strong">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <span className="pill-badge" style={{ background: 'rgba(184, 50, 50, 0.25)', border: '1px solid rgba(224,93,93,0.45)', color: '#fecaca' }}>
                3D 轻量化沉浸穿书体验
              </span>
              <span className="pill-badge" style={{ background: 'rgba(235, 200, 131, 0.14)', border: '1px solid rgba(235,200,131,0.35)', color: '#f4d597' }}>
                首发短剧卷 · {PHOENIX_BANQUET_STORY.bookTitle}
              </span>
            </div>
            <h1 className="serif" style={{ fontSize: 'clamp(26px, 3.6vw, 38px)', letterSpacing: '0.1em', color: '#fdf5e2', fontWeight: 700 }}>
              墨命 · 穿书改命录
            </h1>
            <p style={{ marginTop: 8, fontSize: 13.5, lineHeight: 1.7, color: '#cfc7b8', maxWidth: 740 }}>
              {PHOENIX_BANQUET_STORY.synopsis}
            </p>
          </div>
          <div style={{ textAlign: 'right', minWidth: 160 }}>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>当前穿书身份</div>
            <div className="serif" style={{ fontSize: 20, color: 'var(--gold)', fontWeight: 600, marginTop: 2 }}>
              {PHOENIX_BANQUET_STORY.protagonistName}
            </div>
            <div style={{ fontSize: 11.5, color: '#d4a5a5', marginTop: 2 }}>
              {PHOENIX_BANQUET_STORY.protagonistRole}
            </div>
          </div>
        </div>

        <div style={{ borderTop: '1px solid rgba(218, 184, 122, 0.16)', paddingTop: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <div className="serif" style={{ fontSize: 15, color: 'var(--gold)', letterSpacing: '0.06em' }}>
              抉择你的「入书命格」（不同命格决定是否解锁读心能力与破局风格）
            </div>
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              提示：所有玩家开局均未觉醒读心，需按剧情条件触发
            </span>
          </div>

          <div className="origin-grid">
            {PHOENIX_BANQUET_STORY.origins.map((origin) => {
              const active = selectedOrigin === origin.id;
              const Icon = origin.id === 'lingxi' ? Eye : origin.id === 'prophet' ? BookOpen : Feather;
              return (
                <button
                  key={origin.id}
                  type="button"
                  className={`origin-card ${active ? 'selected' : ''}`}
                  onClick={() => setSelectedOrigin(origin.id)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: 9,
                          display: 'grid',
                          placeItems: 'center',
                          background: `${origin.accentColor}22`,
                          border: `1px solid ${origin.accentColor}66`,
                          color: origin.accentColor,
                        }}
                      >
                        <Icon size={16} />
                      </span>
                      <div>
                        <div className="serif" style={{ fontSize: 16, fontWeight: 700, color: '#fff5df' }}>
                          {origin.name}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{origin.subtitle}</div>
                      </div>
                    </div>
                    <span
                      className="pill-badge"
                      style={{
                        background: `${origin.accentColor}1c`,
                        border: `1px solid ${origin.accentColor}52`,
                        color: origin.accentColor,
                      }}
                    >
                      {origin.badge}
                    </span>
                  </div>

                  <p style={{ fontSize: 12.5, lineHeight: 1.6, color: '#d7cfc0', marginTop: 2 }}>
                    {origin.description}
                  </p>

                  <div
                    style={{
                      marginTop: 'auto',
                      paddingTop: 8,
                      borderTop: '1px solid rgba(255,255,255,0.07)',
                      fontSize: 11.5,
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

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, paddingTop: 4 }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            <span>• <strong style={{ color: '#e8dfc9' }}>WASD / 点击地面</strong> 漫游 3D 水榭</span>
            <span>• <strong style={{ color: '#e8dfc9' }}>点击人物/发光物</strong> 自由对话与搜证</span>
            <span>• <strong style={{ color: '#e8dfc9' }}>右侧卷轴</strong> 朱砂执笔改写后续剧本</span>
          </div>

          <button
            type="button"
            className="btn-gold"
            style={{ padding: '11px 28px', fontSize: 14.5 }}
            onClick={() => storyEngine.startWithOrigin(selectedOrigin)}
          >
            <Sparkles size={16} />
            提笔入书 · 踏入水榭夜宴
          </button>
        </div>
      </div>
    </div>
  );
}
