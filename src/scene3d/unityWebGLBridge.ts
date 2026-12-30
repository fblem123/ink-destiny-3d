import { eventBus } from '../core/eventBus';
import { gameStore } from '../core/gameStore';
import {
  DEFAULT_UNITY_BUILD_CONFIG,
  type IRenderEngineAdapter,
  type RenderEngineKind,
  type UnityBridgeStatus,
  type UnityWebGLBuildConfig,
} from './engineAdapter';
import {
  UNITY_PROTOCOL_VERSION,
  type UnityToWebEvent,
  type WebToUnityCommand,
} from './engineProtocol';
import { SceneManager } from './SceneManager';

interface UnityInstance {
  SendMessage: (gameObject: string, methodName: string, value?: string) => void;
  Quit: () => Promise<void>;
}

declare global {
  interface Window {
    createUnityInstance?: (
      canvas: HTMLCanvasElement,
      config: Record<string, unknown>,
      onProgress?: (progress: number) => void
    ) => Promise<UnityInstance>;
    InkDestinyUnityBridge?: {
      onUnityEvent: (jsonPayload: string) => void;
    };
  }
}

const UNITY_RECEIVER_OBJECT = 'InkDestinyBridge';
const UNITY_RECEIVER_METHOD = 'ReceiveWebCommand';

/** Built-in zero-download lightweight Three.js engine adapter */
export class ThreeRenderEngineAdapter implements IRenderEngineAdapter {
  public readonly kind: RenderEngineKind = 'three';
  public readonly label = 'Three.js 轻量内置引擎 (WebGL)';
  private manager: SceneManager | null = null;

  async mount(container: HTMLElement): Promise<void> {
    this.manager = new SceneManager(container);
  }

  dispose(): void {
    this.manager?.dispose();
    this.manager = null;
  }
}

/**
 * Unity 2022.3 LTS URP 14 WebGL Real-Time 2D/3D Engine Adapter.
 * Automatically mounts compiled Unity WebGL build from `/unity-build/Build/`,
 * binds bidirectional EventBus <-> Unity SendMessage/jslib bridge,
 * and allows seamless switching or fallback to Three.js when Unity binary isn't exported yet.
 */
export class UnityWebGLRenderEngineAdapter implements IRenderEngineAdapter {
  public readonly kind: RenderEngineKind = 'unity-webgl';
  public readonly label = 'Unity 2022.3 LTS URP 实时 2D/3D 引擎 (WebGL)';

  private config: UnityWebGLBuildConfig;
  private instance: UnityInstance | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private unsubscribers: (() => void)[] = [];
  private disposed = false;
  private onProgress?: (progress: number) => void;
  private onReady?: (engineVersion: string, pipeline: string) => void;

  constructor(
    config: UnityWebGLBuildConfig = DEFAULT_UNITY_BUILD_CONFIG,
    hooks?: {
      onProgress?: (progress: number) => void;
      onReady?: (engineVersion: string, pipeline: string) => void;
    }
  ) {
    this.config = config;
    this.onProgress = hooks?.onProgress;
    this.onReady = hooks?.onReady;
  }

