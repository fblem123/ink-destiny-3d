using System.Collections.Generic;
using System.Runtime.InteropServices;
using InkDestiny.Core;
using InkDestiny.Engine;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using UnityEngine;

namespace InkDestiny.Bridge
{
    /// <summary>
    /// Bidirectional Unity WebGL <-> React Web Host Bridge.
    /// Attached to GameObject named "InkDestinyBridge" so React invokes:
    ///   unityInstance.SendMessage("InkDestinyBridge", "ReceiveWebCommand", json)
    /// In Standalone (Editor/PC/Mobile), automatically operates as a safe no-op.
    /// </summary>
    public sealed class WebGLBridgeController : MonoBehaviour, IHostBridge
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")]
        private static extern int InkDestiny_IsEmbeddedWebGL();

        [DllImport("__Internal")]
        private static extern void InkDestiny_PostEventToWeb(string json);
#endif

        private TypedEventBus _bus;
        private CloudRunNarrativeProvider _cloudProvider;
        private IPortrait2DRenderer _portraitStage;
        private StoryPackRegistry _packRegistry;

        private WorldSceneFlags _lastFlags = new WorldSceneFlags();
        private bool _lastMindRead;
        private bool _lastStarted;
        private List<string> _lastClues = new List<string>();

        public bool IsEmbeddedWebGL
        {
            get
            {
#if UNITY_WEBGL && !UNITY_EDITOR
                return InkDestiny_IsEmbeddedWebGL() == 1;
#else
                return false;
#endif
            }
        }

        public void Initialize(
            TypedEventBus bus,
            StoryPackRegistry packRegistry,
            CloudRunNarrativeProvider cloudProvider,
            IPortrait2DRenderer portraitStage)
        {
            gameObject.name = "InkDestinyBridge";
            _bus = bus;
            _packRegistry = packRegistry;
            _cloudProvider = cloudProvider;
            _portraitStage = portraitStage;
        }

        /// <summary>Entry point invoked by React UnityWebGLRenderEngineAdapter via SendMessage</summary>
        public void ReceiveWebCommand(string jsonPayload)
        {
            if (string.IsNullOrEmpty(jsonPayload) || _bus == null) return;
            try
            {
                var obj = JObject.Parse(jsonPayload);
                var type = obj.Value<string>("type");

                switch (type)
                {
                    case "LOAD_STORY_PACK":
                        var apiBase = obj.Value<string>("apiBaseUrl");
                        _cloudProvider?.SetBaseUrl(apiBase);
                        var packId = obj.Value<string>("storyPackId");
                        if (!string.IsNullOrEmpty(packId))
                            _bus.Publish(new StoryPackChangedEvent { StoryPackId = packId });
                        break;

                    case "SET_STARTED":
                        _lastStarted = obj.Value<bool>("started");
                        PublishSyncedWorld();
                        break;

                    case "SET_CAMERA_MODE":
                        var mode = obj.Value<string>("mode") == "first"
                            ? CameraViewMode.FirstPerson
                            : CameraViewMode.ThirdPerson;
                        _bus.Publish(new CameraModeChangedEvent { Mode = mode });
                        break;

                    case "FOCUS_NPC":
                        var npcId = obj.Value<string>("npcId");
                        _bus.Publish(new FocusNpcEvent { NpcId = npcId });
                        if (string.IsNullOrEmpty(npcId))
                        {
                            _portraitStage?.HidePortrait();
                        }
                        else
                        {
                            var npc = _packRegistry.GetDefault().npcs.Find(n => n.id == npcId);
                            _portraitStage?.ShowPortrait(npc, null, _lastMindRead);
                        }
                        break;

                    case "FOCUS_CLUE":
                        _bus.Publish(new FocusClueEvent { ClueId = obj.Value<string>("clueId") });
                        break;

                    case "NAVIGATE_TO":
                        _bus.Publish(new NavigateToEvent
                        {
                            X = obj.Value<float>("x"),
                            Y = obj.Value<float>("y"),
                            Z = obj.Value<float>("z")
                        });
                        break;

                    case "NPC_EMOTION":
                        var cueStr = (obj.Value<string>("cue") ?? "shock").ToLowerInvariant();
                        var cue = cueStr == "trust" ? NpcEmotionCue.Trust : cueStr == "alert" ? NpcEmotionCue.Alert : NpcEmotionCue.Shock;
                        _bus.Publish(new NpcEmotionEvent { NpcId = obj.Value<string>("npcId"), Cue = cue });
                        _portraitStage?.PulseEmotion(cue);
                        break;

                    case "SYNC_WORLD":
                        _lastFlags = obj["flags"]?.ToObject<WorldSceneFlags>() ?? new WorldSceneFlags();
                        _lastMindRead = obj.Value<bool>("mindReadActive");
                        _lastClues = obj["discoveredClues"]?.ToObject<List<string>>() ?? new List<string>();
                        PublishSyncedWorld();
                        break;

                    case "REWRITE_PULSE":
                        _bus.Publish(new RewritePulseEvent { Intensity = obj.Value<float>("intensity") });
                        break;

                    case "MIND_UNLOCK_PULSE":
                        _bus.Publish(new MindUnlockPulseEvent());
                        break;

                    case "RESET_PLAYER":
                        _portraitStage?.HidePortrait();
                        _bus.Publish(new ResetPlayerEvent());
                        break;
                }
            }
            catch (System.Exception ex)
            {
                Debug.LogWarning($"[WebGLBridgeController] Failed to parse Web command: {ex.Message}");
            }
        }

        private void PublishSyncedWorld()
        {
            _bus.Publish(new WorldUpdatedEvent
            {
                Flags = _lastFlags.Clone(),
                MindReadActive = _lastMindRead,
                DiscoveredClues = new List<string>(_lastClues),
                Started = _lastStarted
            });
        }

        private void PostToWeb(object payload)
        {
            if (!IsEmbeddedWebGL) return;
#if UNITY_WEBGL && !UNITY_EDITOR
            InkDestiny_PostEventToWeb(JsonConvert.SerializeObject(payload));
#endif
        }

        public void EmitReady(string engineVersion, string pipeline)
        {
            PostToWeb(new { type = "UNITY_READY", engineVersion, pipeline });
        }

        public void EmitNpcClicked(string npcId)
        {
            PostToWeb(new { type = "NPC_CLICKED", npcId });
        }

        public void EmitClueClicked(string clueId)
        {
            PostToWeb(new { type = "CLUE_CLICKED", clueId });
        }

        public void EmitMarkersUpdated(List<ProjectedMarkerData> markers)
        {
            PostToWeb(new { type = "MARKERS_UPDATED", markers });
        }
    }
}
