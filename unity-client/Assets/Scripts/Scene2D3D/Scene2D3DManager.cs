using System;
using System.Collections.Generic;
using InkDestiny.Core;
using UnityEngine;
using UnityEngine.EventSystems;

namespace InkDestiny.Scene2D3D
{
    /// <summary>
    /// Master Unity Real-Time 2D/3D Scene Orchestrator.
    /// Connects SceneThemeRegistry, CharacterActor2D3D, CluePropActor, HybridCameraRig,
    /// raycast interaction, and 3D->2D screen-space projection for both UGUI overlays and WebGL React HUD.
    /// </summary>
    public sealed class Scene2D3DManager : MonoBehaviour
    {
        private TypedEventBus _bus;
        private SceneThemeRegistry _themeRegistry;
        private IHostBridge _hostBridge;
        private Camera _mainCamera;
        private HybridCameraRig _cameraRig;
        private ISceneWorldHandle _world;
        private Transform _playerAvatar;

        private readonly Dictionary<string, CharacterActor2D3D> _npcs = new Dictionary<string, CharacterActor2D3D>();
        private readonly Dictionary<string, CluePropActor> _clues = new Dictionary<string, CluePropActor>();
        private readonly List<Action> _unsubscribers = new List<Action>();
        private readonly List<ProjectedMarkerData> _markerBuffer = new List<ProjectedMarkerData>();

        private WorldSceneFlags _activeFlags = new WorldSceneFlags();
        private bool _mindReadActive;
        private bool _started;
        private List<string> _discoveredClues = new List<string>();
        private string _focusedNpcId;
        private string _focusedClueId;
        private float _lastMarkerEmit;

        public void Initialize(
            TypedEventBus bus,
            SceneThemeRegistry themeRegistry,
            StoryPackData initialPack,
            IHostBridge hostBridge)
        {
            _bus = bus;
            _themeRegistry = themeRegistry;
            _hostBridge = hostBridge;

            _mainCamera = Camera.main;
            if (_mainCamera == null)
            {
                var camGo = new GameObject("Main Camera");
                camGo.tag = "MainCamera";
                _mainCamera = camGo.AddComponent<Camera>();
                camGo.AddComponent<AudioListener>();
            }
            _mainCamera.fieldOfView = 46f;
            _mainCamera.nearClipPlane = 0.1f;
            _mainCamera.farClipPlane = 130f;
            _mainCamera.clearFlags = CameraClearFlags.SolidColor;
            _mainCamera.backgroundColor = new Color(0.035f, 0.055f, 0.105f);

            _playerAvatar = BuildLightweightPlayerAvatar();
            _cameraRig = gameObject.AddComponent<HybridCameraRig>();

            LoadStoryPackScene(initialPack);

            _unsubscribers.Add(_bus.Subscribe<CameraModeChangedEvent>(e => _cameraRig.SetMode(e.Mode)));
            _unsubscribers.Add(_bus.Subscribe<FocusNpcEvent>(e =>
            {
                _focusedNpcId = e.NpcId;
                if (string.IsNullOrEmpty(e.NpcId))
                {
                    if (string.IsNullOrEmpty(_focusedClueId)) _cameraRig.ClearFocus();
                    return;
                }
                if (_npcs.TryGetValue(e.NpcId, out var actor))
                {
                    _cameraRig.FocusOn(actor.transform.position, 2.65f, 1.52f, 1.15f);
                }
            }));
            _unsubscribers.Add(_bus.Subscribe<FocusClueEvent>(e =>
            {
                _focusedClueId = e.ClueId;
                if (string.IsNullOrEmpty(e.ClueId))
                {
                    if (string.IsNullOrEmpty(_focusedNpcId)) _cameraRig.ClearFocus();
                    return;
                }
                if (_clues.TryGetValue(e.ClueId, out var actor))
                {
                    _cameraRig.FocusOn(actor.transform.position, 1.72f, 0.72f, 0.25f);
                }
            }));
            _unsubscribers.Add(_bus.Subscribe<NavigateToEvent>(e =>
            {
                _cameraRig.SetMoveTarget(new Vector3(e.X, e.Y, e.Z));
            }));
            _unsubscribers.Add(_bus.Subscribe<NpcEmotionEvent>(e =>
            {
                if (_npcs.TryGetValue(e.NpcId, out var actor)) actor.TriggerEmotion(e.Cue);
            }));
            _unsubscribers.Add(_bus.Subscribe<WorldUpdatedEvent>(e =>
            {
                _activeFlags = e.Flags ?? new WorldSceneFlags();
                _mindReadActive = e.MindReadActive;
                _discoveredClues = e.DiscoveredClues ?? new List<string>();
                _started = e.Started;
                _world?.SyncFlags(_activeFlags, _mindReadActive);
            }));
            _unsubscribers.Add(_bus.Subscribe<RewritePulseEvent>(_ => _world?.TriggerRewritePulse()));
            _unsubscribers.Add(_bus.Subscribe<MindUnlockPulseEvent>(_ => _world?.TriggerMindPulse()));
            _unsubscribers.Add(_bus.Subscribe<ResetPlayerEvent>(_ =>
            {
                _focusedNpcId = null;
                _focusedClueId = null;
                _cameraRig.ResetRig();
            }));
        }

