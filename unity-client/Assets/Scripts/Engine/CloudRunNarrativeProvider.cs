using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using InkDestiny.Core;
using Newtonsoft.Json;
using UnityEngine.Networking;

namespace InkDestiny.Engine
{
    /// <summary>
    /// Connects Unity 2022.3 LTS (WebGL / Mobile / Desktop) directly to the shared
    /// Google Cloud Run backend (/api/dialogue, /api/rewrite, /api/saves/:slotId).
    /// </summary>
    public sealed class CloudRunNarrativeProvider : INarrativeProvider
    {
        public string Id => "cloud-run-gemini";
        public string DisplayName => "Google Cloud Run Vertex AI / Gemini 云端叙事引擎";
        public int Priority => 50;

        private string _apiBaseUrl;

        public CloudRunNarrativeProvider(string apiBaseUrl = "https://ink-destiny-game.cloud.run")
        {
            _apiBaseUrl = (apiBaseUrl ?? "").TrimEnd('/');
        }

        public void SetBaseUrl(string url)
        {
            if (!string.IsNullOrWhiteSpace(url))
            {
                _apiBaseUrl = url.TrimEnd('/');
            }
        }

        private class CloudDialoguePayload
        {
            public string npcName;
            public string npcTitle;
            public string roleTag;
            public string publicBio;
            public string hiddenSecret;
            public int trust;
            public int suspicion;
            public int divergence;
            public List<string> discoveredClues;
            public string userInput;
        }

        private class CloudDialogueResponse
        {
            public bool fallback;
            public CloudDialogueInner result;
        }

        private class CloudDialogueInner
        {
            public string reply;
            public string innerThought;
            public int trustDelta;
            public int suspicionDelta;
            public int divergenceDelta;
            public bool marksContradiction;
        }

        private class CloudRewritePayload
        {
            public string actTitle;
            public string originalText;
            public string userDraft;
            public int divergence;
        }

        private class CloudRewriteResponse
        {
            public bool fallback;
            public CloudRewriteInner result;
        }

        private class CloudRewriteInner
        {
            public string rewrittenScript;
            public string tag;
            public string sceneFeedback;
        }

        private static Task<string> SendJsonAsync(string url, string method, string jsonBody)
        {
            var tcs = new TaskCompletionSource<string>();
            var req = new UnityWebRequest(url, method);
            if (!string.IsNullOrEmpty(jsonBody))
            {
                req.uploadHandler = new UploadHandlerRaw(Encoding.UTF8.GetBytes(jsonBody));
            }
            req.downloadHandler = new DownloadHandlerBuffer();
            req.SetRequestHeader("Content-Type", "application/json");
            req.timeout = 12;

            var op = req.SendWebRequest();
            op.completed += _ =>
            {
                if (req.result == UnityWebRequest.Result.Success)
                {
                    tcs.TrySetResult(req.downloadHandler.text);
                }
                else
                {
                    tcs.TrySetResult(null);
                }
                req.Dispose();
            };
            return tcs.Task;
        }

        public async Task<NarrativeDialogueOutput> GenerateDialogueAsync(NarrativeDialogueContext ctx)
        {
            if (string.IsNullOrEmpty(_apiBaseUrl)) return null;

            var npcState = ctx.State.npcs.TryGetValue(ctx.Npc.id, out var st) ? st : null;
            var clueNames = ctx.State.discoveredClues
                .Select(id => ctx.Pack.clues.FirstOrDefault(c => c.id == id)?.name)
                .Where(n => !string.IsNullOrEmpty(n))
                .ToList();

            var body = JsonConvert.SerializeObject(new CloudDialoguePayload
            {
                npcName = ctx.Npc.name,
                npcTitle = ctx.Npc.title,
                roleTag = ctx.Npc.roleTag,
                publicBio = ctx.Npc.publicBio,
                hiddenSecret = ctx.Npc.hiddenSecret,
                trust = npcState?.trust ?? 50,
                suspicion = npcState?.suspicion ?? 50,
                divergence = ctx.State.divergence,
                discoveredClues = clueNames,
                userInput = ctx.UserInput
            });

            var raw = await SendJsonAsync($"{_apiBaseUrl}/api/dialogue", "POST", body);
            if (string.IsNullOrEmpty(raw)) return null;

            var parsed = JsonConvert.DeserializeObject<CloudDialogueResponse>(raw);
            if (parsed == null || parsed.fallback || parsed.result == null) return null;

            return new NarrativeDialogueOutput
            {
                Reply = parsed.result.reply,
                InnerThought = parsed.result.innerThought,
                TrustDelta = parsed.result.trustDelta,
                SuspicionDelta = parsed.result.suspicionDelta,
                DivergenceDelta = parsed.result.divergenceDelta,
                MarksContradiction = parsed.result.marksContradiction,
                NarrativeLog = $"【云端 Gemini 演绎】{ctx.Npc.name}对你的临场台词作出了动态回应！",
                ProviderId = Id,
                UsedLlm = true
            };
        }

