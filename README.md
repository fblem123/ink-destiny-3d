# 墨命 · 穿书改命录 (`ink-destiny-3d`)

一款轻量化、高自由度的 **3D 沉浸式穿书/穿越短剧互动游戏**，已升级为 **GitHub + Google Cloud（Cloud Run + Firestore + Vertex AI / Gemini）** 全栈云端架构。

## 云端全栈架构

- **前端（Vite + React 19 + TypeScript + Three.js）**：纯程序化 3D 古风夜宴水榭（总 gzip ~247 KB，零重资产下载），支持第一/第三人称切换、剧情解锁式读心术、自由对话与朱砂改写剧本。
- **Cloud Run 一体化服务端（`server/index.ts`）**：零臃肿依赖的 Node 22 原生 HTTP 服务，同时托管前端静态资源与 `/api/*` 云端接口，监听 `$PORT`（默认 `8080`）。
- **Cloud Firestore 持久化（`server/services/firestoreStore.ts`）**：通过 Cloud Run ADC 自动鉴权，存储玩家云端存档（`/api/saves/:slotId`）与社区剧本目录（`/api/stories`）；本地无凭证时自动回退内存存储。
- **Vertex AI / Gemini 云端叙事引擎（`server/services/geminiNarrative.ts`）**：服务端安全调用 Vertex AI（ADC）或 Gemini API 驱动自由对话与自定义剧本润色（`/api/dialogue`、`/api/rewrite`），免暴露 API Key；本地离线自动降级至内置语义引擎。
- **CI/CD 自动化（`.github/workflows/deploy-cloud-run.yml` & `cloudbuild.yaml`）**：Push 至 `main` 自动执行类型检查、全栈构建并部署至 Google Cloud Run。

## 本地运行与测试

```bash
# 1. 安装依赖
npm install

# 2. 仅前端开发模式（离线可用）
npm run dev

# 3. 构建并启动完整 Cloud Run 一体化服务（前端 + /api/*）
npm run build
npm start
# 访问 http://127.0.0.1:8080 与 http://127.0.0.1:8080/api/health
```

## Google Cloud 一键部署指南

### 方式 A：通过 GitHub Actions 自动部署（推荐）
在 GitHub 仓库的 **Settings → Secrets and variables → Actions** 中配置：
- **Variables**：`GCP_PROJECT_ID`（你的 GCP 项目 ID）、`GCP_REGION`（如 `asia-east1`）、`CLOUD_RUN_SERVICE`（如 `ink-destiny-3d`）
- **Secrets**：`GCP_WORKLOAD_IDENTITY_PROVIDER`、`GCP_SERVICE_ACCOUNT`

推送到 `main` 分支后，工作流会自动构建并输出公网 Cloud Run URL。

### 方式 B：通过 Cloud Build / Cloud Run 源码部署
在已安装并登录 `gcloud` CLI 的终端中执行（先通过 `gcloud help run deploy` 确认参数）：
```bash
gcloud run deploy ink-destiny-3d \
  --source . \
  --region=asia-east1 \
  --project=<YOUR_GCP_PROJECT_ID> \
  --allow-unauthenticated \
  --set-env-vars=GOOGLE_CLOUD_PROJECT=<YOUR_GCP_PROJECT_ID>,GOOGLE_CLOUD_LOCATION=asia-east1,ENABLE_FIRESTORE=true,AI_PROVIDER=vertex,GEMINI_MODEL=gemini-2.5-flash
```
