using System.IO;
using InkDestiny.Bridge;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace InkDestiny.Editor
{
    /// <summary>
    /// One-click Unity 2022.3 LTS Editor Productivity Tools:
    /// 1) Creates the ready-to-play PavilionNightMain scene with InkDestinyBootstrap.
    /// 2) Exports a lightweight Gzip-compressed WebGL build straight into ../public/unity-build
    ///    so the React Web app and Cloud Run server immediately serve the Unity 2D/3D engine.
    /// </summary>
    public static class InkDestinySceneSetupTool
    {
        private const string MainScenePath = "Assets/Scenes/PavilionNightMain.unity";

        [MenuItem("墨命 (Ink Destiny)/1. 一键创建水榭夜宴 2D-3D 主场景", priority = 1)]
        public static void CreateMainScene()
        {
            Directory.CreateDirectory(Path.Combine(Application.dataPath, "Scenes"));

            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            // Main URP Camera
            var camGo = new GameObject("Main Camera");
            camGo.tag = "MainCamera";
            var cam = camGo.AddComponent<Camera>();
            cam.fieldOfView = 46f;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.035f, 0.055f, 0.105f);
            camGo.AddComponent<AudioListener>();
            camGo.transform.position = new Vector3(0f, 3.0f, 13.6f);
            camGo.transform.LookAt(new Vector3(0f, 2.0f, -1.2f));

            // Single-entry Bootstrapper (auto-spawns 3D Pavilion, Characters, Clues, 2D Portraits & WebGL Bridge)
            var bootGo = new GameObject("InkDestinyBootstrap");
            bootGo.AddComponent<InkDestinyBootstrap>();

            EditorSceneManager.SaveScene(scene, MainScenePath);
            EditorBuildSettings.scenes = new[]
            {
                new EditorBuildSettingsScene(MainScenePath, true)
            };

            AssetDatabase.Refresh();
            Debug.Log($"[InkDestiny] 已生成主场景 {MainScenePath} 并加入 Build Settings！现在可直接点击 Play 体验。");
        }

        [MenuItem("墨命 (Ink Destiny)/2. 一键导出轻量化 WebGL 至前端 public-unity-build", priority = 2)]
        public static void BuildLightweightWebGL()
        {
            if (!File.Exists(Path.Combine(Application.dataPath, "Scenes/PavilionNightMain.unity")))
            {
                CreateMainScene();
            }

            // Lightweight WebGL optimization settings for instant loading on Cloud Run
            PlayerSettings.companyName = "InkDestinyStudio";
            PlayerSettings.productName = "InkDestiny";
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Gzip;
            PlayerSettings.WebGL.decompressionFallback = false;
            PlayerSettings.WebGL.dataCaching = true;
            PlayerSettings.WebGL.exceptionSupport = WebGLExceptionSupport.ExplicitlyThrownExceptionsOnly;
            PlayerSettings.stripEngineCode = true;
            PlayerSettings.SetManagedStrippingLevel(BuildTargetGroup.WebGL, ManagedStrippingLevel.High);

            var targetDir = Path.GetFullPath(Path.Combine(Application.dataPath, "../../public/unity-build"));
            Directory.CreateDirectory(targetDir);

            var options = new BuildPlayerOptions
            {
                scenes = new[] { MainScenePath },
                locationPathName = targetDir,
                target = BuildTarget.WebGL,
                options = BuildOptions.None
            };

            var report = BuildPipeline.BuildPlayer(options);
            if (report.summary.result == UnityEditor.Build.Reporting.BuildResult.Succeeded)
            {
                var manifestPath = Path.Combine(targetDir, "manifest.json");
                File.WriteAllText(
                    manifestPath,
                    "{\n  \"available\": true,\n  \"protocolVersion\": \"1.0.0\",\n  \"engine\": \"Unity " + Application.unityVersion + " (URP 14)\"\n}\n"
                );
                Debug.Log($"[InkDestiny] WebGL 轻量化构建成功！输出目录：{targetDir}（总大小：{report.summary.totalSize / (1024f * 1024f):F2} MB）。运行 npm run build 并部署 Cloud Run 即可自动激活 Unity 引擎！");
            }
            else
            {
                Debug.LogError($"[InkDestiny] WebGL 构建失败：{report.summary.result}");
            }
        }
    }
}
