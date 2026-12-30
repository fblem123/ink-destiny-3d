using InkDestiny.Core;
using UnityEngine;

namespace InkDestiny.Scene2D3D
{
    /// <summary>
    /// Interactive 3D Clue Prop with luminous hover beacon and story-reactive state changes
    /// (e.g. winepot swapping position or shattering into shards on script rewrite).
    /// </summary>
    public sealed class CluePropActor : MonoBehaviour
    {
        public ClueDef Def { get; private set; }
        public Transform MarkerAnchor { get; private set; }

        private Transform _visual;
        private Transform _shards;
        private Light _glowLight;
        private Vector3 _basePos;
        private float _phase;
        private bool _hovered;

        public void Initialize(ClueDef def)
        {
            Def = def;
            name = $"Clue_{def.id}";
            _basePos = new Vector3(def.position[0], def.position[1], def.position[2]);
            transform.localPosition = _basePos;
            _phase = def.position[0] * 1.1f + def.position[2];

            ColorUtility.TryParseHtmlString(def.color, out var accent);
            var litShader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            var propMat = new Material(litShader) { color = accent };
            propMat.EnableKeyword("_EMISSION");
            propMat.SetColor("_EmissionColor", accent * 0.45f);

            _visual = new GameObject("Visual").transform;
            _visual.SetParent(transform, false);

            _shards = new GameObject("ShatteredShards").transform;
            _shards.SetParent(transform, false);
            _shards.gameObject.SetActive(false);

            if (def.meshType == "winepot")
            {
                AddShape(_visual, PrimitiveType.Sphere, new Vector3(0, 0.16f, 0), new Vector3(0.30f, 0.36f, 0.30f), propMat);
                AddShape(_visual, PrimitiveType.Cylinder, new Vector3(0, 0.36f, 0), new Vector3(0.12f, 0.10f, 0.12f), propMat);
                for (var i = 0; i < 6; i++)
                {
                    var a = i * Mathf.PI * 2f / 6f;
                    AddShape(_shards, PrimitiveType.Cube, new Vector3(Mathf.Cos(a) * 0.24f, 0.04f, Mathf.Sin(a) * 0.24f), new Vector3(0.11f, 0.03f, 0.08f), propMat);
                }
            }
            else if (def.meshType == "jade")
            {
                AddShape(_visual, PrimitiveType.Cylinder, new Vector3(0, 0.22f, 0), new Vector3(0.28f, 0.04f, 0.28f), propMat)
                    .transform.localRotation = Quaternion.Euler(90f, 0, 0);
            }
            else if (def.meshType == "letter" || def.meshType == "ledger")
            {
                AddShape(_visual, PrimitiveType.Cube, new Vector3(0, 0.05f, 0), new Vector3(0.34f, 0.045f, 0.24f), propMat);
            }
            else
            {
                AddShape(_visual, PrimitiveType.Sphere, new Vector3(0, 0.14f, 0), new Vector3(0.24f, 0.28f, 0.2f), propMat);
            }

            var lightGo = new GameObject("ClueGlowLight");
            lightGo.transform.SetParent(transform, false);
            lightGo.transform.localPosition = new Vector3(0, 0.38f, 0);
            _glowLight = lightGo.AddComponent<Light>();
            _glowLight.type = LightType.Point;
            _glowLight.color = accent;
            _glowLight.range = 3.8f;
            _glowLight.intensity = 0.85f;

            var anchor = new GameObject("MarkerAnchor").transform;
            anchor.SetParent(transform, false);
            anchor.localPosition = new Vector3(0, 0.52f, 0);
            MarkerAnchor = anchor;

            var col = gameObject.AddComponent<SphereCollider>();
            col.center = new Vector3(0, 0.22f, 0);
            col.radius = 0.46f;
            gameObject.tag = "InkClue";
            var interactLayer = LayerMask.NameToLayer("Interactable");
            if (interactLayer >= 0) gameObject.layer = interactLayer;
        }

        private static GameObject AddShape(Transform p, PrimitiveType t, Vector3 pos, Vector3 scale, Material mat)
        {
            var go = GameObject.CreatePrimitive(t);
            go.transform.SetParent(p, false);
            go.transform.localPosition = pos;
            go.transform.localScale = scale;
            var c = go.GetComponent<Collider>();
            if (c != null) DestroyImmediate(c);
            go.GetComponent<MeshRenderer>().sharedMaterial = mat;
            return go;
        }

        public void SetHovered(bool hovered) => _hovered = hovered;

        public void Tick(float elapsed, float dt, bool collected, WorldSceneFlags flags)
        {
            if (Def.worldStateReaction == "winepot" || Def.id == "clue_winepot")
            {
                var shattered = flags != null && flags.wineShattered;
                _visual.gameObject.SetActive(!shattered);
                _shards.gameObject.SetActive(shattered);
                if (!shattered)
                {
                    var targetX = flags != null && flags.wineSwapped ? _basePos.x + 0.45f : _basePos.x;
                    var p = transform.localPosition;
                    p.x = Mathf.Lerp(p.x, targetX, dt * 4f);
                    transform.localPosition = p;
                }
            }

            if (Def.meshType == "jade")
            {
                _visual.localRotation = Quaternion.Euler(0, elapsed * 62f, 0);
                _visual.localPosition = new Vector3(0, Mathf.Sin(elapsed * 2.4f + _phase) * 0.055f, 0);
            }
            else
            {
                _visual.localPosition = new Vector3(0, collected ? 0f : Mathf.Sin(elapsed * 2.0f + _phase) * 0.025f, 0);
            }

            if (_glowLight != null)
            {
                _glowLight.intensity = collected ? 0.2f : (_hovered ? 1.65f : 0.8f + Mathf.Sin(elapsed * 3.2f + _phase) * 0.22f);
            }
        }
    }
}
