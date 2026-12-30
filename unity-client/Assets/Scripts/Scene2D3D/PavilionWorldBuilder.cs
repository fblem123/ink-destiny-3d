using System.Collections.Generic;
using InkDestiny.Core;
using UnityEngine;

namespace InkDestiny.Scene2D3D
{
    /// <summary>
    /// Procedural Song-Dynasty Moonlit Lotus Pavilion builder for Unity 2022.3 LTS URP 14.
    /// Zero external heavy FBX/textures required — builds upturned flying-eave double roof,
    /// octagonal palace lanterns, moonlit wave pond, drifting river lanterns, moon gate,
    /// plum blossom trees, banquet table, and story-reactive lighting directly at runtime or in Editor.
    /// </summary>
    public sealed class PavilionWorldBuilder : ISceneThemeBuilder
    {
        public string ThemeId => "pavilion_night";
        public string DisplayName => "古风月夜荷塘水榭 (URP)";

        public ISceneWorldHandle Build(Transform parent, StoryPackData pack)
        {
            var root = new GameObject("PavilionWorld_Night");
            if (parent != null) root.transform.SetParent(parent, false);
            var handle = root.AddComponent<PavilionWorldHandle>();
            handle.BuildScene();
            return handle;
        }
    }

    public sealed class PavilionWorldHandle : MonoBehaviour, ISceneWorldHandle
    {
        public GameObject Root => gameObject;

        private readonly List<ObstacleBounds> _colliders = new List<ObstacleBounds>
        {
            new ObstacleBounds { MinX = 0.0f, MaxX = 2.75f, MinZ = -2.5f, MaxZ = -0.8f },
            new ObstacleBounds { MinX = -4.9f, MaxX = -2.5f, MinZ = 0.85f, MaxZ = 2.85f },
            new ObstacleBounds { MinX = -4.3f, MaxX = -2.8f, MinZ = -5.6f, MaxZ = -4.1f },
            new ObstacleBounds { MinX = 4.0f, MaxX = 6.1f, MinZ = 1.35f, MaxZ = 2.35f }
        };
        public IReadOnlyList<ObstacleBounds> Colliders => _colliders;

        private Light _moonLight;
        private Light _warmFill;
        private Light _mindRimLight;
        private Light _alertLight;
        private readonly List<(Transform group, Light light, float phase)> _lanterns = new List<(Transform, Light, float)>();
        private readonly List<(Transform node, Vector3 basePos, float phase)> _riverLanterns = new List<(Transform, Vector3, float)>();
        private readonly List<Transform> _lotuses = new List<Transform>();
        private Transform _pulseRing;
        private Material _pulseMat;
        private ParticleSystem _petalParticles;
        private float _pulseProgress = 1f;

        private WorldMood _targetMood = WorldMood.Moonlit;
        private WorldSceneFlags _flags = new WorldSceneFlags();
        private bool _mindReadActive;

        private static Shader ResolveUrpLit()
        {
            return Shader.Find("Universal Render Pipeline/Lit")
                ?? Shader.Find("Standard");
        }

        private static Material CreateLitMat(string hex, float smoothness = 0.35f, float metallic = 0.1f, string emissiveHex = null, float emissiveIntensity = 1f)
        {
            var mat = new Material(ResolveUrpLit());
            ColorUtility.TryParseHtmlString(hex, out var col);
            mat.SetColor("_BaseColor", col);
            mat.color = col;
            mat.SetFloat("_Smoothness", smoothness);
            mat.SetFloat("_Metallic", metallic);
            if (!string.IsNullOrEmpty(emissiveHex) && ColorUtility.TryParseHtmlString(emissiveHex, out var em))
            {
                mat.EnableKeyword("_EMISSION");
                mat.SetColor("_EmissionColor", em * emissiveIntensity);
            }
            return mat;
        }

        private static GameObject AddPrimitive(
            Transform parent,
            string name,
            PrimitiveType type,
            Vector3 pos,
            Vector3 scale,
            Material mat,
            bool keepCollider = false,
            int layer = 0)
        {
            var go = GameObject.CreatePrimitive(type);
            go.name = name;
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = scale;
            go.layer = layer;
            go.GetComponent<MeshRenderer>().sharedMaterial = mat;
            if (!keepCollider)
            {
                var c = go.GetComponent<Collider>();
                if (c != null) DestroyImmediate(c);
            }
            return go;
        }

