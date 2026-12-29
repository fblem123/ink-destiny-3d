import type { GameState, NpcDef, WorldSceneFlags } from '../core/types';
import { requestCloudDialogue } from '../services/cloudClient';
import { PHOENIX_BANQUET_STORY } from '../stories/phoenixBanquet';

export interface FreeDialogueResult {
  reply: string;
  innerThought: string;
  trustDelta: number;
  suspicionDelta: number;
  divergenceDelta: number;
  marksContradiction: boolean;
  setFlag?: Partial<WorldSceneFlags>;
  narrativeLog: string;
  usedLlm: boolean;
}

function classifyLocalIntent(input: string): 'poison' | 'expose' | 'ally' | 'threat' | 'soft' | 'meta' | 'fallback' {
  const t = input.toLowerCase();
  if (/穿书|原著|剧本|女主|炮灰|改命|剧透|系统|天道|短剧/.test(t)) return 'meta';
  if (/毒|酒|茶|药|下毒|乌头|醉芙蓉|解药|喝|饮/.test(t)) return 'poison';
  if (/揭穿|证据|账本|账页|密信|三皇子|兵符|告发|反杀|拆穿|真面目|撒谎|装/.test(t)) return 'expose';
  if (/联手|合作|帮我|救|结盟|私奔|信任|一起|配合|保护|救人|弟弟/.test(t)) return 'ally';
  if (/退婚|威胁|滚|掀桌|杀|死|巴掌|休想|闭嘴|审/.test(t)) return 'threat';
  if (/柔弱|抱歉|求|怕|误会|体谅|谢谢|别怕|没事|安抚/.test(t)) return 'soft';
  return 'fallback';
}

function evaluateLocalFreeDialogue(npc: NpcDef, input: string, state: GameState): FreeDialogueResult {
  const intent = classifyLocalIntent(input);
  const p = npc.freeReplyPersona;

  const map: Record<typeof intent, { reply: string; thought: string }> = {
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

  if (npc.id === 'lin_wanrou') {
    if (intent === 'poison' || intent === 'expose' || intent === 'threat') {
      trustDelta = -12;
      suspicionDelta = 16;
      divergenceDelta = 9;
      marksContradiction = true;
      setFlag = { mood: 'tense' };
    } else if (intent === 'soft') {
      trustDelta = 4;
      divergenceDelta = -2;
    }
  } else if (npc.id === 'xiao_jingheng') {
    if (intent === 'expose' || intent === 'poison' || intent === 'ally') {
      trustDelta = 11;
      suspicionDelta = -8;
      divergenceDelta = 9;
    } else if (intent === 'meta') {
      trustDelta = 8;
      divergenceDelta = 11;
    }
  } else if (npc.id === 'lu_chenzhou') {
    if (intent === 'ally' || intent === 'expose' || intent === 'poison') {
      trustDelta = 14;
      suspicionDelta = -10;
      divergenceDelta = 10;
      setFlag = { allianceWithLu: true };
    }
  } else if (npc.id === 'chuntao') {
    if (intent === 'ally' || intent === 'soft' || intent === 'poison') {
      trustDelta = 15;
      suspicionDelta = -12;
      divergenceDelta = 8;
      marksContradiction = true;
    } else if (intent === 'threat') {
      trustDelta = -10;
      suspicionDelta = 12;
    }
  }

  // Slight bonus if player references a clue they actually found
  const foundClueNames = PHOENIX_BANQUET_STORY.clues
    .filter((c) => state.discoveredClues.includes(c.id))
    .map((c) => c.name);
  const citedClue = foundClueNames.find((name) => input.includes(name.slice(0, 2)));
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
    usedLlm: false,
  };
}

export async function generateFreeDialogueReply(
  npc: NpcDef,
  userInput: string,
  state: GameState
): Promise<FreeDialogueResult> {
  const { llmConfig } = state;

  if (llmConfig.enabled && llmConfig.apiKey.trim() && llmConfig.endpoint.trim()) {
    try {
      const npcState = state.npcs[npc.id];
      const cluesText = state.discoveredClues
        .map((id) => PHOENIX_BANQUET_STORY.clues.find((c) => c.id === id)?.name)
        .filter(Boolean)
        .join('、');

      const systemPrompt = [
        `你正在扮演穿书古风短剧《凤鸣九霄》第三回「水榭毒酒夜宴」中的角色：${npc.name}（${npc.title}，${npc.roleTag}）。`,
        `表面人设：${npc.publicBio}`,
        `隐藏秘密：${npc.hiddenSecret}`,
        `当前关系：对玩家（沈清辞）好感度 ${npcState.trust}/100，戒心 ${npcState.suspicion}/100，剧情偏离度 ${state.divergence}%。`,
        `玩家已掌握线索：${cluesText || '暂无'}。`,
        `请严格返回 JSON 对象（不要包含 Markdown 代码块），字段如下：`,
        `{"reply":"角色表面说出口的古风台词(40-90字)","innerThought":"角色真实的内心想法OS，与表面形成戏剧反差(35-75字)","trustDelta":-20到20整数,"suspicionDelta":-20到20整数,"divergenceDelta":0到18整数,"marksContradiction":布尔值(若角色说谎露馅或言行矛盾则为true)}`,
      ].join('\n');

      const res = await fetch(llmConfig.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${llmConfig.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: llmConfig.model || 'gpt-4o-mini',
          temperature: 0.85,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: `沈清辞对你说：${userInput}` },
          ],
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const raw = data.choices?.[0]?.message?.content?.trim() || '';
        const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
        const parsed = JSON.parse(cleaned) as Partial<FreeDialogueResult>;
        if (parsed.reply && parsed.innerThought) {
          return {
            reply: String(parsed.reply),
            innerThought: String(parsed.innerThought),
            trustDelta: Math.max(-25, Math.min(25, Number(parsed.trustDelta ?? 4))),
            suspicionDelta: Math.max(-25, Math.min(25, Number(parsed.suspicionDelta ?? 0))),
            divergenceDelta: Math.max(-5, Math.min(20, Number(parsed.divergenceDelta ?? 8))),
            marksContradiction: Boolean(parsed.marksContradiction),
            narrativeLog: `【AI 实时演绎】${npc.name}对你的临场台词作出了意料之外的反应！`,
            usedLlm: true,
          };
        }
      }
    } catch {
      // Fall through cleanly to cloud or local semantic engine
    }
  }

  // Try Google Cloud Run Vertex AI / Gemini endpoint if available
  const cloudReply = await requestCloudDialogue(npc, userInput, state);
  if (cloudReply) {
    return {
      ...cloudReply,
      narrativeLog: `【云端 Gemini 演绎】${npc.name}对你的临场台词作出了动态回应！`,
      usedLlm: true,
    };
  }

  return evaluateLocalFreeDialogue(npc, userInput, state);
}
