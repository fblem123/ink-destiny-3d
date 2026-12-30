using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using InkDestiny.Core;

namespace InkDestiny.Engine
{
    /// <summary>
    /// Master narrative gameplay controller coordinating GameStore, MindReadSystem,
    /// NarrativeProviderRegistry, AudioDriver, and TypedEventBus.
    /// Completely independent of UnityEngine MonoBehaviours for fast unit testing & multi-platform reuse.
    /// </summary>
    public sealed class StoryEngine
    {
        private readonly GameStore _store;
        private readonly TypedEventBus _bus;
        private readonly NarrativeProviderRegistry _providers;
        private readonly IAudioDriver _audio;

        public StoryEngine(
            GameStore store,
            TypedEventBus bus,
            NarrativeProviderRegistry providers,
            IAudioDriver audio = null)
        {
            _store = store;
            _bus = bus;
            _providers = providers;
            _audio = audio;
        }

        private static int Clamp(int value, int min = 0, int max = 100) => Math.Max(min, Math.Min(max, value));

        private static string MakeId(string prefix) =>
            $"{prefix}_{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}_{Guid.NewGuid().ToString("N").Substring(0, 5)}";

        private void SyncScene()
        {
            var s = _store.State;
            _audio?.SetAmbientMood(s.worldFlags.GetMoodEnum());
            _bus.Publish(new WorldUpdatedEvent
            {
                Flags = s.worldFlags.Clone(),
                MindReadActive = s.mindRead.status == MindReadStatus.Unlocked && s.mindRead.enabled,
                DiscoveredClues = new List<string>(s.discoveredClues),
                Started = s.started
            });
        }

        private void EvaluateMindReadAndSync()
        {
            var before = _store.State;
            var res = MindReadSystem.Evaluate(before, _store.ActivePack);

            if (res.NextMindRead.status != before.mindRead.status ||
                res.NextMindRead.inspectedJade != before.mindRead.inspectedJade ||
                res.NextMindRead.sawContradiction != before.mindRead.sawContradiction)
            {
                _store.Mutate(s =>
                {
                    s.mindRead = res.NextMindRead;
                    if (!string.IsNullOrEmpty(res.LogMessage))
                    {
                        s.eventLog.Insert(0, res.LogMessage);
                        if (s.eventLog.Count > 14) s.eventLog.RemoveRange(14, s.eventLog.Count - 14);
                    }
                });
            }

            if (res.JustUnlocked)
            {
                _audio?.Play(SfxKind.MindUnlock);
                _bus.Publish(new MindUnlockPulseEvent());
            }

            SyncScene();
        }

        public void StartWithOrigin(string originId, string storyPackId = null)
        {
            var prevPack = _store.State.storyPackId;
            _store.Reset(originId, storyPackId);
            _audio?.Play(SfxKind.Rewrite);

            if (_store.State.storyPackId != prevPack)
            {
                _bus.Publish(new StoryPackChangedEvent { StoryPackId = _store.State.storyPackId });
            }

            var origin = _store.ActivePack.origins.FirstOrDefault(o => o.id == originId);
            _store.CaptureSnapshot($"初入水榭 · {(origin != null ? origin.name : "开局")}");
            _bus.Publish(new ResetPlayerEvent());
            SyncScene();
        }

        public void SetCameraMode(CameraViewMode mode)
        {
            _audio?.Play(SfxKind.Click);
            _store.Mutate(s => s.cameraMode = mode);
            _bus.Publish(new CameraModeChangedEvent { Mode = mode });
        }

        public void ToggleMindReadVision()
        {
            if (_store.State.mindRead.status != MindReadStatus.Unlocked) return;
            _audio?.Play(SfxKind.Click);
            _store.Mutate(s => s.mindRead.enabled = !s.mindRead.enabled);
            SyncScene();
        }