        /// <summary>Builds a genuine concave upturned flying-eave Chinese roof mesh (飞檐翘角)</summary>
        private static Mesh BuildCurvedRoofMesh(float halfW, float halfD, float height, float eaveFlare)
        {
            var mesh = new Mesh { name = "CurvedChineseRoof" };
            var verts = new List<Vector3>();
            var tris = new List<int>();
            const int segU = 8;
            const int segV = 6;

            var topW = halfW * 0.22f;
            var topD = halfD * 0.16f;
            var tFL = new Vector3(-topW, height, topD);
            var tFR = new Vector3(topW, height, topD);
            var tBL = new Vector3(-topW, height, -topD);
            var tBR = new Vector3(topW, height, -topD);

            var bFL = new Vector3(-halfW, 0f, halfD);
            var bFR = new Vector3(halfW, 0f, halfD);
            var bBL = new Vector3(-halfW, 0f, -halfD);
            var bBR = new Vector3(halfW, 0f, -halfD);

            void AddSlope(Vector3 p00, Vector3 p10, Vector3 p01, Vector3 p11)
            {
                var startIdx = verts.Count;
                for (var iv = 0; iv <= segV; iv++)
                {
                    var v = (float)iv / segV;
                    var sag = Mathf.Sin(v * Mathf.PI) * -0.24f * height;
                    for (var iu = 0; iu <= segU; iu++)
                    {
                        var u = (float)iu / segU;
                        var top = Vector3.Lerp(p00, p10, u);
                        var bot = Vector3.Lerp(p01, p11, u);
                        var pos = Vector3.Lerp(top, bot, v);
                        var cornerDist = Mathf.Abs(u - 0.5f) * 2f;
                        var upturn = Mathf.Pow(cornerDist, 2.3f) * Mathf.Pow(v, 2.0f) * eaveFlare;
                        pos.y += sag + upturn;
                        verts.Add(pos);
                    }
                }
                for (var iv = 0; iv < segV; iv++)
                {
                    for (var iu = 0; iu < segU; iu++)
                    {
                        var a = startIdx + iv * (segU + 1) + iu;
                        var b = a + 1;
                        var c = a + (segU + 1);
                        var d = c + 1;
                        tris.Add(a); tris.Add(b); tris.Add(c);
                        tris.Add(b); tris.Add(d); tris.Add(c);
                    }
                }
            }

            AddSlope(tFL, tFR, bFL, bFR);
            AddSlope(tBR, tBL, bBR, bBL);
            AddSlope(tBL, tFL, bBL, bFL);
            AddSlope(tFR, tBR, bFR, bBR);

            mesh.SetVertices(verts);
            mesh.SetTriangles(tris, 0);
            mesh.RecalculateNormals();
            return mesh;
        }

        public void BuildScene()
        {
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.ExponentialSquared;
            RenderSettings.fogDensity = 0.02f;
            RenderSettings.fogColor = new Color(0.05f, 0.08f, 0.14f);
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.32f, 0.44f, 0.62f);
            RenderSettings.ambientEquatorColor = new Color(0.18f, 0.19f, 0.28f);
            RenderSettings.ambientGroundColor = new Color(0.08f, 0.09f, 0.14f);

            var walkableLayer = LayerMask.NameToLayer("Walkable");
            if (walkableLayer < 0) walkableLayer = 0;

            // Materials
            var stoneMat = CreateLitMat("#252d3c", 0.32f, 0.12f);
            var marbleMat = CreateLitMat("#c2bdb2", 0.42f, 0.08f);
            var carpetMat = CreateLitMat("#5e1a26", 0.18f, 0.05f);
            var redWoodMat = CreateLitMat("#721c24", 0.52f, 0.14f);
            var darkWoodMat = CreateLitMat("#3a1e18", 0.55f, 0.12f);
            var goldMat = CreateLitMat("#dfb768", 0.72f, 0.78f);
            var roofTileMat = CreateLitMat("#182234", 0.58f, 0.38f);
            var wallMat = CreateLitMat("#dad4c8", 0.22f, 0.04f);
            var padMat = CreateLitMat("#1a4d3d", 0.28f, 0.05f);
            var lotusMat = CreateLitMat("#f6b4c6", 0.45f, 0.05f, "#78263d", 0.55f);
            var lanternGlowMat = CreateLitMat("#ffaa5c", 0.4f, 0.05f, "#ff7828", 1.85f);
            var moonMat = CreateLitMat("#fff4d8", 0.1f, 0f, "#fff0c4", 1.6f);

