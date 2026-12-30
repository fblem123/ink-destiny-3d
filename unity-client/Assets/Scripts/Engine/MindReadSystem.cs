using System.Collections.Generic;
using System.Linq;
using InkDestiny.Core;

namespace InkDestiny.Engine
{
    public sealed class MindReadEvalResult
    {
        public MindReadState NextMindRead;
        public bool JustUnlocked;
        public bool JustResonated;
        public string LogMessage = "";
    }

    public sealed class MindReadRoadmapStep
    {
        public string Label = "";
        public bool Done;
    }

    public sealed class MindReadRoadmap
    {
        public string RouteTitle = "";
        public bool IsPrimaryMindRoute;
        public List<MindReadRoadmapStep> Steps = new List<MindReadRoadmapStep>();
        public string Explanation = "";
    }

    /// <summary>
    /// Plot-gated Mind-Reading progression evaluator ("心声洞察 / 读心术").
    /// Strictly enforces differentiated origins: NOT all players start with or routinely unlock mind-reading.
    /// </summary>
    public static class MindReadSystem
    {
        public static MindReadEvalResult Evaluate(GameState state, StoryPackData pack)
        {
            var cur = state.mindRead;
            if (cur.status == MindReadStatus.Unlocked)
            {
                return new MindReadEvalResult { NextMindRead = cur };
            }

            var rules = pack.mindReadRules;
            var inspectedJade = cur.inspectedJade || state.discoveredClues.Contains(rules.resonanceClueId);
            var sawContradiction = cur.sawContradiction;

            var keyClueIds = pack.clues.Where(c => c.keyClue).Select(c => c.id).ToList();
            var foundKeyCount = keyClueIds.Count(id => state.discoveredClues.Contains(id));

            // Path 1: Primary Mind-Read Origin ('lingxi')
            if (state.originId == rules.primaryOriginId)
            {
                if (inspectedJade && sawContradiction)
                {
                    return new MindReadEvalResult
                    {
                        NextMindRead = new MindReadState
                        {
                            status = MindReadStatus.Unlocked,
                            enabled = true,
                            unlockReason = rules.primaryUnlockReason,
                            inspectedJade = true,
                            sawContradiction = true,
                            justUnlockedBanner = true
                        },
                        JustUnlocked = true,
                        LogMessage = rules.primaryUnlockLog
                    };
                }

                if ((inspectedJade || sawContradiction) && cur.status == MindReadStatus.Locked)
                {
                    return new MindReadEvalResult
                    {
                        NextMindRead = new MindReadState
                        {
                            status = MindReadStatus.Resonating,
                            enabled = cur.enabled,
                            unlockReason = cur.unlockReason,
                            inspectedJade = inspectedJade,
                            sawContradiction = sawContradiction,
                            justUnlockedBanner = false
                        },
                        JustResonated = true,
                        LogMessage = inspectedJade ? rules.resonanceClueLog : rules.resonanceContradictionLog
                    };
                }

                return new MindReadEvalResult
                {
                    NextMindRead = new MindReadState
                    {
                        status = cur.status,
                        enabled = cur.enabled,
                        unlockReason = cur.unlockReason,
                        inspectedJade = inspectedJade,
                        sawContradiction = sawContradiction,
                        justUnlockedBanner = cur.justUnlockedBanner
                    }
                };
            }

            // Path 2: Non-MindRead Origins — locked in standard flow; rare hidden breakthrough
            if (inspectedJade && foundKeyCount >= rules.hiddenBreakthroughKeyClues &&
                state.divergence >= rules.hiddenBreakthroughDivergence)
            {
                return new MindReadEvalResult
                {
                    NextMindRead = new MindReadState
                    {
                        status = MindReadStatus.Unlocked,
                        enabled = true,
                        unlockReason = rules.hiddenUnlockReason,
                        inspectedJade = true,
                        sawContradiction = sawContradiction,
                        justUnlockedBanner = true
                    },
                    JustUnlocked = true,
                    LogMessage = rules.hiddenUnlockLog
                };
            }

            return new MindReadEvalResult
            {
                NextMindRead = new MindReadState
                {
                    status = cur.status,
                    enabled = cur.enabled,
                    unlockReason = cur.unlockReason,
                    inspectedJade = inspectedJade,
                    sawContradiction = sawContradiction,
                    justUnlockedBanner = cur.justUnlockedBanner
                }
            };
        }

        public static MindReadRoadmap GetRoadmap(GameState state, StoryPackData pack)
        {
            var rules = pack.mindReadRules;
            var origin = pack.origins.FirstOrDefault(o => o.id == state.originId);
            var keyClueIds = pack.clues.Where(c => c.keyClue).Select(c => c.id).ToList();
            var foundKeyCount = keyClueIds.Count(id => state.discoveredClues.Contains(id));
            var inspectedJade = state.mindRead.inspectedJade || state.discoveredClues.Contains(rules.resonanceClueId);

            if (state.originId == rules.primaryOriginId)
            {
                return new MindReadRoadmap
                {
                    RouteTitle = rules.primaryRouteTitle,
                    IsPrimaryMindRoute = true,
                    Steps = new List<MindReadRoadmapStep>
                    {
                        new MindReadRoadmapStep { Label = rules.primaryStepClueLabel, Done = inspectedJade },
                        new MindReadRoadmapStep { Label = rules.primaryStepContradictionLabel, Done = state.mindRead.sawContradiction }
                    },
                    Explanation = "完成后即刻解锁「心声洞察」，可在 2D/3D 场景与对话中看见人物表里不一的内心想法（支持随时开关）。"
                };
            }

            return new MindReadRoadmap
            {
                RouteTitle = $"{(origin != null ? origin.name : "非灵犀命格")} · 无读心默认路线（隐藏奇遇可破妄）",
                IsPrimaryMindRoute = false,
                Steps = new List<MindReadRoadmapStep>
                {
                    new MindReadRoadmapStep { Label = rules.primaryStepClueLabel, Done = inspectedJade },
                    new MindReadRoadmapStep
                    {
                        Label = $"收集至少 {rules.hiddenBreakthroughKeyClues} 件核心铁证（当前 {foundKeyCount}/{rules.hiddenBreakthroughKeyClues}）",
                        Done = foundKeyCount >= rules.hiddenBreakthroughKeyClues
                    },
                    new MindReadRoadmapStep
                    {
                        Label = $"剧情偏离度达到 {rules.hiddenBreakthroughDivergence}% 以上（当前 {state.divergence}%）",
                        Done = state.divergence >= rules.hiddenBreakthroughDivergence
                    }
                },
                Explanation = "本游戏并非所有玩家默认拥有读心术。你当前命格主打「先知剧透」或「高权重改写」，常规流程不依赖读心；唯有同时达成上述隐藏破妄条件，方可额外觉醒。"
            };
        }
    }
}
