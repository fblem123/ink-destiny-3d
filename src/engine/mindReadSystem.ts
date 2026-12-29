import type { GameState, MindReadState } from '../core/types';
import { PHOENIX_BANQUET_STORY } from '../stories/phoenixBanquet';

export interface MindReadEvalResult {
  nextMindRead: MindReadState;
  justUnlocked: boolean;
  justResonated: boolean;
  logMessage?: string;
}

/**
 * Evaluates whether the player has satisfied the plot-gated unlock conditions
 * for Mind-Reading ("心声洞察 / 读心术").
 *
 * Design Rule:
 * - NOT all players get Mind-Reading automatically.
 * - Origin 'lingxi' (灵犀执念): unlocks once player inspects 'clue_jade' AND spots a dialogue contradiction.
 * - Origin 'prophet' / 'defier': stays LOCKED in normal flow, preserving distinct playstyles!
 *   Only unlocks via a rare hidden breakthrough ("破妄裂缝"): inspecting jade + >=3 key clues + divergence >= 55.
 */
export function evaluateMindReadProgression(state: GameState): MindReadEvalResult {
  const cur = state.mindRead;
  if (cur.status === 'unlocked') {
    return { nextMindRead: cur, justUnlocked: false, justResonated: false };
  }

  const inspectedJade = cur.inspectedJade || state.discoveredClues.includes('clue_jade');
  const sawContradiction = cur.sawContradiction;

  const keyClueIds = PHOENIX_BANQUET_STORY.clues.filter((c) => c.keyClue).map((c) => c.id);
  const foundKeyCount = keyClueIds.filter((id) => state.discoveredClues.includes(id)).length;

  // Path 1: Primary Mind-Read Route ('lingxi')
  if (state.originId === 'lingxi') {
    if (inspectedJade && sawContradiction) {
      return {
        nextMindRead: {
          status: 'unlocked',
          enabled: true,
          unlockReason: '【灵犀觉醒】你以裂纹灵犀玉佩为引，当面识破书中人物言行破绽，打通「心声洞察」！',
          inspectedJade,
          sawContradiction,
          justUnlockedBanner: true,
        },
        justUnlocked: true,
        justResonated: false,
        logMessage: '【金手指觉醒】裂纹灵犀玉佩金芒一闪——你解锁了「心声洞察（读心术）」，现在可看见书中人物的真实内心想法！',
      };
    }

    if ((inspectedJade || sawContradiction) && cur.status === 'locked') {
      return {
        nextMindRead: {
          ...cur,
          status: 'resonating',
          inspectedJade,
          sawContradiction,
        },
        justUnlocked: false,
        justResonated: true,
        logMessage: inspectedJade
          ? '【灵犀初鸣】灵犀玉佩微微发烫——再去对话中戳破一次人物谎言或破绽，即可唤醒读心之力！'
          : '【灵犀初鸣】你捕捉到角色言行矛盾，脑中隐现异音——去石桥灯旁寻得「裂纹灵犀玉佩」即可彻底觉醒读心！',
      };
    }

    return {
      nextMindRead: { ...cur, inspectedJade, sawContradiction },
      justUnlocked: false,
      justResonated: false,
    };
  }

  // Path 2: Non-MindRead Origins ('prophet' / 'defier') — locked by default, rare secret breakthrough
  if (inspectedJade && foundKeyCount >= 3 && state.divergence >= 55) {
    return {
      nextMindRead: {
        status: 'unlocked',
        enabled: true,
        unlockReason: '【破妄奇遇】你虽未选灵犀命格，却凭借 3+ 核心铁证与超高剧情偏离度撕开原著裂缝，意外觉醒「心声洞察」！',
        inspectedJade,
        sawContradiction,
        justUnlockedBanner: true,
      },
      justUnlocked: true,
      justResonated: false,
      logMessage: '【隐藏奇遇觉醒】原著世界因剧烈偏离出现裂缝，你手中的灵犀玉佩共鸣震碎迷障——意外解锁「心声洞察」！',
    };
  }

  return {
    nextMindRead: { ...cur, inspectedJade, sawContradiction },
    justUnlocked: false,
    justResonated: false,
  };
}

export interface MindReadRoadmap {
  routeTitle: string;
  isPrimaryMindRoute: boolean;
  steps: { label: string; done: boolean }[];
  explanation: string;
}

export function getMindReadRoadmap(state: GameState): MindReadRoadmap {
  const keyClueIds = PHOENIX_BANQUET_STORY.clues.filter((c) => c.keyClue).map((c) => c.id);
  const foundKeyCount = keyClueIds.filter((id) => state.discoveredClues.includes(id)).length;
  const inspectedJade = state.mindRead.inspectedJade || state.discoveredClues.includes('clue_jade');

  if (state.originId === 'lingxi') {
    return {
      routeTitle: '灵犀执念 · 读心主线觉醒条件',
      isPrimaryMindRoute: true,
      steps: [
        { label: '拾取并查验石桥畔的「裂纹灵犀玉佩」', done: inspectedJade },
        { label: '在对话中识破林婉柔或春桃的言行破绽', done: state.mindRead.sawContradiction },
      ],
      explanation: '完成后即刻解锁「心声洞察」，可在 3D 场景与对话中看见人物表里不一的内心想法（支持随时开关）。',
    };
  }

  return {
    routeTitle:
      state.originId === 'prophet'
        ? '残卷先知 · 无读心默认路线（隐藏奇遇可破妄）'
        : '执笔逆命 · 无读心硬核路线（隐藏奇遇可破妄）',
    isPrimaryMindRoute: false,
    steps: [
      { label: '拾取石桥畔「裂纹灵犀玉佩」', done: inspectedJade },
      { label: `收集至少 3 件核心铁证（当前 ${foundKeyCount}/3）`, done: foundKeyCount >= 3 },
      { label: `剧情偏离度达到 55% 以上（当前 ${state.divergence}%）`, done: state.divergence >= 55 },
    ],
    explanation:
      '本游戏并非所有玩家默认拥有读心术。你当前命格主打「先知剧透」或「高权重改写」，常规流程不依赖读心；唯有同时达成上述隐藏破妄条件，方可额外觉醒。',
  };
}