            // Lighting Rig
            var moonLightGo = new GameObject("MoonDirectionalLight");
            moonLightGo.transform.SetParent(transform, false);
            moonLightGo.transform.rotation = Quaternion.Euler(46f, -35f, 0f);
            _moonLight = moonLightGo.AddComponent<Light>();
            _moonLight.type = LightType.Directional;
            _moonLight.color = new Color(0.76f, 0.86f, 1.0f);
            _moonLight.intensity = 1.25f;
            _moonLight.shadows = LightShadows.Soft;

            var warmGo = new GameObject("PavilionWarmFill");
            warmGo.transform.SetParent(transform, false);
            warmGo.transform.localPosition = new Vector3(0f, 4.1f, -1.6f);
            _warmFill = warmGo.AddComponent<Light>();
            _warmFill.type = LightType.Point;
            _warmFill.color = new Color(1.0f, 0.73f, 0.44f);
            _warmFill.range = 24f;
            _warmFill.intensity = 2.6f;

            var mindGo = new GameObject("MindReadAmbientRim");
            mindGo.transform.SetParent(transform, false);
            mindGo.transform.localPosition = new Vector3(0f, 3.4f, 1.2f);
            _mindRimLight = mindGo.AddComponent<Light>();
            _mindRimLight.type = LightType.Point;
            _mindRimLight.color = new Color(0.37f, 0.92f, 0.83f);
            _mindRimLight.range = 24f;
            _mindRimLight.intensity = 0f;

            // Harvest Full Moon
            AddPrimitive(transform, "HarvestMoon", PrimitiveType.Sphere, new Vector3(-14.5f, 15.8f, -34f), Vector3.one * 6.4f, moonMat);

            // Animated Moonlit Lotus Pond using custom URP_MoonlitWater shader
            var waterShader = Shader.Find("InkDestiny/URP/MoonlitWater") ?? ResolveUrpLit();
            var waterMat = new Material(waterShader);
            AddPrimitive(transform, "LotusPondWater", PrimitiveType.Plane, new Vector3(0f, -0.42f, 0f), new Vector3(9f, 1f, 9f), waterMat);

            // Walkable Main Stone Terrace & South Bridge
            var deck = AddPrimitive(transform, "MainStoneDeck", PrimitiveType.Cube, new Vector3(0f, -0.31f, -1.2f), new Vector3(14.6f, 0.62f, 12.8f), stoneMat, true, walkableLayer);
            deck.tag = "InkWalkable";
            AddPrimitive(transform, "InnerStage", PrimitiveType.Cube, new Vector3(0f, 0.01f, -2.5f), new Vector3(8.8f, 0.14f, 7.4f), marbleMat);
            AddPrimitive(transform, "BrocadeCarpet", PrimitiveType.Cube, new Vector3(0.3f, 0.095f, -2.4f), new Vector3(5.8f, 0.03f, 4.6f), carpetMat);
            var bridge = AddPrimitive(transform, "SouthBridge", PrimitiveType.Cube, new Vector3(0f, -0.24f, 7.2f), new Vector3(3.8f, 0.45f, 5.2f), stoneMat, true, walkableLayer);
            bridge.tag = "InkWalkable";

