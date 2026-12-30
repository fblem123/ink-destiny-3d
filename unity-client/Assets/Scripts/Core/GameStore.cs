using System;
using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json;

namespace InkDestiny.Core
{
    /// <summary>
    /// Observable GameState container with immutable Timeline Snapshot & Branch Rewind ("墨卷回溯快照").
    /// Mirrors src/core/gameStore.ts 1:1.
    /// </summary>
    public sealed class GameStore
    {
        private const int MaxSnapshots = 10;
        private readonly StoryPackRegistry _packRegistry;
        private GameState _state;

        public event Action<GameState> OnStateChanged;

        public GameStore(StoryPackRegistry packRegistry)
        {
            _packRegistry = packRegistry;
            _state = CreateInitialState(null, null);
        }

        public GameState State => _state;

        public StoryPackData ActivePack => _packRegistry.Get(_state.storyPackId);

        public GameState CreateInitialState(string originId, string storyPackId)
        {
            var pack = _packRegistry.Get(storyPackId);
            var origin = pack.origins.FirstOrDefault(o => o.id == originId);

            var npcs = new Dictionary<string, NpcRuntimeState>();
            var conversations = new Dictionary<string, List<ChatTurn>>();
            foreach (var npc in pack.npcs)
            {
                npcs[npc.id] = new NpcRuntimeState
                {
                    id = npc.id,
                    trust = npc.initialTrust,
                    suspicion = npc.initialSuspicion,
                    talkedCount = 0
                };
                conversations[npc.id] = new List<ChatTurn>();
            }

            var beats = new Dictionary<string, ScriptBeatState>();
            foreach (var beat in pack.beats)
            {
                beats[beat.id] = new ScriptBeatState
                {
                    id = beat.id,
                    revealedRedacted = !string.IsNullOrEmpty(originId) && beat.revealByOrigin == originId,
                    rewritten = false
                };
            }

            var logs = new List<string>();
            if (origin != null)
            {
                logs.Add($"你以【{origin.name}】命格穿入{pack.bookTitle}{pack.chapterTitle}。");
                if (pack.beats.Any(b => b.revealByOrigin == origin.id))
                    logs.Add("先知记忆苏醒：原著剧本残卷中的多处墨雾已自动为你驱散！");
                else if (origin.id == pack.mindReadRules.primaryOriginId)
                    logs.Add("灵犀执念隐隐悸动：寻觅灵犀媒介并识破伪装，或可唤醒读心之力。");
                else
                    logs.Add("执笔逆命生效：你获得了充沛的朱砂改写力，无需读心亦能硬核破局。");
            }
            else
            {
                logs.Add("穿书通道已开启，请先选择你的入书执念。");
            }

            return new GameState
            {
                storyPackId = pack.id,
                started = origin != null,
                originId = originId ?? "",
                cameraMode = CameraViewMode.ThirdPerson,
                audioEnabled = true,
                divergence = origin != null ? origin.initialDivergence : 5,
                canonPressure = 72,
                rewritePower = origin != null ? origin.initialRewritePower : 3,
                currentAct = 1,
                npcs = npcs,
                beats = beats,
                conversations = conversations,
                eventLog = logs
            };
        }

        public void Mutate(Action<GameState> mutator)
        {
            mutator(_state);
            OnStateChanged?.Invoke(_state);
        }

        public void Reset(string originId, string storyPackId = null)
        {
            var prevAudio = _state.audioEnabled;
            var targetPack = string.IsNullOrEmpty(storyPackId) ? _state.storyPackId : storyPackId;
            _state = CreateInitialState(originId, targetPack);
            _state.audioEnabled = prevAudio;
            OnStateChanged?.Invoke(_state);
        }

        public GameSnapshot CaptureSnapshot(string label)
        {
            var rewrittenCount = _state.beats.Values.Count(b => b.rewritten);
            var clone = JsonConvert.DeserializeObject<GameState>(JsonConvert.SerializeObject(_state));
            clone.snapshots = new List<GameSnapshot>();
            clone.activeClueModalId = "";
            clone.activeNpcId = "";
            clone.endingId = "";

            var snap = new GameSnapshot
            {
                id = $"snap_{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}_{Guid.NewGuid().ToString("N").Substring(0, 5)}",
                label = label,
                createdAt = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
                actNumber = _state.currentAct,
                divergence = _state.divergence,
                rewrittenCount = rewrittenCount,
                stateJson = JsonConvert.SerializeObject(clone)
            };

            _state.snapshots.Insert(0, snap);
            if (_state.snapshots.Count > MaxSnapshots)
            {
                _state.snapshots.RemoveRange(MaxSnapshots, _state.snapshots.Count - MaxSnapshots);
            }
            OnStateChanged?.Invoke(_state);
            return snap;
        }

        public bool RestoreSnapshot(string snapshotId)
        {
            var snap = _state.snapshots.FirstOrDefault(s => s.id == snapshotId);
            if (snap == null || string.IsNullOrEmpty(snap.stateJson)) return false;

            var restored = JsonConvert.DeserializeObject<GameState>(snap.stateJson);
            if (restored == null) return false;

            restored.audioEnabled = _state.audioEnabled;
            restored.snapshots = _state.snapshots;
            restored.endingId = "";
            restored.eventLog.Insert(0, $"【墨卷回溯】已回到节点「{snap.label}」，可尝试全新剧情走向！");
            if (restored.eventLog.Count > 14) restored.eventLog.RemoveRange(14, restored.eventLog.Count - 14);

            _state = restored;
            OnStateChanged?.Invoke(_state);
            return true;
        }

        public void DeleteSnapshot(string snapshotId)
        {
            _state.snapshots.RemoveAll(s => s.id == snapshotId);
            OnStateChanged?.Invoke(_state);
        }

        public void RestoreExternalState(GameState snapshot)
        {
            if (snapshot == null) return;
            var prevAudio = _state.audioEnabled;
            snapshot.audioEnabled = prevAudio;
            snapshot.eventLog.Insert(0, "【云端读档成功】已恢复你的穿书进度！");
            if (snapshot.eventLog.Count > 14) snapshot.eventLog.RemoveRange(14, snapshot.eventLog.Count - 14);
            _state = snapshot;
            OnStateChanged?.Invoke(_state);
        }
    }
}
