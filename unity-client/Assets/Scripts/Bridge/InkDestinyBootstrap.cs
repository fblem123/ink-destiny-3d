using InkDestiny.Core;
using InkDestiny.Engine;
using InkDestiny.Scene2D3D;
using InkDestiny.UI;
using Newtonsoft.Json;
using UnityEngine;

namespace InkDestiny.Bridge
{
    /// <summary>
    /// Single-entry Composition Root for the Unity 2022.3 LTS Real-Time 2D/3D Engine.
    /// Automatically wires registries, loads isomorphic StoryPack JSON, boots URP 2D/3D scene,
    /// activates WebGL bridge if embedded in React Web, or activates standalone overlay in Editor/PC/Mobile.
    /// </summary>
    public sealed class InkDestinyBootstrap : MonoBehaviour
    {
        [Header("Story Pack & Cloud Run Backend")]
        [SerializeField] private string defaultStoryPackId = "phoenix-banquet-v1";
        [SerializeField] private string cloudRunApiBaseUrl = "https://ink-destiny-game.cloud.run";

        public StoryPackRegistry PackRegistry { get; private set; }
        public NarrativeProviderRegistry ProviderRegistry { get; private set; }
        public SceneThemeRegistry ThemeRegistry { get; private set; }
        public TypedEventBus EventBus { get; private set; }
        public GameStore Store { get; private set; }
        public StoryEngine StoryEngine { get; private set; }

        private void Awake()
        {
            Application.targetFrameRate = 60;

            // 1. Initialize Extensible Registries
            PackRegistry = new StoryPackRegistry();
            ProviderRegistry = new NarrativeProviderRegistry();
            ThemeRegistry = new SceneThemeRegistry();
            EventBus = new TypedEventBus();

            // 2. Load Isomorphic StoryPack JSON from Resources/StoryPacks/
            var jsonAsset = Resources.Load<TextAsset>($"StoryPacks/{defaultStoryPackId}");
            if (jsonAsset == null)
            {
                Debug.LogError($"[InkDestinyBootstrap] Missing Resources/StoryPacks/{defaultStoryPackId}.json");
                return;
            }
            var pack = JsonConvert.DeserializeObject<StoryPackData>(jsonAsset.text);
            PackRegistry.Register(pack, isDefault: true);

            // 3. Register Pluggable Narrative Providers (Cloud Run Gemini -> Offline Semantic)
            var cloudProvider = new CloudRunNarrativeProvider(cloudRunApiBaseUrl);
            ProviderRegistry.Register(cloudProvider);
            ProviderRegistry.Register(new LocalSemanticProvider());

            // 4. Register Pluggable 3D Scene Themes
            ThemeRegistry.Register(new PavilionWorldBuilder(), isDefault: true);

            // 5. Create Core GameStore, Audio Synthesizer, and StoryEngine
            var audioGo = new GameObject("PentatonicAudioEngine");
            audioGo.transform.SetParent(transform, false);
            var audioEngine = audioGo.AddComponent<PentatonicAudioEngine>();

            Store = new GameStore(PackRegistry);
            StoryEngine = new StoryEngine(Store, EventBus, ProviderRegistry, audioEngine);

            // 6. Create 2D Portrait Stage (IPortrait2DRenderer — ready for Sprite/Spine/Live2D)
            var portraitGo = new GameObject("HybridPortrait2DStage");
            portraitGo.transform.SetParent(transform, false);
            var portraitStage = portraitGo.AddComponent<HybridPortrait2DStage>();

            // 7. Create WebGL Bridge Controller (GameObject name MUST be "InkDestinyBridge")
            var bridgeGo = new GameObject("InkDestinyBridge");
            var bridge = bridgeGo.AddComponent<WebGLBridgeController>();
            bridge.Initialize(EventBus, PackRegistry, cloudProvider, portraitStage);

            // 8. Spawn 2D/3D Scene Manager
            var sceneGo = new GameObject("Scene2D3DManager");
            sceneGo.transform.SetParent(transform, false);
            var sceneManager = sceneGo.AddComponent<Scene2D3DManager>();
            sceneManager.Initialize(EventBus, ThemeRegistry, pack, bridge);

            // Reload 3D theme if story pack changes dynamically
            EventBus.Subscribe<StoryPackChangedEvent>(e =>
            {
                var nextPack = PackRegistry.Get(e.StoryPackId);
                sceneManager.LoadStoryPackScene(nextPack);
            });

            // 9. Mode-Aware UI Wiring:
            //    - Embedded inside React WebGL -> React renders HUD/ScriptPanel/DialogueDrawer; Unity emits events
            //    - Standalone (Unity Editor / PC / Mobile) -> activate built-in StandaloneOverlayController
            if (bridge.IsEmbeddedWebGL)
            {
                bridge.EmitReady(Application.unityVersion, "URP-14");
            }
            else
            {
                EventBus.Subscribe<NpcClickedEvent>(e =>
                {
                    StoryEngine.OpenNpcDialogue(e.NpcId);
                    var npc = Store.ActivePack.npcs.Find(n => n.id == e.NpcId);
                    var mindOn = Store.State.mindRead.status == MindReadStatus.Unlocked && Store.State.mindRead.enabled;
                    portraitStage.ShowPortrait(npc, null, mindOn);
                });
                EventBus.Subscribe<ClueClickedEvent>(e => StoryEngine.InspectClue(e.ClueId));
                EventBus.Subscribe<FocusNpcEvent>(e =>
                {
                    if (string.IsNullOrEmpty(e.NpcId)) portraitStage.HidePortrait();
                });

                var standaloneGo = new GameObject("StandaloneOverlay");
                standaloneGo.transform.SetParent(transform, false);
                var overlay = standaloneGo.AddComponent<StandaloneOverlayController>();
                overlay.Initialize(Store, StoryEngine, EventBus);
            }
        }
    }
}
