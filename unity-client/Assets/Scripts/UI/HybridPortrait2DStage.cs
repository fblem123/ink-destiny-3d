using System.Collections.Generic;
using InkDestiny.Core;
using UnityEngine;
using UnityEngine.UI;

namespace InkDestiny.UI
{
    /// <summary>
    /// 2D Character Portrait Stage conforming to IPortrait2DRenderer.
    /// Displays an animated 2D Guofeng portrait card during dialogue with cyan-jade Mind-Read rim glow,
    /// emotion recoil/nod tweening, and direct Sprite / Spine / Live2D plug-in extensibility.
    /// </summary>
    public sealed class HybridPortrait2DStage : MonoBehaviour, IPortrait2DRenderer
    {
        [Header("Optional Artist 2D Sprites (Keyed by NpcId; falls back to procedural calligraphy crest)")]
        [SerializeField] private List<NpcPortraitBinding> portraitBindings = new List<NpcPortraitBinding>();

        [System.Serializable]
        public struct NpcPortraitBinding
        {
            public string npcId;
            public Sprite sprite;
        }

        private CanvasGroup _group;
        private RectTransform _cardRect;
        private Image _portraitImage;
        private Image _auraFrame;
        private Text _nameText;
        private Text _roleText;

        private float _targetAlpha;
        private float _emotionTimer;
        private NpcEmotionCue _emotionCue;
        private Vector2 _baseAnchorPos = new Vector2(128f, 220f);

        private void Awake()
        {
            BuildRuntimeCanvasCard();
        }

        private void BuildRuntimeCanvasCard()
        {
            var canvasGo = new GameObject("HybridPortrait2D_Canvas");
            canvasGo.transform.SetParent(transform, false);
            var canvas = canvasGo.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            canvas.sortingOrder = 15;
            var scaler = canvasGo.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1280, 720);

            var cardGo = new GameObject("PortraitCard");
            cardGo.transform.SetParent(canvasGo.transform, false);
            _cardRect = cardGo.AddComponent<RectTransform>();
            _cardRect.anchorMin = new Vector2(0f, 0f);
            _cardRect.anchorMax = new Vector2(0f, 0f);
            _cardRect.pivot = new Vector2(0.5f, 0.5f);
            _cardRect.sizeDelta = new Vector2(178f, 232f);
            _cardRect.anchoredPosition = _baseAnchorPos;

            _group = cardGo.AddComponent<CanvasGroup>();
            _group.alpha = 0f;
            _group.blocksRaycasts = false;

            _auraFrame = cardGo.AddComponent<Image>();
            _auraFrame.color = new Color(0.08f, 0.11f, 0.18f, 0.84f);

            var imgGo = new GameObject("PortraitArt");
            imgGo.transform.SetParent(cardGo.transform, false);
            var imgRect = imgGo.AddComponent<RectTransform>();
            imgRect.anchorMin = new Vector2(0.08f, 0.24f);
            imgRect.anchorMax = new Vector2(0.92f, 0.94f);
            imgRect.offsetMin = Vector2.zero;
            imgRect.offsetMax = Vector2.zero;
            _portraitImage = imgGo.AddComponent<Image>();
            _portraitImage.preserveAspect = true;

            var nameGo = new GameObject("NameLabel");
            nameGo.transform.SetParent(cardGo.transform, false);
            var nameRect = nameGo.AddComponent<RectTransform>();
            nameRect.anchorMin = new Vector2(0f, 0.1f);
            nameRect.anchorMax = new Vector2(1f, 0.24f);
            nameRect.offsetMin = Vector2.zero;
            nameRect.offsetMax = Vector2.zero;
            _nameText = nameGo.AddComponent<Text>();
            _nameText.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            _nameText.alignment = TextAnchor.MiddleCenter;
            _nameText.fontSize = 20;
            _nameText.color = new Color(0.97f, 0.91f, 0.78f);

            var roleGo = new GameObject("RoleLabel");
            roleGo.transform.SetParent(cardGo.transform, false);
            var roleRect = roleGo.AddComponent<RectTransform>();
            roleRect.anchorMin = new Vector2(0f, 0.02f);
            roleRect.anchorMax = new Vector2(1f, 0.11f);
            roleRect.offsetMin = Vector2.zero;
            roleRect.offsetMax = Vector2.zero;
            _roleText = roleGo.AddComponent<Text>();
            _roleText.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            _roleText.alignment = TextAnchor.MiddleCenter;
            _roleText.fontSize = 12;
            _roleText.color = new Color(0.72f, 0.68f, 0.60f);
        }

        public void ShowPortrait(NpcDef npc, NpcEmotionCue? emotion, bool mindReadActive)
        {
            if (npc == null)
            {
                HidePortrait();
                return;
            }

            _targetAlpha = 1f;
            _nameText.text = npc.name;
            _roleText.text = $"{npc.title} · {npc.roleTag}";

            // Load artist-supplied 2D Sprite if bound; else tint medallion cleanly with character robe/accent
            Sprite bound = null;
            for (var i = 0; i < portraitBindings.Count; i++)
            {
                if (portraitBindings[i].npcId == npc.id) { bound = portraitBindings[i].sprite; break; }
            }
            _portraitImage.sprite = bound;
            ColorUtility.TryParseHtmlString(npc.avatarColor, out var avCol);
            _portraitImage.color = bound != null ? Color.white : avCol;

            _auraFrame.color = mindReadActive
                ? new Color(0.05f, 0.24f, 0.29f, 0.88f)
                : new Color(0.07f, 0.10f, 0.16f, 0.86f);

            if (emotion.HasValue) PulseEmotion(emotion.Value);
        }

        public void PulseEmotion(NpcEmotionCue cue)
        {
            _emotionCue = cue;
            _emotionTimer = 1f;
        }

        public void HidePortrait()
        {
            _targetAlpha = 0f;
        }

        private void Update()
        {
            if (_group == null || _cardRect == null) return;
            _group.alpha = Mathf.Lerp(_group.alpha, _targetAlpha, Time.deltaTime * 8f);

            var breatheY = Mathf.Sin(Time.time * 2.1f) * 3.5f;
            var offset = new Vector2(0f, breatheY);
            if (_emotionTimer > 0f)
            {
                _emotionTimer = Mathf.Max(0f, _emotionTimer - Time.deltaTime * 2.4f);
                var wave = Mathf.Sin(_emotionTimer * Mathf.PI);
                if (_emotionCue == NpcEmotionCue.Shock)
                {
                    offset.x += Mathf.Sin(_emotionTimer * 28f) * 8f * wave;
                }
                else if (_emotionCue == NpcEmotionCue.Trust)
                {
                    offset.y += wave * 10f;
                }
            }
            _cardRect.anchoredPosition = _baseAnchorPos + offset;
        }
    }
}