        public void LoadStoryPackScene(StoryPackData pack)
        {
            _world?.Dispose();
            foreach (var n in _npcs.Values) Destroy(n.gameObject);
            foreach (var c in _clues.Values) Destroy(c.gameObject);
            _npcs.Clear();
            _clues.Clear();

            var builder = _themeRegistry.Resolve(pack.sceneThemeId);
            _world = builder.Build(transform, pack);
            _cameraRig.Initialize(_mainCamera, _playerAvatar, _world.Colliders);

            foreach (var npcDef in pack.npcs)
            {
                var go = new GameObject($"NpcActor_{npcDef.id}");
                go.transform.SetParent(transform, false);
                var actor = go.AddComponent<CharacterActor2D3D>();
                actor.Initialize(npcDef);
                _npcs[npcDef.id] = actor;
            }

            foreach (var clueDef in pack.clues)
            {
                var go = new GameObject($"ClueActor_{clueDef.id}");
                go.transform.SetParent(transform, false);
                var actor = go.AddComponent<CluePropActor>();
                actor.Initialize(clueDef);
                _clues[clueDef.id] = actor;
            }
        }

        private Transform BuildLightweightPlayerAvatar()
        {
            var root = new GameObject("PlayerAvatar_ShenQingci").transform;
            root.SetParent(transform, false);
            var lit = Shader.Find("InkDestiny/URP/GuofengSilkToon")
                   ?? Shader.Find("Universal Render Pipeline/Lit")
                   ?? Shader.Find("Standard");
            var crimson = new Material(lit) { color = new Color(0.58f, 0.16f, 0.23f) };
            var ivory = new Material(lit) { color = new Color(0.95f, 0.91f, 0.82f) };
            var skin = new Material(Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard")) { color = new Color(0.97f, 0.88f, 0.81f) };

            void Part(PrimitiveType t, Vector3 p, Vector3 s, Material m)
            {
                var g = GameObject.CreatePrimitive(t);
                g.transform.SetParent(root, false);
                g.transform.localPosition = p;
                g.transform.localScale = s;
                DestroyImmediate(g.GetComponent<Collider>());
                g.GetComponent<MeshRenderer>().sharedMaterial = m;
            }

            Part(PrimitiveType.Cylinder, new Vector3(0, 0.47f, 0), new Vector3(0.68f, 0.47f, 0.65f), crimson);
            Part(PrimitiveType.Cylinder, new Vector3(0, 1.13f, 0), new Vector3(0.38f, 0.25f, 0.34f), ivory);
            Part(PrimitiveType.Sphere, new Vector3(0, 1.54f, 0), new Vector3(0.30f, 0.32f, 0.30f), skin);
            return root;
        }

        private void Update()
        {
            var dt = Mathf.Min(Time.deltaTime, 0.05f);
            var elapsed = Time.time;

            var canMove = _started && string.IsNullOrEmpty(_focusedNpcId) && string.IsNullOrEmpty(_focusedClueId);
            _cameraRig.Tick(elapsed, dt, _started, canMove);
            _world?.Tick(elapsed, dt);

            foreach (var kv in _npcs)
            {
                kv.Value.Tick(elapsed, dt, _cameraRig.PlayerPos, _mindReadActive, kv.Key == _focusedNpcId, _activeFlags);
            }
            foreach (var kv in _clues)
            {
                kv.Value.Tick(elapsed, dt, _discoveredClues.Contains(kv.Key), _activeFlags);
            }

            HandlePointerRaycast(canMove);

            if (_started && elapsed - _lastMarkerEmit > 0.03f)
            {
                _lastMarkerEmit = elapsed;
                ProjectAndEmitMarkers(elapsed);
            }
        }

        private void HandlePointerRaycast(bool canMove)
        {
            if (!_started || _mainCamera == null) return;
            if (EventSystem.current != null && EventSystem.current.IsPointerOverGameObject()) return;

            if (Input.GetMouseButtonUp(0) && !_cameraRig.DidDragSincePointerDown)
            {
                var ray = _mainCamera.ScreenPointToRay(Input.mousePosition);
                if (Physics.Raycast(ray, out var hit, 60f))
                {
                    var npc = hit.collider.GetComponent<CharacterActor2D3D>();
                    if (npc != null)
                    {
                        _bus.Publish(new NpcClickedEvent { NpcId = npc.Def.id });
                        _hostBridge?.EmitNpcClicked(npc.Def.id);
                        return;
                    }
                    var clue = hit.collider.GetComponent<CluePropActor>();
                    if (clue != null)
                    {
                        _bus.Publish(new ClueClickedEvent { ClueId = clue.Def.id });
                        _hostBridge?.EmitClueClicked(clue.Def.id);
                        return;
                    }
                    if (canMove && hit.collider.CompareTag("InkWalkable"))
                    {
                        _cameraRig.SetMoveTarget(hit.point);
                    }
                }
            }
        }

        private void ProjectAndEmitMarkers(float elapsed)
        {
            _markerBuffer.Clear();

            foreach (var kv in _npcs)
            {
                var actor = kv.Value;
                var wp = actor.HeadMarkerAnchor.position;
                var vp = _mainCamera.WorldToViewportPoint(wp);
                var dist = Vector3.Distance(_mainCamera.transform.position, wp);
                var onScreen = vp.z > 0.1f && vp.x > 0.05f && vp.x < 0.95f && vp.y > 0.08f && vp.y < 0.90f && dist < 25f;

                string thought = null;
                if (_mindReadActive && _focusedNpcId != kv.Key && actor.Def.ambientThoughts != null && actor.Def.ambientThoughts.Count > 0)
                {
                    var idx = Mathf.FloorToInt(elapsed / 7.2f + actor.Def.position[0] + 10f);
                    thought = actor.Def.ambientThoughts[Mathf.Abs(idx) % actor.Def.ambientThoughts.Count];
                }

                _markerBuffer.Add(new ProjectedMarkerData
                {
                    id = kv.Key,
                    kind = "npc",
                    x = vp.x * 100f,
                    y = (1f - vp.y) * 100f,
                    visible = onScreen,
                    distance = dist,
                    label = actor.Def.name,
                    sublabel = actor.Def.title,
                    accentColor = actor.Def.accentColor,
                    thought = thought,
                    isFocused = _focusedNpcId == kv.Key
                });
            }

            foreach (var kv in _clues)
            {
                var actor = kv.Value;
                var wp = actor.MarkerAnchor.position;
                var vp = _mainCamera.WorldToViewportPoint(wp);
                var dist = Vector3.Distance(_mainCamera.transform.position, wp);
                var onScreen = vp.z > 0.1f && vp.x > 0.05f && vp.x < 0.95f && vp.y > 0.08f && vp.y < 0.90f && dist < 18f && string.IsNullOrEmpty(_focusedNpcId);
                var collected = _discoveredClues.Contains(kv.Key);

                _markerBuffer.Add(new ProjectedMarkerData
                {
                    id = kv.Key,
                    kind = "clue",
                    x = vp.x * 100f,
                    y = (1f - vp.y) * 100f,
                    visible = onScreen,
                    distance = dist,
                    label = actor.Def.name,
                    sublabel = collected ? "已查验" : "线索物",
                    accentColor = actor.Def.color,
                    collected = collected
                });
            }

            _bus.Publish(new MarkersUpdatedEvent { Markers = _markerBuffer });
            _hostBridge?.EmitMarkersUpdated(_markerBuffer);
        }

        private void OnDestroy()
        {
            foreach (var unsub in _unsubscribers) unsub?.Invoke();
            _unsubscribers.Clear();
            _world?.Dispose();
        }
    }
}
