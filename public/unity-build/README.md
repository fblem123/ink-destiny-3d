# Unity WebGL Export Target Directory

Export your Unity 2022.3 LTS WebGL build from `unity-client/` directly into this directory (`public/unity-build/`) using:

- **Menu**: `墨命 (Ink Destiny) -> 导出轻量化 WebGL 至 Web 前端`
- Expected output files:
  - `public/unity-build/Build/InkDestiny.loader.js`
  - `public/unity-build/Build/InkDestiny.data.gz`
  - `public/unity-build/Build/InkDestiny.framework.js.gz`
  - `public/unity-build/Build/InkDestiny.wasm.gz`

Once present, `npm run build` copies them to `dist/unity-build/` and both the React `UnityWebGLRenderEngineAdapter` and Cloud Run `server/index.ts` automatically activate the Unity 2022.3 LTS URP 2D/3D engine with zero code changes.
