using InkDestiny.Core;
using UnityEngine;

namespace InkDestiny.Scene2D3D
{
    /// <summary>
    /// 2D/3D Hybrid Character Actor for Unity 2022.3 LTS URP 14.
    /// Renders a stylized Guofeng 3D Hanfu silhouette using URP_GuofengSilkToon with
    /// dynamic Mind-Read cyan-jade rim lighting & URP_MindReadAura lotus rune circle,
    /// while exposing a clean Anchor for 2D portrait / Spine / Live2D projection.
    /// </summary>
    public sealed class CharacterActor2D3D : MonoBehaviour
    {
        public NpcDef Def { get; private set; }
        public Transform HeadMarkerAnchor { get; private set; }

        private Transform _bodyPivot;
        private Transform _headPivot;
        private Transform _fanPivot;
        private Material _silkMat;
        private Material _mindRingMat;
        private Transform _mindRing;
        private float _baseYawDeg;
        private float _seed;
        private float _emotionTimer;
        private NpcEmotionCue _emotionCue;

        public void Initialize(NpcDef def)
        {
            Def = def;
            name = $"NPC_{def.id}_{def.name}";
            transform.localPosition = new Vector3(def.position[0], def.position[1], def.position[2]);
            // Convert Three.js radian rotationY into Unity degrees cleanly
            _baseYawDeg = def.rotationY * Mathf.Rad2Deg;
            transform.localRotation = Quaternion.Euler(0, _baseYawDeg, 0);
            _seed = def.position[0] * 1.7f + def.position[2] * 0.9f;

            var silkShader = Shader.Find("InkDestiny/URP/GuofengSilkToon")
                          ?? Shader.Find("Universal Render Pipeline/Lit")
                          ?? Shader.Find("Standard");
            _silkMat = new Material(silkShader);
            if (ColorUtility.TryParseHtmlString(def.robeColor, out var robeCol))
            {
                _silkMat.SetColor("_BaseColor", robeCol);
                _silkMat.color = robeCol;
            }

            var sashMat = new Material(silkShader);
            if (ColorUtility.TryParseHtmlString(def.sashColor, out var sashCol))
            {
                sashMat.SetColor("_BaseColor", sashCol);
                sashMat.color = sashCol;
            }

            var litShader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            var skinMat = new Material(litShader) { color = new Color(0.96f, 0.88f, 0.81f) };
            var hairMat = new Material(litShader) { color = new Color(0.08f, 0.08f, 0.11f) };
            var goldMat = new Material(litShader) { color = new Color(0.90f, 0.76f, 0.45f) };

            _bodyPivot = new GameObject("BodyPivot").transform;
            _bodyPivot.SetParent(transform, false);

            // Stylized Hanfu Skirt, Torso, Waist Sash & Wide Sleeves
            CreatePart(_bodyPivot, "HanfuSkirt", PrimitiveType.Cylinder, new Vector3(0, 0.48f, 0), new Vector3(0.72f, 0.48f, 0.68f), _silkMat);
            CreatePart(_bodyPivot, "Torso", PrimitiveType.Cylinder, new Vector3(0, 1.18f, 0), new Vector3(0.42f, 0.28f, 0.36f), _silkMat);
            CreatePart(_bodyPivot, "WaistSash", PrimitiveType.Cylinder, new Vector3(0, 0.94f, 0), new Vector3(0.48f, 0.065f, 0.42f), sashMat);
            CreatePart(_bodyPivot, "SleeveL", PrimitiveType.Capsule, new Vector3(-0.27f, 1.16f, 0.02f), new Vector3(0.18f, 0.26f, 0.18f), _silkMat)
                .transform.localRotation = Quaternion.Euler(0, 0, 14f);
            CreatePart(_bodyPivot, "SleeveR", PrimitiveType.Capsule, new Vector3(0.27f, 1.16f, 0.02f), new Vector3(0.18f, 0.26f, 0.18f), _silkMat)
                .transform.localRotation = Quaternion.Euler(0, 0, -14f);

            // Character-Specific Props driven by def.propType
            if (def.propType == "fan")
            {
                _fanPivot = new GameObject("SilkFan").transform;
                _fanPivot.SetParent(_bodyPivot, false);
                _fanPivot.localPosition = new Vector3(0.20f, 1.16f, 0.28f);
                CreatePart(_fanPivot, "FanDisc", PrimitiveType.Cylinder, Vector3.zero, new Vector3(0.32f, 0.01f, 0.32f),
                    new Material(litShader) { color = new Color(0.99f, 0.91f, 0.94f) }).transform.localRotation = Quaternion.Euler(90f, 0, 0);
            }
            else if (def.propType == "sword")
            {
                var sword = CreatePart(_bodyPivot, "TangSword", PrimitiveType.Cylinder, new Vector3(-0.30f, 0.86f, 0.08f), new Vector3(0.05f, 0.54f, 0.05f),
                    new Material(litShader) { color = new Color(0.12f, 0.15f, 0.2f) });
                sword.transform.localRotation = Quaternion.Euler(36f, 0, 10f);
                CreatePart(sword.transform, "Guard", PrimitiveType.Cube, new Vector3(0, 0.65f, 0), new Vector3(3.2f, 0.08f, 1.4f), goldMat);
            }
            else if (def.propType == "mantle")
            {
                CreatePart(_bodyPivot, "NobleMantle", PrimitiveType.Cylinder, new Vector3(0, 1.35f, 0), new Vector3(0.62f, 0.12f, 0.52f), sashMat);
            }

            // Head & Hairpiece
            _headPivot = new GameObject("HeadPivot").transform;
            _headPivot.SetParent(_bodyPivot, false);
            _headPivot.localPosition = new Vector3(0, 1.56f, 0);
            CreatePart(_headPivot, "Head", PrimitiveType.Sphere, new Vector3(0, 0.06f, 0), new Vector3(0.31f, 0.34f, 0.31f), skinMat);
            CreatePart(_headPivot, "HairCap", PrimitiveType.Sphere, new Vector3(0, 0.10f, -0.02f), new Vector3(0.33f, 0.28f, 0.33f), hairMat);
            if (def.hairStyle == "crown")
            {
                CreatePart(_headPivot, "JadeCrown", PrimitiveType.Cylinder, new Vector3(0, 0.28f, -0.02f), new Vector3(0.14f, 0.05f, 0.14f), goldMat);
            }
            else if (def.hairStyle == "bun")
            {
                CreatePart(_headPivot, "CloudBun", PrimitiveType.Sphere, new Vector3(0, 0.25f, -0.04f), new Vector3(0.18f, 0.15f, 0.16f), hairMat);
                CreatePart(_headPivot, "Hairpin", PrimitiveType.Cylinder, new Vector3(0.04f, 0.26f, -0.02f), new Vector3(0.016f, 0.18f, 0.016f), goldMat)
                    .transform.localRotation = Quaternion.Euler(0, 0, 72f);
            }

            // 2D Marker & Floating Mind-Read Bubble Anchor
            var anchor = new GameObject("HeadMarkerAnchor").transform;
            anchor.SetParent(transform, false);
            anchor.localPosition = new Vector3(0, 2.04f, 0);
            HeadMarkerAnchor = anchor;

            // Procedural Cyan-Jade Mind-Read Lotus Rune Ring (URP_MindReadAura)
            var ringGo = GameObject.CreatePrimitive(PrimitiveType.Quad);
            ringGo.name = "MindReadLotusRune";
            DestroyImmediate(ringGo.GetComponent<Collider>());
            ringGo.transform.SetParent(transform, false);
            ringGo.transform.localPosition = new Vector3(0, 0.05f, 0);
            ringGo.transform.localRotation = Quaternion.Euler(90f, 0, 0);
            ringGo.transform.localScale = new Vector3(1.6f, 1.6f, 1f);
            _mindRingMat = new Material(Shader.Find("InkDestiny/URP/MindReadAura") ?? litShader);
            _mindRingMat.SetFloat("_Opacity", 0f);
            ringGo.GetComponent<MeshRenderer>().sharedMaterial = _mindRingMat;
            _mindRing = ringGo.transform;

            // Raycast Hit Collider for InteractionRaycaster
            var cap = gameObject.AddComponent<CapsuleCollider>();
            cap.center = new Vector3(0, 0.98f, 0);
            cap.radius = 0.56f;
            cap.height = 1.98f;
            gameObject.tag = "InkNpc";
            var interactLayer = LayerMask.NameToLayer("Interactable");
            if (interactLayer >= 0) gameObject.layer = interactLayer;
        }

