import type { GameState, NpcId, RewritePreset, ScriptBeatDef, WorldSceneFlags } from '../core/types';
import { requestCloudRewrite } from '../services/cloudClient';

export interface CustomRewriteResult {
  rewrittenScript: string;
  tag: string;
  title: string;
  divergenceDelta: number;
  canonPressureDelta: number;
  trustChanges: Partial<Record<NpcId, number>>;
  suspicionChanges: Partial<Record<NpcId, number>>;
  worldFlags: Partial<WorldSceneFlags>;
  sceneFeedback: string;
  usedLlm: boolean;
}

export function applyOriginRewriteMultiplier(
  baseDivergence: number,
  basePressureDelta: number,
  state: GameState
): { divergenceDelta: number; canonPressureDelta: number } {
  const isDefier = state.originId === 'defier';
  return {
    divergenceDelta: Math.round(baseDivergence * (isDefier ? 1.22 : 1)),
    canonPressureDelta: Math.round(basePressureDelta * (isDefier ? 1.3 : 1)),
  };
}

export function buildPresetRewriteResult(preset: RewritePreset, state: GameState): CustomRewriteResult {
  const mult = applyOriginRewriteMultiplier(preset.divergenceDelta, preset.canonPressureDelta, state);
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
    usedLlm: false,
  };
}

function analyzeCustomScriptLocally(beat: ScriptBeatDef, rawText: string, state: GameState): CustomRewriteResult {
  const text = rawText.trim();
  const trustChanges: Partial<Record<NpcId, number>> = {};
  const suspicionChanges: Partial<Record<NpcId, number>> = {};
  const worldFlags: Partial<WorldSceneFlags> = {};
  let tag = '自由执笔';
  let divergence = 24;
  let pressure = -18;
  let feedback = '朱砂落纸，墨影震颤——你亲手改写了原著的命运轨迹！';

  if (/摔|碎|掀桌|砸|泼/.test(text)) {
    worldFlags.wineShattered = true;
    worldFlags.linExposed = true;
    worldFlags.mood = 'exposed';
    trustChanges.lin_wanrou = -26;
    trustChanges.xiao_jingheng = 14;
    tag = '霸气掀桌';
    divergence += 8;
    pressure -= 6;
    feedback = '玉盏骤碎，水榭灯火骤亮——你的掀桌改写震慑全场！';
  } else if (/换杯|调换|偷换|反敬|让她喝/.test(text)) {
    worldFlags.wineSwapped = true;
    worldFlags.linExposed = true;
    worldFlags.mood = 'exposed';
    trustChanges.lin_wanrou = -30;
    trustChanges.xiao_jingheng = 18;
    tag = '反杀换盏';
    divergence += 8;
    pressure -= 6;
    feedback = '主案青玉酒壶悄然易位！你令毒计原封不动反噬给了设局之人！';
  }

  if (/退婚|私奔|离开|江湖|出逃|陆沉舟/.test(text)) {
    worldFlags.allianceWithLu = true;
    worldFlags.mood = worldFlags.mood || 'moonlit';
    trustChanges.lu_chenzhou = (trustChanges.lu_chenzhou ?? 0) + 26;
    trustChanges.chuntao = (trustChanges.chuntao ?? 0) + 14;
    tag = '踏月出局';
    divergence += 7;
    feedback = '月洞门梅风骤起，你改写的剧本为自己撕开了一条通往自由的生路！';
  }

  if (/世子|萧景珩|联手|暗卫|收网|三皇子|密信|账/.test(text)) {
    worldFlags.guardsAlerted = true;
    worldFlags.secretRevealed = true;
    worldFlags.linExposed = true;
    worldFlags.mood = 'triumph';
    trustChanges.xiao_jingheng = (trustChanges.xiao_jingheng ?? 0) + 20;
    trustChanges.lu_chenzhou = (trustChanges.lu_chenzhou ?? 0) + 14;
    tag = '权谋逆转';
    divergence += 6;
    pressure -= 8;
  }

  if (/穿书|剧本|天道|作者|主宰|改写世界/.test(text)) {
    worldFlags.mood = 'triumph';
    tag = '破壁执笔';
    divergence += 12;
    pressure -= 14;
    feedback = '金墨自卷轴倾泻而出，整座水榭仿佛听见了造物主的批注！';
  }

  if (!worldFlags.mood) {
    worldFlags.mood = beat.actNumber >= 3 ? 'triumph' : 'tense';
  }

  const mult = applyOriginRewriteMultiplier(divergence, pressure, state);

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
    usedLlm: false,
  };
}

export async function executeCustomScriptRewrite(
  beat: ScriptBeatDef,
  userDraft: string,
  state: GameState
): Promise<CustomRewriteResult> {
  const localFallback = analyzeCustomScriptLocally(beat, userDraft, state);
  const { llmConfig } = state;

  if (llmConfig.enabled && llmConfig.apiKey.trim() && llmConfig.endpoint.trim()) {
    try {
      const prompt = [
        `你是穿书短剧《凤鸣九霄》的剧本改写引擎。`,
        `当前幕次：${beat.actTitle}`,
        `原著剧本：${beat.originalText}`,
        `玩家希望改写为：${userDraft}`,
        `请将玩家构想润色为一段富有古风短剧爽感的正式改写剧本(50-110字)，返回纯 JSON：`,
        `{"rewrittenScript":"润色后的改写剧本","tag":"4字短剧标签如反杀换盏","sceneFeedback":"1句3D场景反馈播报"}`,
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
          messages: [{ role: 'user', content: prompt }],
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const raw = data.choices?.[0]?.message?.content?.trim() || '';
        const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
        const parsed = JSON.parse(cleaned) as {
          rewrittenScript?: string;
          tag?: string;
          sceneFeedback?: string;
        };
        if (parsed.rewrittenScript) {
          return {
            ...localFallback,
            rewrittenScript: parsed.rewrittenScript,
            tag: parsed.tag || localFallback.tag,
            sceneFeedback: parsed.sceneFeedback || localFallback.sceneFeedback,
            usedLlm: true,
          };
        }
      }
    } catch {
      // Fallback gracefully
    }
  }

  // Try Google Cloud Run Vertex AI / Gemini endpoint if available
  const cloudRewrite = await requestCloudRewrite(beat, userDraft, state);
  if (cloudRewrite) {
    return {
      ...localFallback,
      rewrittenScript: cloudRewrite.rewrittenScript,
      tag: cloudRewrite.tag,
      sceneFeedback: cloudRewrite.sceneFeedback,
      usedLlm: true,
    };
  }

  return localFallback;
}
