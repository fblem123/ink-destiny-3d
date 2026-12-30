using System.Collections.Generic;
using System.Threading.Tasks;

namespace InkDestiny.Core
{
    public class NarrativeDialogueContext
    {
        public StoryPackData Pack;
        public NpcDef Npc;
        public string UserInput;
        public GameState State;
    }

    public class NarrativeDialogueOutput
    {
        public string Reply = "";
        public string InnerThought = "";
        public int TrustDelta;
        public int SuspicionDelta;
        public int DivergenceDelta;
        public bool MarksContradiction;
        public WorldSceneFlags SetFlag;
        public string NarrativeLog = "";
        public string ProviderId = "";
        public bool UsedLlm;
    }

    public class NarrativeRewriteContext
    {
        public StoryPackData Pack;
        public ScriptBeatDef Beat;
        public string UserDraft;
        public GameState State;
    }

    public class NarrativeRewriteOutput
    {
        public string RewrittenScript = "";
        public string Tag = "自由执笔";
        public string Title = "";
        public int DivergenceDelta;
        public int CanonPressureDelta;
        public Dictionary<string, int> TrustChanges = new Dictionary<string, int>();
        public Dictionary<string, int> SuspicionChanges = new Dictionary<string, int>();
        public WorldSceneFlags WorldFlags;
        public string SceneFeedback = "";
        public string ProviderId = "";
        public bool UsedLlm;
    }

    /// <summary>
    /// Extension Point 1: Pluggable AI / Local Semantic Narrative Provider.
    /// Higher priority runs first; return null to cascade to the next provider.
    /// </summary>
    public interface INarrativeProvider
    {
        string Id { get; }
        string DisplayName { get; }
        int Priority { get; }
        Task<NarrativeDialogueOutput> GenerateDialogueAsync(NarrativeDialogueContext ctx);
        Task<NarrativeRewriteOutput> GenerateRewriteAsync(NarrativeRewriteContext ctx);
    }

    /// <summary>
    /// Extension Point 2: Pluggable StoryPack Loader (Resources JSON / Addressables / Remote Cloud Run API).
    /// </summary>
    public interface IStoryPackLoader
    {
        string LoaderId { get; }
        StoryPackData LoadSync(string storyPackId);
    }

    /// <summary>
    /// Extension Point 3: Pluggable 2D Portrait / Spine / Live2D Renderer Contract.
    /// Allows swapping procedural 2D Guofeng portraits for Spine skeletons or Live2D Cubism rigs
    /// without touching Dialogue or SceneManager code.
    /// </summary>
    public interface IPortrait2DRenderer
    {
        void ShowPortrait(NpcDef npc, NpcEmotionCue? emotion, bool mindReadActive);
        void PulseEmotion(NpcEmotionCue cue);
        void HidePortrait();
    }

    /// <summary>
    /// Extension Point 4: Pluggable Audio Soundscape Driver.
    /// </summary>
    public enum SfxKind
    {
        Click,
        ClueFound,
        Rewrite,
        MindUnlock,
        Ending,
        Contradiction,
        Snapshot,
        Footstep
    }

    public interface IAudioDriver
    {
        void Play(SfxKind kind);
        void SetAmbientMood(WorldMood mood);
        void SetEnabled(bool enabled);
    }

    /// <summary>
    /// Extension Point 5: Bidirectional WebGL / Native Host Bridge Contract.
    /// </summary>
    public interface IHostBridge
    {
        bool IsEmbeddedWebGL { get; }
        void EmitReady(string engineVersion, string pipeline);
        void EmitNpcClicked(string npcId);
        void EmitClueClicked(string clueId);
        void EmitMarkersUpdated(List<ProjectedMarkerData> markers);
    }
}
