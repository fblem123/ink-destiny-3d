using System;
using System.Collections.Generic;

namespace InkDestiny.Core
{
    public enum MindReadStatus
    {
        Locked,
        Resonating,
        Unlocked
    }

    public enum CameraViewMode
    {
        ThirdPerson,
        FirstPerson
    }

    public enum WorldMood
    {
        Moonlit,
        Tense,
        Exposed,
        Triumph,
        Eclipse
    }

    public enum NpcEmotionCue
    {
        Shock,
        Trust,
        Alert
    }

    [Serializable]
    public class FateOriginDef
    {
        public string id = "";
        public string name = "";
        public string subtitle = "";
        public string badge = "";
        public string description = "";
        public string perkSummary = "";
        public string mindReadHint = "";
        public string accentColor = "#ebc883";
        public int initialRewritePower = 3;
        public int initialDivergence = 8;
        public float rewriteDivergenceMultiplier = 1f;
        public float rewritePressureMultiplier = 1f;
    }

    [Serializable]
    public class WorldSceneFlags
    {
        public string mood = "moonlit";
        public bool wineSwapped;
        public bool wineShattered;
        public bool guardsAlerted;
        public bool allianceWithLu;
        public bool linExposed;
        public bool secretRevealed;

        public WorldSceneFlags Clone()
        {
            return new WorldSceneFlags
            {
                mood = mood,
                wineSwapped = wineSwapped,
                wineShattered = wineShattered,
                guardsAlerted = guardsAlerted,
                allianceWithLu = allianceWithLu,
                linExposed = linExposed,
                secretRevealed = secretRevealed
            };
        }

        public void MergeFrom(WorldSceneFlags patch)
        {
            if (patch == null) return;
            if (!string.IsNullOrEmpty(patch.mood)) mood = patch.mood;
            if (patch.wineSwapped) wineSwapped = true;
            if (patch.wineShattered) wineShattered = true;
            if (patch.guardsAlerted) guardsAlerted = true;
            if (patch.allianceWithLu) allianceWithLu = true;
            if (patch.linExposed) linExposed = true;
            if (patch.secretRevealed) secretRevealed = true;
        }

        public WorldMood GetMoodEnum()
        {
            switch ((mood ?? "moonlit").ToLowerInvariant())
            {
                case "tense": return WorldMood.Tense;
                case "exposed": return WorldMood.Exposed;
                case "triumph": return WorldMood.Triumph;
                case "eclipse": return WorldMood.Eclipse;
                default: return WorldMood.Moonlit;
            }
        }
    }

    [Serializable]
    public class ClueDef
    {
        public string id = "";
        public string name = "";
        public string subtitle = "";
        public float[] position = new float[3];
        public string color = "#ebc883";
        public string meshType = "default";
        public string worldStateReaction = "";
        public string summary = "";
        public string detail = "";
        public string plotHint = "";
        public bool keyClue;
        public bool triggersResonance;
    }

    [Serializable]
    public class DialogueOption
    {
        public string id = "";
        public string label = "";
        public string tone = "probe";
        public string requiresClueId = "";
        public bool requiresMindRead;
        public string npcReply = "";
        public string innerThought = "";
        public int trustDelta;
        public int suspicionDelta;
        public int divergenceDelta;
        public bool marksContradiction;
        public WorldSceneFlags setFlag;
        public string narrativeLog = "";
    }

    [Serializable]
    public class ClueReaction
    {
        public string reply = "";
        public string thought = "";
        public int trustDelta;
        public int suspicionDelta;
        public int divergenceDelta;
        public bool marksContradiction;
        public WorldSceneFlags setFlag;
        public string narrativeLog = "";
    }

    [Serializable]
    public class NpcIntentReactionRule
    {
        public List<string> intents = new List<string>();
        public int trustDelta;
        public int suspicionDelta;
        public int divergenceDelta;
        public bool marksContradiction;
        public WorldSceneFlags setFlag;
    }

    [Serializable]
    public class FreeReplyPersona
    {
        public string poisonReply = "";
        public string poisonThought = "";
        public string exposeReply = "";
        public string exposeThought = "";
        public string allyReply = "";
        public string allyThought = "";
        public string threatReply = "";
        public string threatThought = "";
        public string softReply = "";
        public string softThought = "";
        public string metaReply = "";
        public string metaThought = "";
        public string fallbackReply = "";
        public string fallbackThought = "";
    }

    [Serializable]
    public class NpcDef
    {
        public string id = "";
        public string name = "";
        public string title = "";
        public string roleTag = "";
        public string avatarColor = "#3b4f78";
        public string accentColor = "#ebc883";
        public string robeColor = "#1e2942";
        public string sashColor = "#d4af37";
        public string hairStyle = "crown";
        public string gender = "female";
        public string expression = "gentle";
        public string propType = "none";
        public float[] position = new float[3];
        public float rotationY;
        public string publicBio = "";
        public string hiddenSecret = "";
        public string greeting = "";
        public string greetingThought = "";
        public List<string> ambientThoughts = new List<string>();
        public int initialTrust = 40;
        public int initialSuspicion = 40;
        public List<DialogueOption> dialogueOptions = new List<DialogueOption>();
        public Dictionary<string, ClueReaction> clueReactions = new Dictionary<string, ClueReaction>();
        public List<NpcIntentReactionRule> intentReactionRules = new List<NpcIntentReactionRule>();
        public FreeReplyPersona freeReplyPersona = new FreeReplyPersona();
    }

    [Serializable]
    public class RewritePreset
    {
        public string id = "";
        public string title = "";
        public string tag = "";
        public string description = "";
        public string rewrittenScript = "";
        public int divergenceDelta;
        public int canonPressureDelta;
        public Dictionary<string, int> trustChanges = new Dictionary<string, int>();
        public Dictionary<string, int> suspicionChanges = new Dictionary<string, int>();
        public WorldSceneFlags worldFlags;
        public string sceneFeedback = "";
        public string endingTag = "";
    }