        private static GameObject CreatePart(Transform parent, string n, PrimitiveType type, Vector3 pos, Vector3 scale, Material mat)
        {
            var go = GameObject.CreatePrimitive(type);
            go.name = n;
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = scale;
            var col = go.GetComponent<Collider>();
            if (col != null) DestroyImmediate(col);
            go.GetComponent<MeshRenderer>().sharedMaterial = mat;
            return go;
        }

        public void TriggerEmotion(NpcEmotionCue cue)
        {
            _emotionCue = cue;
            _emotionTimer = 1f;
        }

        public void Tick(float elapsed, float dt, Vector3 playerPos, bool mindReadActive, bool isFocused, WorldSceneFlags flags)
        {
            if (_bodyPivot == null) return;

            // Breathing poise
            var breath = Mathf.Sin(elapsed * 2.0f + _seed) * 0.015f;
            _headPivot.localPosition = new Vector3(0, 1.56f + breath * 0.6f, 0);

            // Role-specific fan motion & story-reactive drop when Lin Wanrou is exposed
            if (_fanPivot != null)
            {
                var exposed = Def.id == "lin_wanrou" && flags != null && flags.linExposed;
                var targetY = exposed ? 0.88f : 1.16f;
                var p = _fanPivot.localPosition;
                p.y = Mathf.Lerp(p.y, targetY, dt * 4f);
                _fanPivot.localPosition = p;
                _fanPivot.localRotation = Quaternion.Euler(0, -22f, exposed ? 55f : 16f + Mathf.Sin(elapsed * 2.2f + _seed) * 8f);
            }

            // Emotional micro-reaction
            if (_emotionTimer > 0f)
            {
                _emotionTimer = Mathf.Max(0f, _emotionTimer - dt * 1.4f);
                var wave = Mathf.Sin(_emotionTimer * Mathf.PI);
                if (_emotionCue == NpcEmotionCue.Shock)
                {
                    _bodyPivot.localPosition = new Vector3(0, 0, -wave * 0.14f);
                    _headPivot.localRotation = Quaternion.Euler(-wave * 10f, 0, 0);
                }
                else if (_emotionCue == NpcEmotionCue.Trust)
                {
                    _headPivot.localRotation = Quaternion.Euler(wave * 14f, 0, 0);
                }
            }
            else
            {
                _bodyPivot.localPosition = Vector3.Lerp(_bodyPivot.localPosition, Vector3.zero, dt * 6f);
                _headPivot.localRotation = Quaternion.Slerp(_headPivot.localRotation, Quaternion.identity, dt * 6f);
            }

            // Turn gently toward player when nearby or in dialogue focus
            var toPlayer = playerPos - transform.position;
            toPlayer.y = 0f;
            var targetYaw = (isFocused || toPlayer.magnitude < 4.8f) && toPlayer.sqrMagnitude > 0.01f
                ? Mathf.Atan2(toPlayer.x, toPlayer.z) * Mathf.Rad2Deg
                : _baseYawDeg;
            var curYaw = transform.localEulerAngles.y;
            var nextYaw = Mathf.LerpAngle(curYaw, targetYaw, dt * 4.5f);
            transform.localRotation = Quaternion.Euler(0, nextYaw, 0);

            // Mind-Read URP Shader Rim & Lotus Rune Opacity
            var targetMind = mindReadActive ? 1f : 0f;
            if (_silkMat != null && _silkMat.HasProperty("_MindReadAmount"))
            {
                var cur = _silkMat.GetFloat("_MindReadAmount");
                _silkMat.SetFloat("_MindReadAmount", Mathf.Lerp(cur, targetMind, dt * 5f));
            }
            if (_mindRingMat != null && _mindRingMat.HasProperty("_Opacity"))
            {
                var curOp = _mindRingMat.GetFloat("_Opacity");
                _mindRingMat.SetFloat("_Opacity", Mathf.Lerp(curOp, mindReadActive ? 0.8f : 0f, dt * 5f));
            }
        }
    }
}
