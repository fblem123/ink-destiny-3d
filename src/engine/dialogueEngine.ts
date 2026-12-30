import type { NarrativeDialogueOutput } from '../core/interfaces';
import { narrativeProviderRegistry } from '../core/registries';
import type { GameState, NpcDef, StoryPack } from '../core/types';
import { getStoryPack } from '../stories';
import { registerBuiltInNarrativeProviders } from './providers';
import { localNarrativeProvider } from './providers/localNarrativeProvider';

registerBuiltInNarrativeProviders();

export type FreeDialogueResult = NarrativeDialogueOutput;

/**
 * Generates a free-form NPC reply by cascading through registered INarrativeProvider
 * implementations in priority order: Custom LLM -> Cloud Gemini -> Local Semantic Engine.
 */
export async function generateFreeDialogueReply(
  npc: NpcDef,
  userInput: string,
  state: GameState,
  pack?: StoryPack
): Promise<FreeDialogueResult> {
  const activePack = pack ?? getStoryPack(state.storyPackId);
  const ctx = { pack: activePack, npc, userInput, state };

  for (const provider of narrativeProviderRegistry.getOrdered()) {
    try {
      const result = await provider.generateDialogue(ctx);
      if (result) return result;
    } catch {
      // Fall through gracefully to next provider in chain
    }
  }

  return (await localNarrativeProvider.generateDialogue(ctx))!;
}