            // Pillars & Octagonal Palace Lanterns
            var pillarCoords = new[]
            {
                new Vector2(-4.1f, -5.9f), new Vector2(4.1f, -5.9f),
                new Vector2(-4.1f,  0.9f), new Vector2(4.1f,  0.9f)
            };
            for (var i = 0; i < pillarCoords.Length; i++)
            {
                var p = pillarCoords[i];
                AddPrimitive(transform, $"PillarBase_{i}", PrimitiveType.Cylinder, new Vector3(p.x, 0.15f, p.y), new Vector3(0.76f, 0.15f, 0.76f), marbleMat);
                AddPrimitive(transform, $"Pillar_{i}", PrimitiveType.Cylinder, new Vector3(p.x, 2.55f, p.y), new Vector3(0.45f, 2.3f, 0.45f), redWoodMat);
                AddPrimitive(transform, $"Dougong_{i}", PrimitiveType.Cube, new Vector3(p.x, 4.72f, p.y), new Vector3(0.64f, 0.24f, 0.64f), goldMat);

                var lRoot = new GameObject($"PalaceLantern_{i}").transform;
                lRoot.SetParent(transform, false);
                var ox = p.x > 0 ? p.x - 0.56f : p.x + 0.56f;
                var oz = p.y > -2 ? p.y + 0.42f : p.y - 0.42f;
                lRoot.localPosition = new Vector3(ox, 4.78f, oz);
                AddPrimitive(lRoot, "Cord", PrimitiveType.Cylinder, new Vector3(0, -0.28f, 0), new Vector3(0.03f, 0.28f, 0.03f), goldMat);
                AddPrimitive(lRoot, "LanternChamber", PrimitiveType.Cylinder, new Vector3(0, -0.82f, 0), new Vector3(0.46f, 0.26f, 0.46f), lanternGlowMat);
                AddPrimitive(lRoot, "TopCap", PrimitiveType.Cube, new Vector3(0, -0.52f, 0), new Vector3(0.52f, 0.08f, 0.52f), redWoodMat);
                AddPrimitive(lRoot, "Tassel", PrimitiveType.Cylinder, new Vector3(0, -1.25f, 0), new Vector3(0.06f, 0.18f, 0.06f), redWoodMat);
                var lLightGo = new GameObject("LanternLight");
                lLightGo.transform.SetParent(lRoot, false);
                lLightGo.transform.localPosition = new Vector3(0, -0.82f, 0);
                var lLight = lLightGo.AddComponent<Light>();
                lLight.type = LightType.Point;
                lLight.color = new Color(1.0f, 0.62f, 0.32f);
                lLight.range = 10f;
                lLight.intensity = 1.55f;
                _lanterns.Add((lRoot, lLight, i * 1.45f));
            }

            // Beams, Calligraphy Plaque & Double Curved Flying-Eave Roof
            AddPrimitive(transform, "BeamNorth", PrimitiveType.Cube, new Vector3(0, 4.82f, -5.9f), new Vector3(8.8f, 0.34f, 0.34f), redWoodMat);
            AddPrimitive(transform, "BeamSouth", PrimitiveType.Cube, new Vector3(0, 4.82f,  0.9f), new Vector3(8.8f, 0.34f, 0.34f), redWoodMat);
            AddPrimitive(transform, "BeamWest",  PrimitiveType.Cube, new Vector3(-4.1f, 4.82f, -2.5f), new Vector3(0.34f, 0.34f, 7.4f), redWoodMat);
            AddPrimitive(transform, "BeamEast",  PrimitiveType.Cube, new Vector3( 4.1f, 4.82f, -2.5f), new Vector3(0.34f, 0.34f, 7.4f), redWoodMat);

            // Illuminated Plaque Frame ("临水醉月榭")
            AddPrimitive(transform, "PlaqueBoard", PrimitiveType.Cube, new Vector3(0, 4.35f, 1.04f), new Vector3(2.55f, 0.78f, 0.1f), darkWoodMat);
            AddPrimitive(transform, "PlaqueBorder", PrimitiveType.Cube, new Vector3(0, 4.35f, 1.01f), new Vector3(2.68f, 0.88f, 0.06f), goldMat);

            // Lower & Upper Curved Chinese Roofs
            var lowerRoofGo = new GameObject("LowerCurvedRoof");
            lowerRoofGo.transform.SetParent(transform, false);
            lowerRoofGo.transform.localPosition = new Vector3(0, 4.95f, -2.5f);
            lowerRoofGo.AddComponent<MeshFilter>().sharedMesh = BuildCurvedRoofMesh(5.6f, 4.85f, 1.55f, 0.72f);
            lowerRoofGo.AddComponent<MeshRenderer>().sharedMaterial = roofTileMat;

