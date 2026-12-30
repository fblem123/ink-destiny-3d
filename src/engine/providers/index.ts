import { narrativeProviderRegistry } from '../../core/registries';
import { cloudNarrativeProvider } from './cloudNarrativeProvider';
import { customLlmProvider } from './customLlmProvider';
import { localNarrativeProvider } from './localNarrativeProvider';

let registered = false;

export function registerBuiltInNarrativeProviders(): void {
  if (registered) return;
  registered = true;
  narrativeProviderRegistry.register(customLlmProvider);
  narrativeProviderRegistry.register(cloudNarrativeProvider);
  narrativeProviderRegistry.register(localNarrativeProvider);
}
