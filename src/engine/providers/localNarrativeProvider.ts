import type {
  INarrativeProvider,
  NarrativeDialogueContext,
  NarrativeDialogueOutput,
  NarrativeRewriteContext,
  NarrativeRewriteOutput,
} from '../../core/interfaces';
import type { DialogueIntent, GameState, NpcId, StoryPack, WorldSceneFlags } from '../../core/types';

export function classifyLocalIntent(input: string): DialogueIntent {
  const t = input.toLowerCase();
  if (/穿书|原著|剧本|女主|炮灰|改命|剧透|系统|天道|短剧/.test(t)) return 'meta';
  if (/毒|酒|茶|药|下毒|乌头|醉芙蓉|解药|喝|饮/.test(t)) return 'poison';
  if (/揭穿|证据|账本|账页|密信|三皇子|兵符|告发|反杀|拆穿|真面目|撒谎|装/.test(t)) return 'expose';
  if (/联手|合作|帮我|救|结盟|私奔|信任|一起|配合|保护|救人|弟弟/.test(t)) return 'ally';
  if (/退婚|威胁|滚|掀桌|杀|死|巴掌|休想|闭嘴|审/.test(t)) return 'threat';
  if (/柔弱|抱歉|求|怕|误会|体谅|谢谢|别怕|没事|安抚/.test(t)) return 'soft';
  return 'fallback';
}

export function applyOriginRewriteMultiplier(
  baseDivergence: number,
  basePressureDelta: number,
  state: GameState,
  pack: StoryPack
): { divergenceDelta: number; canonPressureDelta: number } {
  const origin = pack.origins.find((o) => o.id === state.originId);
  const divMult = origin?.rewriteDivergenceMultiplier ?? (state.originId === 'defier' ? 1.22 : 1);
  const presMult = origin?.rewritePressureMultiplier ?? (state.originId === 'defier' ? 1.3 : 1);
  return {
    divergenceDelta: Math.round(baseDivergence * divMult),
    canonPressureDelta: Math.round(basePressureDelta * presMult),
  };
}

export function analyzeCustomScriptLocally(ctx: NarrativeRewriteContext): NarrativeRewriteOutput {
  const { pack, beat, userDraft, state } = ctx;
  const text = userDraft.trim();
  const trustChanges: Partial<Record<NpcId, number>> = {};
  const suspicionChanges: Partial<Record<NpcId, number>> = {};
  const worldFlags: Partial<WorldSceneFlags> = {};
  let tag = '自由执笔';
  let divergence = 24;
  let pressure = -18;
  let feedback = '朱砂落纸，墨影震颤——你亲手改写了原著的命运轨迹！';

  for (const rule of pack.customRewriteRules ?? []) {
    const regex = new RegExp(rule.pattern);
    if (regex.test(text)) {
      tag = rule.tag;
      divergence += rule.divergenceBonus;
      pressure += rule.pressureBonus ?? 0;
      if (rule.feedback) feedback = rule.feedback;
      if (rule.worldFlags) {
        Object.assign(worldFlags, rule.worldFlags);
      }
      if (rule.trustChanges) {
        for (const [id, delta] of Object.entries(rule.trustChanges)) {
          if (typeof delta === 'number') {
            trustChanges[id] = (trustChanges[id] ?? 0) + delta;
          }
        }
      }
    }
  }

  if (!worldFlags.mood) {
    worldFlags.mood = beat.actNumber >= 3 ? 'triumph' : 'tense';
  }

  const mult = applyOriginRewriteMultiplier(divergence, pressure, state, pack);

  return {
    rewrittenScript: `【玩家亲笔改写】${text}`,
    tag,
    title: `自定义改写 · ${tag}`,
    divergenceDelta: mult.divergenceDelta,
    canonPressureDelta: mult.canonPressureDelta,
    trustChanges,
    suspicionChanges,
    worldFlags,
    sceneFeedback: feedback,
    providerId: 'local-semantic',
    usedLlm: false,
  };
}

export const localNarrativeProvider: INarrativeProvider = {
  id: 'local-semantic',
  name: '本地语义意图引擎（离线零延迟）',
  priority: 10,

  async generateDialogue(ctx: NarrativeDialogueContext): Promise<NarrativeDialogueOutput> {
    const { pack, npc, userInput, state } = ctx;
    const intent = classifyLocalIntent(userInput);
    const p = npc.freeReplyPersona;

    const map: Record<DialogueIntent, { reply: string; thought: string }> = {
      poison: { reply: p.poisonReply, thought: p.poisonThought },
      expose: { reply: p.exposeReply, thought: p.exposeThought },
      ally: { reply: p.allyReply, thought: p.allyThought },
      threat: { reply: p.threatReply, thought: p.threatThought },
      soft: { reply: p.softReply, thought: p.softThought },
      meta: { reply: p.metaReply, thought: p.metaThought },
      fallback: { reply: p.fallbackReply, thought: p.fallbackThought },
    };

    let trustDelta = 3;
    let suspicionDelta = 0;
    let divergenceDelta = 5;
    let marksContradiction = false;
    let setFlag: Partial<WorldSceneFlags> | undefined;

    for (const rule of npc.intentReactionRules ?? []) {
      if (rule.intents.includes(intent)) {
        trustDelta = rule.trustDelta ?? trustDelta;
        suspicionDelta = rule.suspicionDelta ?? suspicionDelta;
        divergenceDelta = rule.divergenceDelta ?? divergenceDelta;
        marksContradiction = rule.marksContradiction ?? marksContradiction;
        setFlag = rule.setFlag ?? setFlag;
        break;
      }
    }

    // Bonus when player actively cites a discovered clue
    const foundClueNames = pack.clues
      .filter((c) => state.discoveredClues.includes(c.id))
      .map((c) => c.name);
    const citedClue = foundClueNames.find((name) => userInput.includes(name.slice(0, 2)));
    if (citedClue) {
      divergenceDelta += 4;
    }

    return {
      reply: map[intent].reply,
      innerThought: map[intent].thought,
      trustDelta,
      suspicionDelta,
      divergenceDelta,
      marksContradiction,
      setFlag,
      narrativeLog: `你向${npc.name}自由发言，对方神色微动，局势悄然变化。`,
      providerId: this.id,
      usedLlm: false,
    };
  },

  async generateRewrite(ctx: NarrativeRewriteContext): Promise<NarrativeRewriteOutput> {
    return analyzeCustomScriptLocally(ctx);
  },
};
