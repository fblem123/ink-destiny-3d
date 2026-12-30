import type {
  ICluePropFactory,
  INarrativeProvider,
  ISaveStorageAdapter,
  ISceneThemeBuilder,
} from './interfaces';
import type { ClueMeshType, SceneThemeId, StoryPack, StoryPackId } from './types';

/**
 * Central Registry for Hot-Pluggable Story Packs.
 * New stories (e.g. modern tycoon, Republic mystery, xianxia) register here
 * without modifying engine, store, or UI code.
 */
class StoryPackRegistry {
  private packs = new Map<StoryPackId, StoryPack>();
  private defaultId: StoryPackId | null = null;

  register(pack: StoryPack, isDefault = false): void {
    this.packs.set(pack.id, pack);
    if (isDefault || !this.defaultId) {
      this.defaultId = pack.id;
    }
  }

  get(id: StoryPackId): StoryPack {
    const found = this.packs.get(id);
    if (found) return found;
    return this.getDefault();
  }

  getDefault(): StoryPack {
    if (this.defaultId && this.packs.has(this.defaultId)) {
      return this.packs.get(this.defaultId)!;
    }
    const first = this.packs.values().next().value;
    if (!first) {
      throw new Error('No StoryPack registered in storyPackRegistry.');
    }
    return first;
  }

  list(): StoryPack[] {
    return Array.from(this.packs.values());
  }
}

/**
 * Priority-ordered Narrative Provider Chain.
 * Providers execute from highest priority to lowest; first non-null response wins.
 */
class NarrativeProviderRegistry {
  private providers = new Map<string, INarrativeProvider>();

  register(provider: INarrativeProvider): void {
    this.providers.set(provider.id, provider);
  }

  getOrdered(): INarrativeProvider[] {
    return Array.from(this.providers.values()).sort((a, b) => b.priority - a.priority);
  }
}

/**
 * Pluggable 3D Scene Theme Registry.
 */
class SceneThemeRegistry {
  private builders = new Map<SceneThemeId, ISceneThemeBuilder>();
  private fallbackId: SceneThemeId | null = null;

  register(builder: ISceneThemeBuilder, isDefault = false): void {
    this.builders.set(builder.themeId, builder);
    if (isDefault || !this.fallbackId) {
      this.fallbackId = builder.themeId;
    }
  }

  resolve(themeId: SceneThemeId): ISceneThemeBuilder {
    const found = this.builders.get(themeId);
    if (found) return found;
    if (this.fallbackId && this.builders.has(this.fallbackId)) {
      return this.builders.get(this.fallbackId)!;
    }
    const first = this.builders.values().next().value;
    if (!first) {
      throw new Error(`No 3D SceneThemeBuilder registered for "${themeId}".`);
    }
    return first;
  }

  list(): ISceneThemeBuilder[] {
    return Array.from(this.builders.values());
  }
}

/**
 * Pluggable 3D Clue Prop Factory Registry.
 */
class CluePropRegistry {
  private factories = new Map<ClueMeshType, ICluePropFactory>();

  register(factory: ICluePropFactory): void {
    this.factories.set(factory.propType, factory);
  }

  get(propType: ClueMeshType): ICluePropFactory | undefined {
    return this.factories.get(propType);
  }
}

/**
 * Pluggable Save Storage Adapter Registry (Cloud Run / Firestore / LocalStorage).
 */
class SaveStorageRegistry {
  private adapters = new Map<string, ISaveStorageAdapter>();

  register(adapter: ISaveStorageAdapter): void {
    this.adapters.set(adapter.id, adapter);
  }

  get(id: string): ISaveStorageAdapter | undefined {
    return this.adapters.get(id);
  }

  list(): ISaveStorageAdapter[] {
    return Array.from(this.adapters.values());
  }
}

export const storyPackRegistry = new StoryPackRegistry();
export const narrativeProviderRegistry = new NarrativeProviderRegistry();
export const sceneThemeRegistry = new SceneThemeRegistry();
export const cluePropRegistry = new CluePropRegistry();
export const saveStorageRegistry = new SaveStorageRegistry();