            AddPrimitive(transform, "RoofClerestory", PrimitiveType.Cube, new Vector3(0, 6.32f, -2.5f), new Vector3(5.6f, 0.56f, 4.6f), redWoodMat);

            var upperRoofGo = new GameObject("UpperCurvedRoof");
            upperRoofGo.transform.SetParent(transform, false);
            upperRoofGo.transform.localPosition = new Vector3(0, 6.56f, -2.5f);
            upperRoofGo.AddComponent<MeshFilter>().sharedMesh = BuildCurvedRoofMesh(3.7f, 3.15f, 1.52f, 0.58f);
            upperRoofGo.AddComponent<MeshRenderer>().sharedMaterial = roofTileMat;

            AddPrimitive(transform, "RoofFinial", PrimitiveType.Sphere, new Vector3(0, 8.38f, -2.5f), Vector3.one * 0.42f, goldMat);

            // Main Banquet Table, West Side Table, East Bench & Folding Screen
            AddPrimitive(transform, "MainBanquetTable", PrimitiveType.Cube, new Vector3(1.35f, 0.94f, -1.65f), new Vector3(2.48f, 0.12f, 1.4f), darkWoodMat);
            AddPrimitive(transform, "TableRunner", PrimitiveType.Cube, new Vector3(1.35f, 1.01f, -1.65f), new Vector3(1.96f, 0.02f, 0.74f), carpetMat);
            AddPrimitive(transform, "WestSideTable", PrimitiveType.Cylinder, new Vector3(-3.55f, 0.45f, -4.85f), new Vector3(1.35f, 0.45f, 1.35f), darkWoodMat);
            AddPrimitive(transform, "EastStoneBench", PrimitiveType.Cube, new Vector3(5.05f, 0.56f, 1.85f), new Vector3(1.9f, 0.16f, 0.68f), marbleMat);
            var screen = AddPrimitive(transform, "ShanshuiScreen", PrimitiveType.Cube, new Vector3(-3.65f, 1.18f, 1.85f), new Vector3(2.6f, 2.28f, 0.12f), wallMat);
            screen.transform.localRotation = Quaternion.Euler(0, 38f, 0);

            // West Moon Gate Frame + Story-Reactive Shadow-Guard Alert Light
            var gate = new GameObject("WestMoonGate").transform;
            gate.SetParent(transform, false);
            gate.localPosition = new Vector3(-6.55f, 0f, -2.55f);
            gate.localRotation = Quaternion.Euler(0, 90f, 0);
            AddPrimitive(gate, "GateLeftWall", PrimitiveType.Cube, new Vector3(-2.0f, 1.9f, 0), new Vector3(1.2f, 3.8f, 0.45f), wallMat);
            AddPrimitive(gate, "GateRightWall", PrimitiveType.Cube, new Vector3(2.0f, 1.9f, 0), new Vector3(1.2f, 3.8f, 0.45f), wallMat);
            AddPrimitive(gate, "GateLintle", PrimitiveType.Cube, new Vector3(0f, 3.65f, 0), new Vector3(5.2f, 0.55f, 0.5f), wallMat);
            AddPrimitive(gate, "GateRoofCap", PrimitiveType.Cube, new Vector3(0f, 4.02f, 0), new Vector3(5.6f, 0.22f, 0.85f), roofTileMat);
            var alertGo = new GameObject("GuardAlertLight");
            alertGo.transform.SetParent(gate, false);
            alertGo.transform.localPosition = new Vector3(0, 2.9f, 0.6f);
            _alertLight = alertGo.AddComponent<Light>();
            _alertLight.type = LightType.Point;
            _alertLight.color = new Color(0.95f, 0.22f, 0.22f);
            _alertLight.range = 10f;
            _alertLight.intensity = 0f;

            // Lotus Clusters & Floating River Lanterns
            var lotusCoords = new[]
            {
                new Vector2(-8.8f, 3.2f), new Vector2(-9.4f, -1.5f), new Vector2(8.5f, 2.6f),
                new Vector2(9.3f, -2.2f), new Vector2(-3.8f, 7.6f), new Vector2(4.1f, 7.2f)
            };
            foreach (var lc in lotusCoords)
            {
                var lg = new GameObject("LotusCluster").transform;
                lg.SetParent(transform, false);
                lg.localPosition = new Vector3(lc.x, -0.38f, lc.y);
                AddPrimitive(lg, "Pad", PrimitiveType.Cylinder, Vector3.zero, new Vector3(1.2f, 0.02f, 1.2f), padMat);
                AddPrimitive(lg, "Bloom", PrimitiveType.Sphere, new Vector3(0, 0.1f, 0), new Vector3(0.32f, 0.2f, 0.32f), lotusMat);
                _lotuses.Add(lg);
            }

