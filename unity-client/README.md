# 《墨命 · 穿书改命录》Unity 2022.3 LTS 实时 2D/3D 交互引擎

本目录是与现网 Web / Google Cloud Run 后端 **双端同构、无缝桥接** 的 **Unity 2022.3 LTS (URP 14)** 实时 2D/3D 引擎工程。

## 架构分层与可扩展接口

工程按 5 个独立 Assembly Definition（`.asmdef`）严格解耦，编译快、可热插拔扩展：

1. **`InkDestiny.Core`**（纯 C#，`noEngineReferences: true`，可脱离 Unity 直接用 `.NET` 单元测试）：
   - `DomainModels.cs`：与 Web 端 `src/core/types.ts` 100% 同构的领域数据模型。
   - `EngineInterfaces.cs`：五大扩展接口：
     - `INarrativeProvider`（叙事引擎扩展：本地语义 / Cloud Run Vertex-Gemini / 自定义 LLM）
     - `IStoryPackLoader`（剧本包加载器：Resources JSON / Addressables / 云端拉取）
     - `IPortrait2DRenderer`（2D 立绘渲染契约：内置精灵卡片，预留 **Spine / Live2D** 直接接入）
     - `IAudioDriver`（五声音效合成接口）
     - `IHostBridge`（WebGL <-> React 双向宿主通信桥）
   - `TypedEventBus.cs` / `Registries.cs` / `GameStore.cs`（含不可变回溯快照 `CaptureSnapshot` / `RestoreSnapshot`）。
2. **`InkDestiny.Engine`**：
   - `MindReadSystem.cs`（剧情条件解锁读心术）
   - `LocalSemanticProvider.cs`（零延迟本地意图识别 & 朱砂改写引擎）
   - `CloudRunNarrativeProvider.cs`（直连 `https://ink-destiny-game.cloud.run/api/*`）
   - `StoryEngine.cs` & `PentatonicAudioEngine.cs`（零音频文件的程序化古筝五声合成器）。
3. **`InkDestiny.Scene2D3D`** + **`Assets/Shaders/`**：
   - 3 套轻量化 URP 14 自定义着色器：`URP_MoonlitWater.shader`（波动月影荷池）、`URP_GuofengSilkToon.shader`（国风丝绸边缘光 + 动态青璃读心 Rim）、`URP_MindReadAura.shader`（纯数学 8 瓣莲纹读心法阵）。
   - `SceneThemeRegistry.cs` & `PavilionWorldBuilder.cs`（程序化重檐飞檐翘角水榭、八角宫灯、月洞门、荷池河灯、剧情氛围联动）。
   - `CharacterActor2D3D.cs`、`CluePropActor.cs`、`HybridCameraRig.cs`、`Scene2D3DManager.cs`。
4. **`InkDestiny.UI`** & **`InkDestiny.Bridge`**：
   - `HybridPortrait2DStage.cs`（2D 立绘舞台，支持美术绑定精灵或替换 Spine/Live2D）
   - `StandaloneOverlayController.cs`（在 Unity Editor / PC / 移动端独立运行时自动启用；嵌入 React WebGL 时自动隐身避免双层 UI）
   - `WebGLBridgeController.cs` + `Assets/Plugins/WebGL/InkDestinyWebGLBridge.jslib`（与前端 `src/scene3d/unityWebGLBridge.ts` 共用 `v1.0.0` 强类型 JSON 协议）。

---

## 快速上手（Unity 2022.3 LTS）

1. 在 **Unity Hub** 中选择 **Add project from disk**，打开本目录 `unity-client/`（推荐 **Unity 2022.3.50f1 LTS**）。
2. 等待 UPM 自动拉取 URP 14 与 `com.unity.nuget.newtonsoft-json`。
3. 点击顶部菜单：**`墨命 (Ink Destiny) → 1. 一键创建水榭夜宴 2D-3D 主场景`**。
4. 点击 **Play** 即可在编辑器中直接漫游 3D 水榭、查验线索、解锁读心与自由对话！

## 一键导出轻量化 WebGL 并融合至线上 Web 端

1. 点击顶部菜单：**`墨命 (Ink Destiny) → 2. 一键导出轻量化 WebGL 至前端 public-unity-build`**。
   - 自动开启 Gzip 压缩、High 代码裁剪与 Data Caching，产物直接输出至 `../public/unity-build/Build/`。
2. 回到仓库根目录执行 `npm run build` 并部署到 Cloud Run：
   - 服务端 [`server/index.ts`](../server/index.ts) 已原生支持 `.wasm` 与 `.gz`/`.br` 的 `Content-Encoding` 响应头；
   - 前端 [`unityWebGLBridge.ts`](../src/scene3d/unityWebGLBridge.ts) 探测到 `/unity-build/Build/InkDestiny.loader.js` 后将自动启用 **Unity 2022.3 LTS URP 实时 2D/3D 引擎**，未导出时则自动使用内置 Three.js 引擎，双端零缝隙衔接。
