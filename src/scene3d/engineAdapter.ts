import type { RenderEngineKind, UnityBridgeStatus } from './engineProtocol';

export interface IRenderEngineAdapter {
  readonly kind: RenderEngineKind;
  readonly label: string;
  mount(container: HTMLElement): Promise<void>;
  dispose(): void;
}

export interface UnityWebGLBuildConfig {
  /** Base folder served under public/unity-build (copied to dist/unity-build) */
  buildUrl: string;
  loaderUrl: string;
  dataUrl: string;
  frameworkUrl: string;
  codeUrl: string;
  productName: string;
  companyName: string;
  productVersion: string;
}

export const DEFAULT_UNITY_BUILD_CONFIG: UnityWebGLBuildConfig = {
  buildUrl: '/unity-build/Build',
  loaderUrl: '/unity-build/Build/InkDestiny.loader.js',
  dataUrl: '/unity-build/Build/InkDestiny.data.gz',
  frameworkUrl: '/unity-build/Build/InkDestiny.framework.js.gz',
  codeUrl: '/unity-build/Build/InkDestiny.wasm.gz',
  productName: 'InkDestiny3D',
  companyName: 'InkDestinyStudio',
  productVersion: '1.0.0',
};

export type { RenderEngineKind, UnityBridgeStatus };