            var rlCoords = new[]
            {
                new Vector2(-8.4f, 0.8f), new Vector2(-5.2f, 7.0f), new Vector2(5.4f, 6.6f), new Vector2(8.8f, -0.4f)
            };
            for (var i = 0; i < rlCoords.Length; i++)
            {
                var rc = rlCoords[i];
                var rl = new GameObject($"RiverLantern_{i}").transform;
                rl.SetParent(transform, false);
                var basePos = new Vector3(rc.x, -0.37f, rc.y);
                rl.localPosition = basePos;
                AddPrimitive(rl, "LanternCup", PrimitiveType.Cylinder, new Vector3(0, 0.11f, 0), new Vector3(0.32f, 0.1f, 0.32f), lanternGlowMat);
                _riverLanterns.Add((rl, basePos, i * 1.4f));
            }

            // Drifting Plum Blossom Particle System (Ultra-lightweight GPU particles)
            var pGo = new GameObject("DriftingPetals");
            pGo.transform.SetParent(transform, false);
            pGo.transform.localPosition = new Vector3(0, 8.5f, -1.5f);
            _petalParticles = pGo.AddComponent<ParticleSystem>();
            var main = _petalParticles.main;
            main.startLifetime = 9.5f;
            main.startSpeed = 0.65f;
            main.startSize = 0.18f;
            main.maxParticles = 140;
            main.gravityModifier = 0.06f;
            main.startColor = new Color(1f, 0.75f, 0.82f, 0.88f);
            var shape = _petalParticles.shape;
            shape.shapeType = ParticleSystemShapeType.Box;
            shape.scale = new Vector3(22f, 1f, 20f);

            // Rewrite & Mind-Read Shockwave Ring
            var pulseGo = GameObject.CreatePrimitive(PrimitiveType.Quad);
            pulseGo.name = "RewriteShockwave";
            DestroyImmediate(pulseGo.GetComponent<Collider>());
            pulseGo.transform.SetParent(transform, false);
            pulseGo.transform.localPosition = new Vector3(0, 0.22f, -1.5f);
            pulseGo.transform.localRotation = Quaternion.Euler(90f, 0, 0);
            _pulseMat = new Material(Shader.Find("InkDestiny/URP/MindReadAura") ?? ResolveUrpLit());
            _pulseMat.SetFloat("_Opacity", 0f);
            pulseGo.GetComponent<MeshRenderer>().sharedMaterial = _pulseMat;
            _pulseRing = pulseGo.transform;
        }

        public void SetMood(WorldMood mood) => _targetMood = mood;

        public void SyncFlags(WorldSceneFlags flags, bool mindReadActive)
        {
            _flags = flags ?? new WorldSceneFlags();
            _mindReadActive = mindReadActive;
            SetMood(_flags.GetMoodEnum());
        }

        public void TriggerRewritePulse()
        {
            if (_pulseMat != null) _pulseMat.SetColor("_TintColor", new Color(0.95f, 0.81f, 0.54f, 1f));
            _pulseProgress = 0f;
        }

        public void TriggerMindPulse()
        {
            if (_pulseMat != null) _pulseMat.SetColor("_TintColor", new Color(0.37f, 0.92f, 0.83f, 1f));
            _pulseProgress = 0f;
        }