        public void InspectClue(string clueId)
        {
            var pack = _store.ActivePack;
            var clue = pack.clues.FirstOrDefault(c => c.id == clueId);
            if (clue == null) return;

            var isNew = !_store.State.discoveredClues.Contains(clueId);
            _audio?.Play(isNew ? SfxKind.ClueFound : SfxKind.Click);

            _store.Mutate(s =>
            {
                s.activeNpcId = "";
                s.activeClueModalId = clueId;
                if (isNew)
                {
                    s.discoveredClues.Add(clueId);
                    s.divergence = Clamp(s.divergence + (clue.keyClue ? 6 : 3));
                    s.eventLog.Insert(0, $"【发现线索】{clue.name} — {clue.plotHint}");
                    if (s.eventLog.Count > 14) s.eventLog.RemoveRange(14, s.eventLog.Count - 14);
                }
                foreach (var beat in pack.beats)
                {
                    if (beat.revealByClueIds != null && beat.revealByClueIds.Contains(clueId) &&
                        s.beats.TryGetValue(beat.id, out var bs))
                    {
                        bs.revealedRedacted = true;
                    }
                }
                if (clue.triggersResonance) s.mindRead.inspectedJade = true;
            });

            _bus.Publish(new FocusNpcEvent { NpcId = null });
            _bus.Publish(new FocusClueEvent { ClueId = clueId });
            EvaluateMindReadAndSync();
        }

        public void OpenNpcDialogue(string npcId)
        {
            var pack = _store.ActivePack;
            var npc = pack.npcs.FirstOrDefault(n => n.id == npcId);
            if (npc == null) return;

            _audio?.Play(SfxKind.Click);
            _store.Mutate(s =>
            {
                s.activeClueModalId = "";
                s.activeNpcId = npcId;
                if (!s.conversations.TryGetValue(npcId, out var turns))
                {
                    turns = new List<ChatTurn>();
                    s.conversations[npcId] = turns;
                }
                if (turns.Count == 0)
                {
                    turns.Add(new ChatTurn
                    {
                        id = MakeId("greet"),
                        speaker = npcId,
                        speakerName = npc.name,
                        text = npc.greeting,
                        innerThought = npc.greetingThought,
                        timestamp = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()
                    });
                }
                if (s.npcs.TryGetValue(npcId, out var runtime))
                {
                    runtime.talkedCount++;
                }
            });

            _bus.Publish(new FocusClueEvent { ClueId = null });
            _bus.Publish(new FocusNpcEvent { NpcId = npcId });
        }

        public void CloseDialogue()
        {
            _store.Mutate(s => s.activeNpcId = "");
            _bus.Publish(new FocusNpcEvent { NpcId = null });
        }

        public void SelectDialogueOption(string npcId, DialogueOption option)
        {
            var pack = _store.ActivePack;
            var npc = pack.npcs.FirstOrDefault(n => n.id == npcId);
            if (npc == null || option == null) return;

            if (option.marksContradiction)
            {
                _audio?.Play(SfxKind.Contradiction);
                _bus.Publish(new NpcEmotionEvent { NpcId = npcId, Cue = NpcEmotionCue.Shock });
            }
            else if (option.trustDelta >= 12)
            {
                _audio?.Play(SfxKind.Click);
                _bus.Publish(new NpcEmotionEvent { NpcId = npcId, Cue = NpcEmotionCue.Trust });
            }
            else
            {
                _audio?.Play(SfxKind.Click);
            }

            var now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
            _store.Mutate(s =>
            {
                s.divergence = Clamp(s.divergence + option.divergenceDelta);
                s.canonPressure = Clamp(s.canonPressure - Math.Max(0, (int)Math.Round(option.divergenceDelta * 0.4)));
                if (option.setFlag != null) s.worldFlags.MergeFrom(option.setFlag);
                if (option.marksContradiction) s.mindRead.sawContradiction = true;

                if (s.npcs.TryGetValue(npcId, out var st))
                {
                    st.trust = Clamp(st.trust + option.trustDelta);
                    st.suspicion = Clamp(st.suspicion + option.suspicionDelta);
                    if (!st.usedOptionIds.Contains(option.id)) st.usedOptionIds.Add(option.id);
                }

                s.conversations[npcId].Add(new ChatTurn
                {
                    id = MakeId("p"),
                    speaker = "player",
                    speakerName = pack.protagonistName,
                    text = option.label,
                    timestamp = now
                });
                s.conversations[npcId].Add(new ChatTurn
                {
                    id = MakeId("n"),
                    speaker = npcId,
                    speakerName = npc.name,
                    text = option.npcReply,
                    innerThought = option.innerThought,
                    timestamp = now + 1
                });
                if (!string.IsNullOrEmpty(option.narrativeLog))
                {
                    s.eventLog.Insert(0, option.narrativeLog);
                    if (s.eventLog.Count > 14) s.eventLog.RemoveRange(14, s.eventLog.Count - 14);
                }
            });

            EvaluateMindReadAndSync();
        }

