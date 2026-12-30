import { getGcpAccessToken, getGcpConfig } from './gcpAuth.js';

export interface CloudDialogueRequest {
  npcName: string;
  npcTitle: string;
  roleTag: string;
  publicBio: string;
  hiddenSecret: string;
  trust: number;
  suspicion: number;
  divergence: number;
  discoveredClues: string[];
  userInput: string;
}

export interface CloudRewriteRequest {
  actTitle: string;
  originalText: string;
  userDraft: string;
  divergence: number;
}

async function callGeminiJson(systemPrompt: string, userPrompt: string): Promise<string | null> {
  const cfg = getGcpConfig();
  if (cfg.aiProvider === 'local') return null;

  const body = {
    systemInstruction: {
      parts: [{ text: systemPrompt }],
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: userPrompt }],
      },
    ],
    generationConfig: {
      temperature: 0.85,
      responseMimeType: 'application/json',
    },
  };

  let url = '';
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  if (cfg.aiProvider === 'vertex' && cfg.projectId) {
    const token = await getGcpAccessToken();
    if (!token) return null;
    url = `https://${cfg.location}-aiplatform.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/locations/${encodeURIComponent(cfg.location)}/publishers/google/models/${encodeURIComponent(cfg.geminiModel)}:generateContent`;
    headers.Authorization = `Bearer ${token}`;
  } else if (cfg.aiProvider === 'gemini-api' && cfg.geminiApiKey) {
    url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.geminiModel)}:generateContent?key=${encodeURIComponent(cfg.geminiApiKey)}`;
  } else {
    return null;
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  if (!res.ok) return null;

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? null;
}

export async function generateCloudDialogue(req: CloudDialogueRequest) {
  const systemPrompt = [
    `你正在扮演穿书古风短剧《凤鸣九霄》第三回「水榭毒酒夜宴」中的角色：${req.npcName}（${req.npcTitle}，${req.roleTag}）。`,
    `表面人设：${req.publicBio}`,
    `隐藏秘密：${req.hiddenSecret}`,
    `当前数值：好感 ${req.trust ?? 50}/100，戒心 ${req.suspicion ?? 50}/100，剧情偏离度 ${req.divergence ?? 0}%。`,
    `玩家已掌握线索：${(Array.isArray(req.discoveredClues) ? req.discoveredClues : []).join('、') || '暂无'}。`,
    `严格输出 JSON：{"reply":"表面古风台词(40-90字)","innerThought":"真实内心想法OS，形成强烈戏剧反差(35-75字)","trustDelta":-20到20整数,"suspicionDelta":-20到20整数,"divergenceDelta":0到18整数,"marksContradiction":布尔值}`,
  ].join('\n');

  const raw = await callGeminiJson(systemPrompt, `沈清辞对你说：${req.userInput}`);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (typeof parsed.reply !== 'string' || typeof parsed.innerThought !== 'string') return null;
    return {
      reply: parsed.reply,
      innerThought: parsed.innerThought,
      trustDelta: Math.max(-25, Math.min(25, Number(parsed.trustDelta ?? 4))),
      suspicionDelta: Math.max(-25, Math.min(25, Number(parsed.suspicionDelta ?? 0))),
      divergenceDelta: Math.max(-5, Math.min(20, Number(parsed.divergenceDelta ?? 8))),
      marksContradiction: Boolean(parsed.marksContradiction),
    };
  } catch {
    return null;
  }
}

export async function generateCloudRewrite(req: CloudRewriteRequest) {
  const systemPrompt = [
    `你是穿书短剧《凤鸣九霄》的云端朱砂剧本改写引擎。`,
    `请根据玩家构想，将原著剧情改写成富有古风短剧爽感的正式新剧本（55-120字）。`,
    `严格输出 JSON：{"rewrittenScript":"改写后的新剧本","tag":"4字短剧标签","sceneFeedback":"1句3D场景视觉播报"}`,
  ].join('\n');

  const userPrompt = `幕次：${req.actTitle}\n原著：${req.originalText}\n当前偏离度：${req.divergence}%\n玩家改写构想：${req.userDraft}`;
  const raw = await callGeminiJson(systemPrompt, userPrompt);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (typeof parsed.rewrittenScript !== 'string') return null;
    return {
      rewrittenScript: parsed.rewrittenScript,
      tag: typeof parsed.tag === 'string' ? parsed.tag : '云端执笔',
      sceneFeedback:
        typeof parsed.sceneFeedback === 'string'
          ? parsed.sceneFeedback
          : '云端朱砂落定，水榭夜色随之剧变！',
    };
  } catch {
    return null;
  }
}
