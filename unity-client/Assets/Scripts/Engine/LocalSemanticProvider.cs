using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using InkDestiny.Core;

namespace InkDestiny.Engine
{
    /// <summary>
    /// Zero-latency offline semantic intent classifier and script rewrite evaluator.
    /// Completely data-driven from active StoryPackData.
    /// </summary>
    public sealed class LocalSemanticProvider : INarrativeProvider
    {
        public string Id => "local-semantic";
        public string DisplayName => "本地语义意图引擎（离线零延迟）";
        public int Priority => 10;

        public static string ClassifyIntent(string input)
        {
            var t = (input ?? "").ToLowerInvariant();
            if (Regex.IsMatch(t, "穿书|原著|剧本|女主|炮灰|改命|剧透|系统|天道|短剧")) return "meta";
            if (Regex.IsMatch(t, "毒|酒|茶|药|下毒|乌头|醉芙蓉|解药|喝|饮")) return "poison";
            if (Regex.IsMatch(t, "揭穿|证据|账本|账页|密信|三皇子|兵符|告发|反杀|拆穿|真面目|撒谎|装")) return "expose";
            if (Regex.IsMatch(t, "联手|合作|帮我|救|结盟|私奔|信任|一起|配合|保护|救人|弟弟")) return "ally";
            if (Regex.IsMatch(t, "退婚|威胁|滚|掀桌|杀|死|巴掌|休想|闭嘴|审")) return "threat";
            if (Regex.IsMatch(t, "柔弱|抱歉|求|怕|误会|体谅|谢谢|别怕|没事|安抚")) return "soft";
            return "fallback";
        }

        public static (int divergenceDelta, int canonPressureDelta) ApplyOriginMultiplier(
            int baseDivergence,
            int basePressureDelta,
            GameState state,
            StoryPackData pack)
        {
            var origin = pack.origins.FirstOrDefault(o => o.id == state.originId);
            var divMult = origin != null && origin.rewriteDivergenceMultiplier > 0f ? origin.rewriteDivergenceMultiplier : 1f;
            var presMult = origin != null && origin.rewritePressureMultiplier > 0f ? origin.rewritePressureMultiplier : 1f;
            return (
                (int)Math.Round(baseDivergence * divMult),
                (int)Math.Round(basePressureDelta * presMult)
            );
        }

        public static NarrativeRewriteOutput BuildPresetRewrite(RewritePreset preset, GameState state, StoryPackData pack)
        {
            var (divDelta, presDelta) = ApplyOriginMultiplier(preset.divergenceDelta, preset.canonPressureDelta, state, pack);
            return new NarrativeRewriteOutput
            {
                RewrittenScript = preset.rewrittenScript,
                Tag = preset.tag,
                Title = preset.title,
                DivergenceDelta = divDelta,
                CanonPressureDelta = presDelta,
                TrustChanges = preset.trustChanges ?? new Dictionary<string, int>(),
                SuspicionChanges = preset.suspicionChanges ?? new Dictionary<string, int>(),
                WorldFlags = preset.worldFlags,
                SceneFeedback = preset.sceneFeedback,
                ProviderId = "preset-template",
                UsedLlm = false
            };
        }