  static async probeUnityBuild(config: UnityWebGLBuildConfig = DEFAULT_UNITY_BUILD_CONFIG): Promise<boolean> {
    try {
      const manifestUrl = config.buildUrl.replace(/\/Build\/?$/, '') + '/manifest.json';
      const manifestRes = await fetch(manifestUrl, { cache: 'no-store' });
      if (manifestRes.ok) {
        const ct = manifestRes.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const data = (await manifestRes.json()) as { available?: boolean };
          if (data.available === false) return false;
          if (data.available === true) return true;
        }
      }
      const res = await fetch(config.loaderUrl, { method: 'HEAD', cache: 'no-store' });
      const contentType = res.headers.get('content-type') || '';
      return res.ok && !contentType.includes('text/html');
    } catch {
      return false;
    }
  }

  private loadScript(src: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (window.createUnityInstance) {
        resolve();
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error(`无法加载 Unity WebGL Loader: ${src}`));
      document.body.appendChild(script);
    });
  }

  private send(cmd: WebToUnityCommand): void {
    if (!this.instance || this.disposed) return;
    try {
      this.instance.SendMessage(UNITY_RECEIVER_OBJECT, UNITY_RECEIVER_METHOD, JSON.stringify(cmd));
    } catch {
      // Ignore transient messages before Unity Awake completes
    }
  }

  private bindEvents(): void {
    window.InkDestinyUnityBridge = {
      onUnityEvent: (jsonPayload: string) => {
        if (this.disposed) return;
        try {
          const evt = JSON.parse(jsonPayload) as UnityToWebEvent;
          if (evt.type === 'UNITY_READY') {
            this.onReady?.(evt.engineVersion, evt.pipeline);
            this.syncInitialState();
          } else if (evt.type === 'NPC_CLICKED') {
            eventBus.emit('scene:npcClicked', { npcId: evt.npcId });
          } else if (evt.type === 'CLUE_CLICKED') {
            eventBus.emit('scene:clueClicked', { clueId: evt.clueId });
          } else if (evt.type === 'MARKERS_UPDATED') {
            eventBus.emit('scene:markersUpdated', { markers: evt.markers });
          }
        } catch {
          // Ignore malformed bridge messages
        }
      },
    };

    this.unsubscribers.push(
      eventBus.on('scene:cameraMode', ({ mode }) => this.send({ type: 'SET_CAMERA_MODE', mode })),
      eventBus.on('scene:focusNpc', ({ npcId }) => this.send({ type: 'FOCUS_NPC', npcId })),
      eventBus.on('scene:focusClue', ({ clueId }) => this.send({ type: 'FOCUS_CLUE', clueId })),
      eventBus.on('scene:navigateTo', ({ position }) =>
        this.send({ type: 'NAVIGATE_TO', x: position[0], y: position[1], z: position[2] })
      ),
      eventBus.on('scene:npcEmotion', ({ npcId, cue }) => this.send({ type: 'NPC_EMOTION', npcId, cue })),
      eventBus.on('scene:worldUpdated', ({ flags, mindReadActive, discoveredClues }) => {
        this.send({ type: 'SET_STARTED', started: gameStore.getState().started });
        this.send({ type: 'SYNC_WORLD', flags, mindReadActive, discoveredClues });
      }),
      eventBus.on('scene:rewritePulse', ({ intensity }) => this.send({ type: 'REWRITE_PULSE', intensity })),
      eventBus.on('scene:mindUnlockPulse', () => this.send({ type: 'MIND_UNLOCK_PULSE' })),
      eventBus.on('scene:resetPlayer', () => this.send({ type: 'RESET_PLAYER' })),
      eventBus.on('scene:storyPackChanged', ({ storyPackId }) =>
        this.send({ type: 'LOAD_STORY_PACK', storyPackId, apiBaseUrl: window.location.origin })
      )
    );
  }

  private syncInitialState(): void {
    const state = gameStore.getState();
    this.send({
      type: 'LOAD_STORY_PACK',
      storyPackId: state.storyPackId,
      apiBaseUrl: window.location.origin,
    });
    this.send({ type: 'SET_STARTED', started: state.started });
    this.send({ type: 'SET_CAMERA_MODE', mode: state.cameraMode });
    this.send({
      type: 'SYNC_WORLD',
      flags: state.worldFlags,
      mindReadActive: state.mindRead.status === 'unlocked' && state.mindRead.enabled,
      discoveredClues: state.discoveredClues,
    });
  }

  async mount(container: HTMLElement): Promise<void> {
    this.disposed = false;
    await this.loadScript(this.config.loaderUrl);
    if (this.disposed || !window.createUnityInstance) {
      throw new Error('Unity WebGL 运行时未初始化');
    }

    const canvas = document.createElement('canvas');
    canvas.id = 'unity-canvas';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.appendChild(canvas);
    this.canvas = canvas;

    this.bindEvents();

    this.instance = await window.createUnityInstance(
      canvas,
      {
        dataUrl: this.config.dataUrl,
        frameworkUrl: this.config.frameworkUrl,
        codeUrl: this.config.codeUrl,
        companyName: this.config.companyName,
        productName: this.config.productName,
        productVersion: this.config.productVersion,
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, 1.75),
      },
      (progress) => this.onProgress?.(progress)
    );

    this.syncInitialState();
  }

  dispose(): void {
    this.disposed = true;
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
    if (window.InkDestinyUnityBridge) {
      delete window.InkDestinyUnityBridge;
    }
    if (this.instance) {
      this.instance.Quit().catch(() => {});
      this.instance = null;
    }
    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
    this.canvas = null;
  }
}

