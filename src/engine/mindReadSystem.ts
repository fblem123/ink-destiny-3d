import type { GameState, MindReadState, StoryPack } from '../core/types';
import { getStoryPack } from '../stories';

export interface MindReadEvalResult {
  nextMindRead: MindReadState;
  justUnlocked: boolean;
  justResonated: boolean;
  logMessage?: string;
}

/**
 * Data-driven evaluation of plot-gated Mind-Reading ("心声洞察 / 读心术").
 * Reads unlock rules directly from the active StoryPack's `mindReadRules`,
 * guaranteeing differentiated playstyles across any plugged-in story pack.
 */
export function evaluateMindReadProgression(state: GameState, pack?: StoryPack): MindReadEvalResult {
  const cur = state.mindRead;
  if (cur.status === 'unlocked') {
    return { nextMindRead: cur, justUnlocked: false, justResonated: false };
  }

  const activePack = pack ?? getStoryPack(state.storyPackId);
  const rules = activePack.mindReadRules;
  const inspectedJade = cur.inspectedJade || state.discoveredClues.includes(rules.resonanceClueId);
  const sawContradiction = cur.sawContradiction;

  const keyClueIds = activePack.clues.filter((c) => c.keyClue).map((c) => c.id);
  const foundKeyCount = keyClueIds.filter((id) => state.discoveredClues.includes(id)).length;

  // Path 1: Primary Mind-Read Route
  if (state.originId === rules.primaryOriginId) {
    if (inspectedJade && sawContradiction) {
      return {
        nextMindRead: {
          status: 'unlocked',
          enabled: true,
          unlockReason: rules.primaryUnlockReason,
          inspectedJade,
          sawContradiction,
          justUnlockedBanner: true,
        },
        justUnlocked: true,
        justResonated: false,
        logMessage: rules.primaryUnlockLog,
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
        logMessage: inspectedJade ? rules.resonanceClueLog : rules.resonanceContradictionLog,
      };
    }

    return {
      nextMindRead: { ...cur, inspectedJade, sawContradiction },
      justUnlocked: false,
      justResonated: false,
    };
  }

  // Path 2: Non-MindRead Origins — stays locked in standard flow; rare hidden breakthrough
  if (
    inspectedJade &&
    foundKeyCount >= rules.hiddenBreakthroughKeyClues &&
    state.divergence >= rules.hiddenBreakthroughDivergence
  ) {
    return {
      nextMindRead: {
        status: 'unlocked',
        enabled: true,
        unlockReason: rules.hiddenUnlockReason,
        inspectedJade,
        sawContradiction,
        justUnlockedBanner: true,
      },
      justUnlocked: true,
      justResonated: false,
      logMessage: rules.hiddenUnlockLog,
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

export function getMindReadRoadmap(state: GameState, pack?: StoryPack): MindReadRoadmap {
  const activePack = pack ?? getStoryPack(state.storyPackId);
  const rules = activePack.mindReadRules;
  const origin = activePack.origins.find((o) => o.id === state.originId);
  const keyClueIds = activePack.clues.filter((c) => c.keyClue).map((c) => c.id);
  const foundKeyCount = keyClueIds.filter((id) => state.discoveredClues.includes(id)).length;
  const inspectedJade = state.mindRead.inspectedJade || state.discoveredClues.includes(rules.resonanceClueId);

  if (state.originId === rules.primaryOriginId) {
    return {
      routeTitle: rules.primaryRouteTitle,
      isPrimaryMindRoute: true,
      steps: [
        { label: rules.primaryStepClueLabel, done: inspectedJade },
        { label: rules.primaryStepContradictionLabel, done: state.mindRead.sawContradiction },
      ],
      explanation: '完成后即刻解锁「心声洞察」，可在 3D 场景与对话中看见人物表里不一的内心想法（支持随时开关）。',
    };
  }

  return {
    routeTitle: `${origin?.name ?? '非灵犀命格'} · 无读心默认路线（隐藏奇遇可破妄）`,
    isPrimaryMindRoute: false,
    steps: [
      { label: rules.primaryStepClueLabel, done: inspectedJade },
      {
        label: `收集至少 ${rules.hiddenBreakthroughKeyClues} 件核心铁证（当前 ${foundKeyCount}/${rules.hiddenBreakthroughKeyClues}）`,
        done: foundKeyCount >= rules.hiddenBreakthroughKeyClues,
      },
      {
        label: `剧情偏离度达到 ${rules.hiddenBreakthroughDivergence}% 以上（当前 ${state.divergence}%）`,
        done: state.divergence >= rules.hiddenBreakthroughDivergence,
      },
    ],
    explanation:
      '本游戏并非所有玩家默认拥有读心术。你当前命格主打「先知剧透」或「高权重改写」，常规流程不依赖读心；唯有同时达成上述隐藏破妄条件，方可额外觉醒。',
  };
}
