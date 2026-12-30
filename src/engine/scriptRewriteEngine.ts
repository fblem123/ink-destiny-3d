import type { NarrativeRewriteOutput } from '../core/interfaces';
import { narrativeProviderRegistry } from '../core/registries';
import type { GameState, RewritePreset, ScriptBeatDef, StoryPack } from '../core/types';
import { getStoryPack } from '../stories';
import { registerBuiltInNarrativeProviders } from './providers';
import { analyzeCustomScriptLocally, applyOriginRewriteMultiplier } from './providers/localNarrativeProvider';

registerBuiltInNarrativeProviders();

export type CustomRewriteResult = NarrativeRewriteOutput;

export function buildPresetRewriteResult(
  preset: RewritePreset,
  state: GameState,
  pack?: StoryPack
): CustomRewriteResult {
  const activePack = pack ?? getStoryPack(state.storyPackId);
  const mult = applyOriginRewriteMultiplier(
    preset.divergenceDelta,
    preset.canonPressureDelta,
    state,
    activePack
  );
  return {
    rewrittenScript: preset.rewrittenScript,
    tag: preset.tag,
    title: preset.title,
    divergenceDelta: mult.divergenceDelta,
    canonPressureDelta: mult.canonPressureDelta,
    trustChanges: preset.trustChanges ?? {},
    suspicionChanges: preset.suspicionChanges ?? {},
    worldFlags: preset.worldFlags ?? {},
    sceneFeedback: preset.sceneFeedback,
    providerId: 'preset-template',
    usedLlm: false,
  };
}

/**
 * Executes a free-form player script rewrite by cascading through registered
 * INarrativeProvider implementations in priority order.
 */
export async function executeCustomScriptRewrite(
  beat: ScriptBeatDef,
  userDraft: string,
  state: GameState,
  pack?: StoryPack
): Promise<CustomRewriteResult> {
  const activePack = pack ?? getStoryPack(state.storyPackId);
  const ctx = { pack: activePack, beat, userDraft, state };

  for (const provider of narrativeProviderRegistry.getOrdered()) {
    try {
      const result = await provider.generateRewrite(ctx);
      if (result) return result;
    } catch {
      // Fall through cleanly
    }
  }

  return analyzeCustomScriptLocally(ctx);
}