/** Reactive Engine Host Controller coordinating Three.js <-> Unity WebGL switching */
type BridgeListener = () => void;

class RenderEngineHost {
  private container: HTMLElement | null = null;
  private activeAdapter: IRenderEngineAdapter | null = null;
  private listeners = new Set<BridgeListener>();

  private status: UnityBridgeStatus = {
    preferredEngine: 'unity-webgl',
    activeEngine: 'three',
    unityBuildDetected: false,
    unityReady: false,
    loadingProgress: 0,
    protocolVersion: UNITY_PROTOCOL_VERSION,
    statusMessage: '正在检测 Unity WebGL 导出包...',
  };

  private emit(): void {
    for (const l of this.listeners) l();
  }

  public getStatus = (): UnityBridgeStatus => this.status;

  public subscribe = (l: BridgeListener): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  public async mount(container: HTMLElement): Promise<void> {
    this.container = container;
    const hasUnity = await UnityWebGLRenderEngineAdapter.probeUnityBuild();
    this.status = {
      ...this.status,
      unityBuildDetected: hasUnity,
    };

    if (hasUnity && this.status.preferredEngine === 'unity-webgl') {
      await this.switchEngine('unity-webgl');
    } else {
      await this.switchEngine('three', hasUnity ? undefined : '未检测到 /unity-build/ 导出包，自动使用内置轻量 Three.js 引擎运行；在本地 Unity 导出 WebGL 后将自动无缝接入。');
    }
  }

  public async switchEngine(target: RenderEngineKind, customMessage?: string): Promise<void> {
    if (!this.container) return;

    this.activeAdapter?.dispose();
    this.activeAdapter = null;

    if (target === 'unity-webgl') {
      const hasUnity = await UnityWebGLRenderEngineAdapter.probeUnityBuild();
      if (!hasUnity) {
        this.status = {
          ...this.status,
          preferredEngine: 'unity-webgl',
          activeEngine: 'three',
          unityBuildDetected: false,
          unityReady: false,
          statusMessage:
            customMessage ||
            '尚未将 unity-client/ 导出至 public/unity-build/Build/，已自动保持内置 Three.js 引擎运行。',
        };
        const fallback = new ThreeRenderEngineAdapter();
        await fallback.mount(this.container);
        this.activeAdapter = fallback;
        this.emit();
        return;
      }

      this.status = {
        ...this.status,
        preferredEngine: 'unity-webgl',
        activeEngine: 'unity-webgl',
        unityBuildDetected: true,
        unityReady: false,
        loadingProgress: 0.05,
        statusMessage: '正在装载 Unity 2022.3 LTS URP WebGL 实时引擎...',
      };
      this.emit();

      try {
        const unityAdapter = new UnityWebGLRenderEngineAdapter(DEFAULT_UNITY_BUILD_CONFIG, {
          onProgress: (p) => {
            this.status = { ...this.status, loadingProgress: p };
            this.emit();
          },
          onReady: (ver, pipeline) => {
            this.status = {
              ...this.status,
              unityReady: true,
              loadingProgress: 1,
              statusMessage: `Unity ${ver} (${pipeline}) 实时 2D/3D 引擎已连接`,
            };
            this.emit();
          },
        });
        await unityAdapter.mount(this.container);
        this.activeAdapter = unityAdapter;
        this.emit();
        return;
      } catch {
        // Fall through cleanly to Three.js if Unity WebGL fails to boot
      }
    }

    const threeAdapter = new ThreeRenderEngineAdapter();
    await threeAdapter.mount(this.container);
    this.activeAdapter = threeAdapter;
    this.status = {
      ...this.status,
      preferredEngine: target,
      activeEngine: 'three',
      unityReady: false,
      loadingProgress: 1,
      statusMessage:
        customMessage || '当前使用轻量内置 Three.js 引擎（Unity WebGL 双向桥接协议 v1.0 已就绪）。',
    };
    this.emit();
  }

  public dispose(): void {
    this.activeAdapter?.dispose();
    this.activeAdapter = null;
    this.container = null;
  }
}

export const renderEngineHost = new RenderEngineHost();