    [Serializable]
    public class ScriptBeatDef
    {
        public string id = "";
        public int actNumber = 1;
        public string actTitle = "";
        public string timeLabel = "";
        public string originalText = "";
        public string redactedText = "";
        public List<string> revealByClueIds = new List<string>();
        public string revealByOrigin = "";
        public bool rewritable = true;
        public int minCluesToRewrite = 1;
        public List<RewritePreset> presetRewrites = new List<RewritePreset>();
    }

    [Serializable]
    public class EndingDef
    {
        public string id = "";
        public string title = "";
        public string subtitle = "";
        public string badge = "";
        public string tone = "gold";
        public string summary = "";
        public string epilogue = "";
    }

    [Serializable]
    public class MindReadRuleConfig
    {
        public string primaryOriginId = "lingxi";
        public string resonanceClueId = "clue_jade";
        public int hiddenBreakthroughKeyClues = 3;
        public int hiddenBreakthroughDivergence = 55;
        public string primaryRouteTitle = "";
        public string primaryStepClueLabel = "";
        public string primaryStepContradictionLabel = "";
        public string primaryUnlockReason = "";
        public string hiddenUnlockReason = "";
        public string resonanceClueLog = "";
        public string resonanceContradictionLog = "";
        public string primaryUnlockLog = "";
        public string hiddenUnlockLog = "";
    }

    [Serializable]
    public class CustomRewriteRule
    {
        public string pattern = "";
        public string tag = "";
        public int divergenceBonus;
        public int pressureBonus;
        public Dictionary<string, int> trustChanges = new Dictionary<string, int>();
        public WorldSceneFlags worldFlags;
        public string feedback = "";
    }

    [Serializable]
    public class StoryPackData
    {
        public string id = "";
        public string genre = "";
        public string sceneThemeId = "pavilion_night";
        public string bookTitle = "";
        public string chapterTitle = "";
        public string protagonistName = "";
        public string protagonistRole = "";
        public string synopsis = "";
        public List<FateOriginDef> origins = new List<FateOriginDef>();
        public List<ClueDef> clues = new List<ClueDef>();
        public List<NpcDef> npcs = new List<NpcDef>();
        public List<ScriptBeatDef> beats = new List<ScriptBeatDef>();
        public List<EndingDef> endings = new List<EndingDef>();
        public MindReadRuleConfig mindReadRules = new MindReadRuleConfig();
        public List<CustomRewriteRule> customRewriteRules = new List<CustomRewriteRule>();
    }

    [Serializable]
    public class MindReadState
    {
        public MindReadStatus status = MindReadStatus.Locked;
        public bool enabled;
        public string unlockReason = "";
        public bool inspectedJade;
        public bool sawContradiction;
        public bool justUnlockedBanner;
    }

    [Serializable]
    public class NpcRuntimeState
    {
        public string id = "";
        public int trust;
        public int suspicion;
        public int talkedCount;
        public List<string> usedOptionIds = new List<string>();
        public List<string> presentedClueIds = new List<string>();
    }

    [Serializable]
    public class ScriptBeatState
    {
        public string id = "";
        public bool revealedRedacted;
        public bool rewritten;
        public string rewrittenText = "";
        public string rewriteTag = "";
        public string rewriteTitle = "";
        public bool isCustomRewrite;
    }

    [Serializable]
    public class ChatTurn
    {
        public string id = "";
        public string speaker = "";
        public string speakerName = "";
        public string text = "";
        public string innerThought = "";
        public string clueUsedName = "";
        public long timestamp;
    }

    [Serializable]
    public class RewriteRecord
    {
        public string beatId = "";
        public string actTitle = "";
        public string originalText = "";
        public string rewrittenText = "";
        public string tag = "";
        public bool isCustom;
        public int divergenceAfter;
    }

    [Serializable]
    public class GameSnapshot
    {
        public string id = "";
        public string label = "";
        public long createdAt;
        public int actNumber;
        public int divergence;
        public int rewrittenCount;
        public string stateJson = "";
    }

    [Serializable]
    public class ProjectedMarkerData
    {
        public string id = "";
        public string kind = "npc";
        public float x;
        public float y;
        public bool visible;
        public float distance;
        public string label = "";
        public string sublabel = "";
        public string accentColor = "#ebc883";
        public string thought;
        public bool collected;
        public bool isFocused;
    }

    [Serializable]
    public class GameState
    {
        public string storyPackId = "phoenix-banquet-v1";
        public bool started;
        public string originId = "";
        public CameraViewMode cameraMode = CameraViewMode.ThirdPerson;
        public bool audioEnabled = true;
        public int divergence = 5;
        public int canonPressure = 72;
        public int rewritePower = 3;
        public int currentAct = 1;
        public List<string> discoveredClues = new List<string>();
        public string activeClueModalId = "";
        public string activeNpcId = "";
        public MindReadState mindRead = new MindReadState();
        public WorldSceneFlags worldFlags = new WorldSceneFlags();
        public Dictionary<string, NpcRuntimeState> npcs = new Dictionary<string, NpcRuntimeState>();
        public Dictionary<string, ScriptBeatState> beats = new Dictionary<string, ScriptBeatState>();
        public Dictionary<string, List<ChatTurn>> conversations = new Dictionary<string, List<ChatTurn>>();
        public List<RewriteRecord> rewriteHistory = new List<RewriteRecord>();
        public List<string> eventLog = new List<string>();
        public string endingId = "";
        public List<GameSnapshot> snapshots = new List<GameSnapshot>();
    }
}
