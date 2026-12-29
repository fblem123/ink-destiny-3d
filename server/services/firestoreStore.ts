import { getGcpAccessToken, getGcpConfig } from './gcpAuth.js';

export interface SaveSlotDocument {
  slotId: string;
  updatedAt: string;
  bookTitle: string;
  originId: string | null;
  divergence: number;
  canonPressure: number;
  mindReadStatus: string;
  payloadJson: string;
}

export interface CommunityStorySummary {
  id: string;
  title: string;
  genre: string;
  author: string;
  synopsis: string;
  createdAt: string;
}

// Graceful local fallback store when running outside Cloud Run / Firestore
const memorySaves = new Map<string, SaveSlotDocument>();
const memoryStories: CommunityStorySummary[] = [
  {
    id: 'phoenix-banquet-v1',
    title: '《凤鸣九霄 · 水榭毒酒夜宴》',
    genre: '古风权谋穿书',
    author: '官方首发卷',
    synopsis: '穿成活不过三集的炮灰嫡女沈清辞，在子夜毒酒宴上搜证拆局、剧情解锁读心并朱砂改命。',
    createdAt: '2026-12-29T00:00:00.000Z',
  },
];

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'default';
}

function firestoreDocUrl(projectId: string, collection: string, docId: string): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${collection}/${encodeURIComponent(docId)}`;
}

export class CloudSaveStore {
  async saveSlot(doc: SaveSlotDocument): Promise<{ backend: 'firestore' | 'memory'; savedAt: string }> {
    const cleanId = sanitizeId(doc.slotId);
    const record: SaveSlotDocument = { ...doc, slotId: cleanId, updatedAt: new Date().toISOString() };
    const cfg = getGcpConfig();

    if (cfg.firestoreEnabled && cfg.projectId) {
      const token = await getGcpAccessToken();
      if (token) {
        const res = await fetch(firestoreDocUrl(cfg.projectId, 'ink_destiny_saves', cleanId), {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            fields: {
              slotId: { stringValue: record.slotId },
              updatedAt: { stringValue: record.updatedAt },
              bookTitle: { stringValue: record.bookTitle },
              originId: { stringValue: record.originId ?? '' },
              divergence: { integerValue: String(Math.round(record.divergence)) },
              canonPressure: { integerValue: String(Math.round(record.canonPressure)) },
              mindReadStatus: { stringValue: record.mindReadStatus },
              payloadJson: { stringValue: record.payloadJson },
            },
          }),
        });
        if (res.ok) {
          return { backend: 'firestore', savedAt: record.updatedAt };
        }
      }
    }

    memorySaves.set(cleanId, record);
    return { backend: 'memory', savedAt: record.updatedAt };
  }

  async loadSlot(slotId: string): Promise<{ backend: 'firestore' | 'memory'; doc: SaveSlotDocument | null }> {
    const cleanId = sanitizeId(slotId);
    const cfg = getGcpConfig();

    if (cfg.firestoreEnabled && cfg.projectId) {
      const token = await getGcpAccessToken();
      if (token) {
        const res = await fetch(firestoreDocUrl(cfg.projectId, 'ink_destiny_saves', cleanId), {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const raw = (await res.json()) as {
            fields?: Record<string, { stringValue?: string; integerValue?: string }>;
          };
          const f = raw.fields;
          if (f?.payloadJson?.stringValue) {
            return {
              backend: 'firestore',
              doc: {
                slotId: f.slotId?.stringValue ?? cleanId,
                updatedAt: f.updatedAt?.stringValue ?? '',
                bookTitle: f.bookTitle?.stringValue ?? '',
                originId: f.originId?.stringValue || null,
                divergence: Number(f.divergence?.integerValue ?? 0),
                canonPressure: Number(f.canonPressure?.integerValue ?? 0),
                mindReadStatus: f.mindReadStatus?.stringValue ?? 'locked',
                payloadJson: f.payloadJson.stringValue,
              },
            };
          }
        }
      }
    }

    return { backend: 'memory', doc: memorySaves.get(cleanId) ?? null };
  }

  async listStories(): Promise<{ backend: 'firestore' | 'memory'; stories: CommunityStorySummary[] }> {
    const cfg = getGcpConfig();
    if (cfg.firestoreEnabled && cfg.projectId) {
      const token = await getGcpAccessToken();
      if (token) {
        const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/ink_destiny_stories?pageSize=20`;
        const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) {
          const data = (await res.json()) as {
            documents?: { fields?: Record<string, { stringValue?: string }> }[];
          };
          const docs = (data.documents ?? []).map((d) => ({
            id: d.fields?.id?.stringValue ?? '',
            title: d.fields?.title?.stringValue ?? '',
            genre: d.fields?.genre?.stringValue ?? '',
            author: d.fields?.author?.stringValue ?? '穿书作者',
            synopsis: d.fields?.synopsis?.stringValue ?? '',
            createdAt: d.fields?.createdAt?.stringValue ?? '',
          }));
          return { backend: 'firestore', stories: [...memoryStories, ...docs] };
        }
      }
    }

    return { backend: 'memory', stories: memoryStories };
  }
}

export const cloudSaveStore = new CloudSaveStore();
