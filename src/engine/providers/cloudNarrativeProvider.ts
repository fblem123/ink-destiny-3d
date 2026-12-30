import type {
  INarrativeProvider,
  NarrativeDialogueContext,
  NarrativeDialogueOutput,
  NarrativeRewriteContext,
  NarrativeRewriteOutput,
} from '../../core/interfaces';
import { requestCloudDialogue, requestCloudRewrite } from '../../services/cloudClient';
import { analyzeCustomScriptLocally } from './localNarrativeProvider';

export const cloudNarrativeProvider: INarrativeProvider = {
  id: 'cloud-gemini',
  name: 'Google Cloud Vertex AI / Gemini 云端叙事引擎',
  priority: 50,

  async generateDialogue(ctx: NarrativeDialogueContext): Promise<NarrativeDialogueOutput | null> {
    const cloudReply = await requestCloudDialogue(ctx.npc, ctx.userInput, ctx.state, ctx.pack);
    if (!cloudReply) return null;
    return {
      ...cloudReply,
      narrativeLog: `【云端 Gemini 演绎】${ctx.npc.name}对你的临场台词作出了动态回应！`,
      providerId: this.id,
      usedLlm: true,
    };
  },

  async generateRewrite(ctx: NarrativeRewriteContext): Promise<NarrativeRewriteOutput | null> {
    const cloudRewrite = await requestCloudRewrite(ctx.beat, ctx.userDraft, ctx.state);
    if (!cloudRewrite) return null;
    const base = analyzeCustomScriptLocally(ctx);
    return {
      ...base,
      rewrittenScript: cloudRewrite.rewrittenScript,
      tag: cloudRewrite.tag || base.tag,
      sceneFeedback: cloudRewrite.sceneFeedback || base.sceneFeedback,
      providerId: this.id,
      usedLlm: true,
    };
  },
};