        public async Task SendFreeDialogueAsync(string npcId, string rawInput)
        {
            var trimmed = (rawInput ?? "").Trim();
            if (string.IsNullOrEmpty(trimmed)) return;

            var pack = _store.ActivePack;
            var npc = pack.npcs.FirstOrDefault(n => n.id == npcId);
            if (npc == null) return;

            _audio?.Play(SfxKind.Click);
            var now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
            _store.Mutate(s =>
            {
                s.conversations[npcId].Add(new ChatTurn
                {
                    id = MakeId("pf"),
                    speaker = "player",
                    speakerName = pack.protagonistName,
                    text = trimmed,
                    timestamp = now
                });
            });

            var ctx = new NarrativeDialogueContext
            {
                Pack = pack,
                Npc = npc,
                UserInput = trimmed,
                State = _store.State
            };

            NarrativeDialogueOutput result = null;
            foreach (var provider in _providers.GetOrdered())
            {
                try
                {
                    result = await provider.GenerateDialogueAsync(ctx);
                    if (result != null) break;
                }
                catch
                {
                    // Cascade smoothly to next provider
                }
            }

            if (result == null) return;

            if (result.MarksContradiction)
            {
                _audio?.Play(SfxKind.Contradiction);
                _bus.Publish(new NpcEmotionEvent { NpcId = npcId, Cue = NpcEmotionCue.Shock });
            }
            else if (result.TrustDelta >= 10)
            {
                _bus.Publish(new NpcEmotionEvent { NpcId = npcId, Cue = NpcEmotionCue.Trust });
            }

            _store.Mutate(s =>
            {
                s.divergence = Clamp(s.divergence + result.DivergenceDelta);
                s.canonPressure = Clamp(s.canonPressure - Math.Max(0, (int)Math.Round(result.DivergenceDelta * 0.45)));
                if (result.SetFlag != null) s.worldFlags.MergeFrom(result.SetFlag);
                if (result.MarksContradiction) s.mindRead.sawContradiction = true;

                if (s.npcs.TryGetValue(npcId, out var st))
                {
                    st.trust = Clamp(st.trust + result.TrustDelta);
                    st.suspicion = Clamp(st.suspicion + result.SuspicionDelta);
                }

                s.conversations[npcId].Add(new ChatTurn
                {
                    id = MakeId("nf"),
                    speaker = npcId,
                    speakerName = npc.name,
                    text = result.Reply,
                    innerThought = result.InnerThought,
                    timestamp = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()
                });
                if (!string.IsNullOrEmpty(result.NarrativeLog))
                {
                    s.eventLog.Insert(0, result.NarrativeLog);
                    if (s.eventLog.Count > 14) s.eventLog.RemoveRange(14, s.eventLog.Count - 14);
                }
            });

            EvaluateMindReadAndSync();
        }

        public void ApplyPresetRewrite(string beatId, RewritePreset preset)
        {
            var pack = _store.ActivePack;
            var beat = pack.beats.FirstOrDefault(b => b.id == beatId);
            if (beat == null || preset == null || _store.State.rewritePower <= 0) return;

            _store.CaptureSnapshot($"改写「{beat.actTitle}」前");
            var res = LocalSemanticProvider.BuildPresetRewrite(preset, _store.State, pack);
            CommitRewrite(beat, res, false);
        }

        public async Task ApplyCustomRewriteAsync(string beatId, string customDraft)
        {
            var pack = _store.ActivePack;
            var beat = pack.beats.FirstOrDefault(b => b.id == beatId);
            if (beat == null || string.IsNullOrWhiteSpace(customDraft) || _store.State.rewritePower <= 0) return;

            _store.CaptureSnapshot($"亲笔改写「{beat.actTitle}」前");
            var ctx = new NarrativeRewriteContext
            {
                Pack = pack,
                Beat = beat,
                UserDraft = customDraft,
                State = _store.State
            };

            NarrativeRewriteOutput res = null;
            foreach (var provider in _providers.GetOrdered())
            {
                try
                {
                    res = await provider.GenerateRewriteAsync(ctx);
                    if (res != null) break;
                }
                catch
                {
                    // Cascade cleanly
                }
            }

            res = res ?? LocalSemanticProvider.AnalyzeCustomScript(ctx);
            CommitRewrite(beat, res, true);
        }

