import type {
  INarrativeProvider,
  NarrativeDialogueContext,
  NarrativeDialogueOutput,
  NarrativeRewriteContext,
  NarrativeRewriteOutput,
} from '../../core/interfaces';
import { analyzeCustomScriptLocally } from './localNarrativeProvider';

export const customLlmProvider: INarrativeProvider = {
  id: 'custom-llm',
  name: '自定义 OpenAI 兼容大模型接口',
  priority: 100,

  async generateDialogue(ctx: NarrativeDialogueContext): Promise<NarrativeDialogueOutput | null> {
    const { llmConfig } = ctx.state;
    if (!llmConfig.enabled || !llmConfig.apiKey.trim() || !llmConfig.endpoint.trim()) {
      return null;
    }

    try {
      const { pack, npc, userInput, state } = ctx;
      const npcState = state.npcs[npc.id];
      const cluesText = state.discoveredClues
        .map((id) => pack.clues.find((c) => c.id === id)?.name)
        .filter(Boolean)
        .join('、');

      const systemPrompt = [
        `你正在扮演穿书短剧${pack.bookTitle}${pack.chapterTitle}中的角色：${npc.name}（${npc.title}，${npc.roleTag}）。`,
        `表面人设：${npc.publicBio}`,
        `隐藏秘密：${npc.hiddenSecret}`,
        `当前关系：对玩家（${pack.protagonistName}）好感度 ${npcState?.trust ?? 50}/100，戒心 ${npcState?.suspicion ?? 50}/100，剧情偏离度 ${state.divergence}%。`,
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
            { role: 'user', content: `${pack.protagonistName}对你说：${userInput}` },
          ],
        }),
      });

      if (!res.ok) return null;
      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const raw = data.choices?.[0]?.message?.content?.trim() || '';
      const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
      const parsed = JSON.parse(cleaned) as Partial<NarrativeDialogueOutput>;
      if (!parsed.reply || !parsed.innerThought) return null;

      return {
        reply: String(parsed.reply),
        innerThought: String(parsed.innerThought),
        trustDelta: Math.max(-25, Math.min(25, Number(parsed.trustDelta ?? 4))),
        suspicionDelta: Math.max(-25, Math.min(25, Number(parsed.suspicionDelta ?? 0))),
        divergenceDelta: Math.max(-5, Math.min(20, Number(parsed.divergenceDelta ?? 8))),
        marksContradiction: Boolean(parsed.marksContradiction),
        narrativeLog: `【AI 实时演绎】${npc.name}对你的临场台词作出了意料之外的反应！`,
        providerId: this.id,
        usedLlm: true,
      };
    } catch {
      return null;
    }
  },

  async generateRewrite(ctx: NarrativeRewriteContext): Promise<NarrativeRewriteOutput | null> {
    const { llmConfig } = ctx.state;
    if (!llmConfig.enabled || !llmConfig.apiKey.trim() || !llmConfig.endpoint.trim()) {
      return null;
    }

    try {
      const { pack, beat, userDraft } = ctx;
      const prompt = [
        `你是穿书短剧${pack.bookTitle}的剧本改写引擎。`,
        `当前幕次：${beat.actTitle}`,
        `原著剧本：${beat.originalText}`,
        `玩家希望改写为：${userDraft}`,
        `请将玩家构想润色为一段富有短剧爽感的正式改写剧本(50-110字)，返回纯 JSON：`,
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

      if (!res.ok) return null;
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
      if (!parsed.rewrittenScript) return null;

      const base = analyzeCustomScriptLocally(ctx);
      return {
        ...base,
        rewrittenScript: parsed.rewrittenScript,
        tag: parsed.tag || base.tag,
        sceneFeedback: parsed.sceneFeedback || base.sceneFeedback,
        providerId: this.id,
        usedLlm: true,
      };
    } catch {
      return null;
    }
  },
};
