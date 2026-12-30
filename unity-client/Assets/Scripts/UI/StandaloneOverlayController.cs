using System.Collections.Generic;
using InkDestiny.Core;
using InkDestiny.Engine;
using UnityEngine;

namespace InkDestiny.UI
{
    /// <summary>
    /// Lightweight standalone IMGUI/2D overlay active ONLY when running Unity directly
    /// (Editor / PC / Mobile without the React Web UI shell).
    /// Renders projected 2D world nameplates, cyan-jade floating Mind-Read thoughts,
    /// quick origin entry, dialogue preview, and snapshot rewind controls out-of-the-box.
    /// Automatically disables itself when embedded inside the React WebGL host to avoid duplicate UI.
    /// </summary>
    public sealed class StandaloneOverlayController : MonoBehaviour
    {
        private GameStore _store;
        private StoryEngine _engine;
        private TypedEventBus _bus;
        private List<ProjectedMarkerData> _markers = new List<ProjectedMarkerData>();
        private string _freeInput = "";
        private bool _scriptOpen;

        public void Initialize(GameStore store, StoryEngine engine, TypedEventBus bus)
        {
            _store = store;
            _engine = engine;
            _bus = bus;
            _bus.Subscribe<MarkersUpdatedEvent>(e => _markers = e.Markers ?? new List<ProjectedMarkerData>());
        }

        private void OnGUI()
        {
            if (_store == null || _engine == null) return;
            var s = _store.State;
            var pack = _store.ActivePack;

            // 1. Intro Fate Selection when not started
            if (!s.started)
            {
                var box = new Rect(Screen.width * 0.5f - 280, Screen.height * 0.5f - 170, 560, 340);
                GUI.Box(box, "");
                GUILayout.BeginArea(new Rect(box.x + 20, box.y + 18, box.width - 40, box.height - 36));
                GUILayout.Label($"<b>{pack.bookTitle} · {pack.chapterTitle} (Unity 2D/3D Standalone)</b>");
                GUILayout.Space(6);
                GUILayout.Label(pack.synopsis);
                GUILayout.Space(12);
                foreach (var o in pack.origins)
                {
                    if (GUILayout.Button($"【{o.name}】 {o.subtitle} — {o.badge}", GUILayout.Height(36)))
                    {
                        _engine.StartWithOrigin(o.id, pack.id);
                    }
                }
                GUILayout.EndArea();
                return;
            }

            // 2. Projected 2D World Nameplates & Cyan-Jade Mind-Read Floating Thoughts
            var mindOn = s.mindRead.status == MindReadStatus.Unlocked && s.mindRead.enabled;
            foreach (var m in _markers)
            {
                if (!m.visible) continue;
                var sx = m.x * 0.01f * Screen.width;
                var sy = m.y * 0.01f * Screen.height;

                if (m.kind == "npc" && mindOn && !string.IsNullOrEmpty(m.thought))
                {
                    var prevBg = GUI.backgroundColor;
                    GUI.backgroundColor = new Color(0.15f, 0.72f, 0.75f, 0.92f);
                    GUI.Box(new Rect(sx - 110, sy - 66, 220, 40), $"[心声] {m.thought}");
                    GUI.backgroundColor = prevBg;
                }

                if (GUI.Button(new Rect(sx - 56, sy - 22, 112, 24), m.label))
                {
                    if (m.kind == "npc") _engine.OpenNpcDialogue(m.id);
                    else _engine.InspectClue(m.id);
                }
            }

            // 3. Minimal Top HUD Strip
            GUILayout.BeginArea(new Rect(14, 12, Screen.width - 28, 42));
            GUILayout.BeginHorizontal("box");
            GUILayout.Label($"{pack.bookTitle} | 偏离 {s.divergence}% | 修正 {s.canonPressure}% | 线索 {s.discoveredClues.Count}/{pack.clues.Count} | 执笔 {s.rewritePower}");
            if (GUILayout.Button(s.mindRead.status == MindReadStatus.Unlocked ? (s.mindRead.enabled ? "读心:开" : "读心:关") : $"读心:{s.mindRead.status}", GUILayout.Width(96)))
                _engine.ToggleMindReadVision();
            if (GUILayout.Button(s.cameraMode == CameraViewMode.ThirdPerson ? "第三人称" : "第一人称", GUILayout.Width(86)))
                _engine.SetCameraMode(s.cameraMode == CameraViewMode.ThirdPerson ? CameraViewMode.FirstPerson : CameraViewMode.ThirdPerson);
            if (GUILayout.Button($"残卷 ({_scriptOpen})", GUILayout.Width(84)))
                _scriptOpen = !_scriptOpen;
            if (s.snapshots.Count > 0 && GUILayout.Button($"回溯 ({s.snapshots.Count})", GUILayout.Width(84)))
                _engine.RewindToSnapshot(s.snapshots[0].id);
            GUILayout.EndHorizontal();
            GUILayout.EndArea();

            // 4. Compact Dialogue Drawer when talking to NPC
            if (!string.IsNullOrEmpty(s.activeNpcId))
            {
                var npc = pack.npcs.Find(n => n.id == s.activeNpcId);
                if (npc != null)
                {
                    var dw = Mathf.Min(760, Screen.width - 40);
                    GUILayout.BeginArea(new Rect((Screen.width - dw) * 0.5f, Screen.height - 235, dw, 220), "box");
                    GUILayout.BeginHorizontal();
                    GUILayout.Label($"<b>{npc.name}</b>（{npc.title}）");
                    if (GUILayout.Button("离开对话", GUILayout.Width(80))) _engine.CloseDialogue();
                    GUILayout.EndHorizontal();

                    var turns = s.conversations[npc.id];
                    if (turns.Count > 0)
                    {
                        var last = turns[turns.Count - 1];
                        GUILayout.Label($"{last.speakerName}：{last.text}");
                        if (mindOn && !string.IsNullOrEmpty(last.innerThought))
                        {
                            GUILayout.Label($"<color=#5eead4>【内心心声】“{last.innerThought}”</color>");
                        }
                    }

                    GUILayout.BeginHorizontal();
                    foreach (var opt in npc.dialogueOptions)
                    {
                        if (opt.requiresMindRead && !mindOn) continue;
                        if (GUILayout.Button(opt.label.Length > 18 ? opt.label.Substring(0, 18) + "…" : opt.label))
                        {
                            _engine.SelectDialogueOption(npc.id, opt);
                        }
                    }
                    GUILayout.EndHorizontal();

                    GUILayout.BeginHorizontal();
                    _freeInput = GUILayout.TextField(_freeInput);
                    if (GUILayout.Button("自由发言", GUILayout.Width(84)) && !string.IsNullOrWhiteSpace(_freeInput))
                    {
                        var text = _freeInput;
                        _freeInput = "";
                        _ = _engine.SendFreeDialogueAsync(npc.id, text);
                    }
                    GUILayout.EndHorizontal();
                    GUILayout.EndArea();
                }
            }
        }
    }
}