        public static NarrativeRewriteOutput AnalyzeCustomScript(NarrativeRewriteContext ctx)
        {
            var text = (ctx.UserDraft ?? "").Trim();
            var trustChanges = new Dictionary<string, int>();
            var worldFlags = new WorldSceneFlags { mood = "" };
            var tag = "自由执笔";
            var divergence = 24;
            var pressure = -18;
            var feedback = "朱砂落纸，墨影震颤——你亲手改写了原著的命运轨迹！";

            if (ctx.Pack.customRewriteRules != null)
            {
                foreach (var rule in ctx.Pack.customRewriteRules)
                {
                    if (!string.IsNullOrEmpty(rule.pattern) && Regex.IsMatch(text, rule.pattern))
                    {
                        tag = rule.tag;
                        divergence += rule.divergenceBonus;
                        pressure += rule.pressureBonus;
                        if (!string.IsNullOrEmpty(rule.feedback)) feedback = rule.feedback;
                        if (rule.worldFlags != null) worldFlags.MergeFrom(rule.worldFlags);
                        if (rule.trustChanges != null)
                        {
                            foreach (var kv in rule.trustChanges)
                            {
                                trustChanges[kv.Key] = (trustChanges.TryGetValue(kv.Key, out var prev) ? prev : 0) + kv.Value;
                            }
                        }
                    }
                }
            }

            if (string.IsNullOrEmpty(worldFlags.mood))
            {
                worldFlags.mood = ctx.Beat.actNumber >= 3 ? "triumph" : "tense";
            }

            var (divDelta, presDelta) = ApplyOriginMultiplier(divergence, pressure, ctx.State, ctx.Pack);

            return new NarrativeRewriteOutput
            {
                RewrittenScript = $"【玩家亲笔改写】{text}",
                Tag = tag,
                Title = $"自定义改写 · {tag}",
                DivergenceDelta = divDelta,
                CanonPressureDelta = presDelta,
                TrustChanges = trustChanges,
                WorldFlags = worldFlags,
                SceneFeedback = feedback,
                ProviderId = "local-semantic",
                UsedLlm = false
            };
        }

        public Task<NarrativeDialogueOutput> GenerateDialogueAsync(NarrativeDialogueContext ctx)
        {
            var intent = ClassifyIntent(ctx.UserInput);
            var p = ctx.Npc.freeReplyPersona;
            string reply;
            string thought;

            switch (intent)
            {
                case "poison": reply = p.poisonReply; thought = p.poisonThought; break;
                case "expose": reply = p.exposeReply; thought = p.exposeThought; break;
                case "ally": reply = p.allyReply; thought = p.allyThought; break;
                case "threat": reply = p.threatReply; thought = p.threatThought; break;
                case "soft": reply = p.softReply; thought = p.softThought; break;
                case "meta": reply = p.metaReply; thought = p.metaThought; break;
                default: reply = p.fallbackReply; thought = p.fallbackThought; break;
            }

            var trustDelta = 3;
            var suspicionDelta = 0;
            var divergenceDelta = 5;
            var marksContradiction = false;
            WorldSceneFlags setFlag = null;

            if (ctx.Npc.intentReactionRules != null)
            {
                foreach (var rule in ctx.Npc.intentReactionRules)
                {
                    if (rule.intents != null && rule.intents.Contains(intent))
                    {
                        trustDelta = rule.trustDelta;
                        suspicionDelta = rule.suspicionDelta;
                        divergenceDelta = rule.divergenceDelta;
                        marksContradiction = rule.marksContradiction;
                        setFlag = rule.setFlag;
                        break;
                    }
                }
            }

            // Bonus when citing a discovered clue name
            foreach (var clue in ctx.Pack.clues)
            {
                if (ctx.State.discoveredClues.Contains(clue.id) &&
                    clue.name.Length >= 2 &&
                    ctx.UserInput.Contains(clue.name.Substring(0, 2)))
                {
                    divergenceDelta += 4;
                    break;
                }
            }

            return Task.FromResult(new NarrativeDialogueOutput
            {
                Reply = reply,
                InnerThought = thought,
                TrustDelta = trustDelta,
                SuspicionDelta = suspicionDelta,
                DivergenceDelta = divergenceDelta,
                MarksContradiction = marksContradiction,
                SetFlag = setFlag,
                NarrativeLog = $"你向{ctx.Npc.name}自由发言，对方神色微动，局势悄然变化。",
                ProviderId = Id,
                UsedLlm = false
            });
        }

        public Task<NarrativeRewriteOutput> GenerateRewriteAsync(NarrativeRewriteContext ctx)
        {
            return Task.FromResult(AnalyzeCustomScript(ctx));
        }
    }
}