        public async Task<NarrativeRewriteOutput> GenerateRewriteAsync(NarrativeRewriteContext ctx)
        {
            if (string.IsNullOrEmpty(_apiBaseUrl)) return null;

            var body = JsonConvert.SerializeObject(new CloudRewritePayload
            {
                actTitle = ctx.Beat.actTitle,
                originalText = ctx.Beat.originalText,
                userDraft = ctx.UserDraft,
                divergence = ctx.State.divergence
            });

            var raw = await SendJsonAsync($"{_apiBaseUrl}/api/rewrite", "POST", body);
            if (string.IsNullOrEmpty(raw)) return null;

            var parsed = JsonConvert.DeserializeObject<CloudRewriteResponse>(raw);
            if (parsed == null || parsed.fallback || parsed.result == null) return null;

            var localBase = LocalSemanticProvider.AnalyzeCustomScript(ctx);
            localBase.RewrittenScript = parsed.result.rewrittenScript;
            if (!string.IsNullOrEmpty(parsed.result.tag)) localBase.Tag = parsed.result.tag;
            if (!string.IsNullOrEmpty(parsed.result.sceneFeedback)) localBase.SceneFeedback = parsed.result.sceneFeedback;
            localBase.ProviderId = Id;
            localBase.UsedLlm = true;
            return localBase;
        }

        public async Task<bool> SaveCloudSlotAsync(string slotId, GameState state, StoryPackData pack)
        {
            if (string.IsNullOrEmpty(_apiBaseUrl)) return false;
            var payload = JsonConvert.SerializeObject(new
            {
                slotId,
                bookTitle = pack.bookTitle,
                originId = state.originId,
                divergence = state.divergence,
                canonPressure = state.canonPressure,
                mindReadStatus = state.mindRead.status.ToString().ToLowerInvariant(),
                payloadJson = JsonConvert.SerializeObject(state)
            });
            var raw = await SendJsonAsync($"{_apiBaseUrl}/api/saves/{Uri.EscapeDataString(slotId)}", "PUT", payload);
            return !string.IsNullOrEmpty(raw);
        }

        public async Task<GameState> LoadCloudSlotAsync(string slotId)
        {
            if (string.IsNullOrEmpty(_apiBaseUrl)) return null;
            var raw = await SendJsonAsync($"{_apiBaseUrl}/api/saves/{Uri.EscapeDataString(slotId)}", "GET", null);
            if (string.IsNullOrEmpty(raw)) return null;
            try
            {
                var wrapper = JsonConvert.DeserializeObject<CloudSaveDocWrapper>(raw);
                if (wrapper?.doc == null || string.IsNullOrEmpty(wrapper.doc.payloadJson)) return null;
                return JsonConvert.DeserializeObject<GameState>(wrapper.doc.payloadJson);
            }
            catch
            {
                return null;
            }
        }

        private class CloudSaveDocWrapper
        {
            public CloudSaveDoc doc;
        }

        private class CloudSaveDoc
        {
            public string payloadJson;
        }
    }
}