        public void Tick(float elapsed, float dt)
        {
            // Sway lanterns
            for (var i = 0; i < _lanterns.Count; i++)
            {
                var (grp, light, phase) = _lanterns[i];
                grp.localRotation = Quaternion.Euler(
                    Mathf.Cos(elapsed * 1.05f + phase) * 2.2f,
                    0f,
                    Mathf.Sin(elapsed * 1.25f + phase) * 3.1f
                );
                light.intensity = 1.55f + (_flags.linExposed ? 0.35f : 0f) + Mathf.Sin(elapsed * 5.2f + phase) * 0.14f;
            }

            // Bob lotuses & river lanterns
            for (var i = 0; i < _lotuses.Count; i++)
            {
                var p = _lotuses[i].localPosition;
                p.y = -0.38f + Mathf.Sin(elapsed * 1.15f + i) * 0.025f;
                _lotuses[i].localPosition = p;
            }
            for (var i = 0; i < _riverLanterns.Count; i++)
            {
                var (node, basePos, phase) = _riverLanterns[i];
                node.localPosition = new Vector3(
                    basePos.x + Mathf.Sin(elapsed * 0.28f + phase) * 0.55f,
                    basePos.y + Mathf.Sin(elapsed * 1.5f + phase) * 0.022f,
                    basePos.z + Mathf.Cos(elapsed * 0.22f + phase) * 0.45f
                );
            }

            // Story-reactive lights
            if (_mindRimLight != null)
            {
                _mindRimLight.intensity = Mathf.Lerp(_mindRimLight.intensity, _mindReadActive ? 1.5f : 0f, dt * 3.5f);
            }
            if (_alertLight != null)
            {
                var targetAlert = _flags.guardsAlerted ? 2.1f + Mathf.Sin(elapsed * 5f) * 0.4f : 0f;
                _alertLight.intensity = Mathf.Lerp(_alertLight.intensity, targetAlert, dt * 4f);
            }

            // Shockwave expansion
            if (_pulseProgress < 1f && _pulseRing != null && _pulseMat != null)
            {
                _pulseProgress = Mathf.Min(1f, _pulseProgress + dt * 0.78f);
                var s = 1.5f + _pulseProgress * 18f;
                _pulseRing.localScale = new Vector3(s, s, 1f);
                _pulseMat.SetFloat("_Opacity", (1f - _pulseProgress) * 0.85f);
            }

            // Smooth mood transition
            Color targetFog, targetMoon, targetWarm;
            float targetWarmInt;
            switch (_targetMood)
            {
                case WorldMood.Tense:
                    targetFog = new Color(0.07f, 0.07f, 0.14f);
                    targetMoon = new Color(0.66f, 0.74f, 0.94f);
                    targetWarm = new Color(1.0f, 0.56f, 0.32f);
                    targetWarmInt = 3.0f;
                    break;
                case WorldMood.Exposed:
                    targetFog = new Color(0.11f, 0.06f, 0.09f);
                    targetMoon = new Color(0.96f, 0.81f, 0.66f);
                    targetWarm = new Color(1.0f, 0.4f, 0.3f);
                    targetWarmInt = 3.4f;
                    break;
                case WorldMood.Triumph:
                    targetFog = new Color(0.08f, 0.11f, 0.17f);
                    targetMoon = new Color(1.0f, 0.94f, 0.66f);
                    targetWarm = new Color(1.0f, 0.84f, 0.49f);
                    targetWarmInt = 3.7f;
                    break;
                case WorldMood.Eclipse:
                    targetFog = new Color(0.11f, 0.04f, 0.07f);
                    targetMoon = new Color(0.97f, 0.44f, 0.44f);
                    targetWarm = new Color(0.86f, 0.15f, 0.15f);
                    targetWarmInt = 2.1f;
                    break;
                default:
                    targetFog = new Color(0.05f, 0.08f, 0.14f);
                    targetMoon = new Color(0.78f, 0.88f, 1.0f);
                    targetWarm = new Color(1.0f, 0.74f, 0.44f);
                    targetWarmInt = 2.7f;
                    break;
            }
            RenderSettings.fogColor = Color.Lerp(RenderSettings.fogColor, targetFog, dt * 1.8f);
            if (_moonLight != null) _moonLight.color = Color.Lerp(_moonLight.color, targetMoon, dt * 1.8f);
            if (_warmFill != null)
            {
                _warmFill.color = Color.Lerp(_warmFill.color, targetWarm, dt * 1.8f);
                _warmFill.intensity = Mathf.Lerp(_warmFill.intensity, targetWarmInt, dt * 1.8f);
            }
        }

        public void Dispose()
        {
            if (gameObject != null) Destroy(gameObject);
        }
    }
}
