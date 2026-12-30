import { storyPackRegistry } from '../core/registries';
import type { StoryPack } from '../core/types';
import { PHOENIX_BANQUET_STORY } from './phoenixBanquet';

/**
 * Reserved expansion slots displayed in the Story Pack browser,
 * demonstrating hot-pluggable StoryPack + SceneTheme architecture.
 */
export interface UpcomingStorySlot {
  id: string;
  bookTitle: string;
  chapterTitle: string;
  genre: string;
  sceneThemeId: string;
  teaser: string;
}

export const UPCOMING_STORY_SLOTS: UpcomingStorySlot[] = [
  {
    id: 'gilded-heir-v1',
    bookTitle: '《绯夜继承人》',
    chapterTitle: '第七集 · 顶层酒会遗嘱风波',
    genre: '现代豪门穿书',
    sceneThemeId: 'penthouse_gala',
    teaser: '穿成豪门真假千金剧里的替罪炮灰，在水晶宴会厅当众改写遗嘱宣读剧本。',
  },
  {
    id: 'jade-immortal-v1',
    bookTitle: '《青冥问剑录》',
    chapterTitle: '第十回 · 问心台灵脉试炼',
    genre: '东方修仙穿书',
    sceneThemeId: 'immortal_peak',
    teaser: '穿成即将被夺灵根的宗门大师姐，于云海飞瀑仙亭逆转天劫命书。',
  },
];

let initialized = false;

export function registerBuiltInStoryPacks(): void {
  if (initialized) return;
  initialized = true;
  storyPackRegistry.register(PHOENIX_BANQUET_STORY, true);
}

/** Convenience helper so any module resolves the active story pack without hardcoding */
export function getStoryPack(storyPackId?: string): StoryPack {
  registerBuiltInStoryPacks();
  return storyPackId ? storyPackRegistry.get(storyPackId) : storyPackRegistry.getDefault();
}

export { PHOENIX_BANQUET_STORY };