        private void CommitRewrite(ScriptBeatDef beat, NarrativeRewriteOutput res, bool isCustom)
        {
            _audio?.Play(SfxKind.Rewrite);
            _bus.Publish(new RewritePulseEvent { Intensity = 1f });

            _store.Mutate(s =>
            {
                s.divergence = Clamp(s.divergence + res.DivergenceDelta);
                s.canonPressure = Clamp(s.canonPressure + res.CanonPressureDelta);
                s.rewritePower = Math.Max(0, s.rewritePower - 1);
                s.currentAct = Math.Max(s.currentAct, Math.Min(4, beat.actNumber + 1));

                if (res.WorldFlags != null) s.worldFlags.MergeFrom(res.WorldFlags);

                if (res.TrustChanges != null)
                {
                    foreach (var kv in res.TrustChanges)
                    {
                        if (s.npcs.TryGetValue(kv.Key, out var n)) n.trust = Clamp(n.trust + kv.Value);
                    }
                }
                if (res.SuspicionChanges != null)
                {
                    foreach (var kv in res.SuspicionChanges)
                    {
                        if (s.npcs.TryGetValue(kv.Key, out var n)) n.suspicion = Clamp(n.suspicion + kv.Value);
                    }
                }

                if (s.beats.TryGetValue(beat.id, out var bs))
                {
                    bs.revealedRedacted = true;
                    bs.rewritten = true;
                    bs.rewrittenText = res.RewrittenScript;
                    bs.rewriteTag = res.Tag;
                    bs.rewriteTitle = res.Title;
                    bs.isCustomRewrite = isCustom;
                }

                s.rewriteHistory.RemoveAll(r => r.beatId == beat.id);
                s.rewriteHistory.Add(new RewriteRecord
                {
                    beatId = beat.id,
                    actTitle = beat.actTitle,
                    originalText = beat.originalText,
                    rewrittenText = res.RewrittenScript,
                    tag = res.Tag,
                    isCustom = isCustom,
                    divergenceAfter = s.divergence
                });
                s.eventLog.Insert(0, $"【朱砂改命·{res.Tag}】{res.SceneFeedback}");
                if (s.eventLog.Count > 14) s.eventLog.RemoveRange(14, s.eventLog.Count - 14);
            });

            EvaluateMindReadAndSync();
        }

        public bool RewindToSnapshot(string snapshotId)
        {
            if (!_store.RestoreSnapshot(snapshotId)) return false;
            _audio?.Play(SfxKind.Rewrite);
            _bus.Publish(new FocusNpcEvent { NpcId = null });
            _bus.Publish(new FocusClueEvent { ClueId = null });
            _bus.Publish(new RewritePulseEvent { Intensity = 0.75f });
            SyncScene();
            return true;
        }

        public string FinalizeEnding()
        {
            var s = _store.State;
            var rewrittenCount = s.beats.Values.Count(b => b.rewritten);
            var xiaoTrust = s.npcs.TryGetValue("xiao_jingheng", out var x) ? x.trust : 0;
            var luTrust = s.npcs.TryGetValue("lu_chenzhou", out var l) ? l.trust : 0;
            var hasBreakWall = s.rewriteHistory.Any(r => r.tag.Contains("破壁"));
            var hasEscape = s.rewriteHistory.Any(r => r.tag.Contains("自由") || r.tag.Contains("踏月"));

            string endingId;
            if ((s.divergence >= 82 && s.canonPressure <= 25) ||
                (hasBreakWall && s.divergence >= 70) ||
                (s.mindRead.status == MindReadStatus.Unlocked && rewrittenCount >= 2 && s.divergence >= 78))
            {
                endingId = "ending_script_master";
            }
            else if ((hasEscape || (s.worldFlags.allianceWithLu && luTrust >= 72)) && s.divergence >= 50)
            {
                endingId = "ending_moonlit_alliance";
            }
            else if (s.worldFlags.linExposed && xiaoTrust >= 58 && s.divergence >= 52)
            {
                endingId = "ending_phoenix_throne";
            }
            else if (s.divergence < 35 && s.canonPressure >= 55 && rewrittenCount == 0)
            {
                endingId = "ending_canon_loop";
            }
            else
            {
                endingId = "ending_survivor";
            }

            _audio?.Play(SfxKind.Ending);
            _store.Mutate(st =>
            {
                st.activeNpcId = "";
                st.activeClueModalId = "";
                st.endingId = endingId;
                st.worldFlags.mood = endingId == "ending_canon_loop" ? "eclipse" : "triumph";
            });
            _bus.Publish(new FocusNpcEvent { NpcId = null });
            _bus.Publish(new FocusClueEvent { ClueId = null });
            SyncScene();
            return endingId;
        }
    }
}
