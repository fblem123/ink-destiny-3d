interface CachedToken {
  token: string;
  expiresAt: number;
}

let cachedMetadataToken: CachedToken | null = null;

/**
 * Retrieves an OAuth2 access token from the Google Cloud Run / GCE Metadata Server
 * (Application Default Credentials) with in-memory caching.
 * Returns null gracefully when running outside Google Cloud.
 */
export async function getGcpAccessToken(): Promise<string | null> {
  if (process.env.GCP_ACCESS_TOKEN) {
    return process.env.GCP_ACCESS_TOKEN;
  }

  const now = Date.now();
  if (cachedMetadataToken && cachedMetadataToken.expiresAt > now + 60_000) {
    return cachedMetadataToken.token;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(
      'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
      {
        headers: { 'Metadata-Flavor': 'Google' },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);

    if (!res.ok) return null;
    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!data.access_token) return null;

    cachedMetadataToken = {
      token: data.access_token,
      expiresAt: now + (data.expires_in ?? 3000) * 1000,
    };
    return data.access_token;
  } catch {
    return null;
  }
}

export function getGcpConfig() {
  const projectId = process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || '';
  const location = process.env.GOOGLE_CLOUD_LOCATION || 'asia-east1';
  const firestoreEnabled = process.env.ENABLE_FIRESTORE === 'true' && Boolean(projectId);
  const aiProvider = (process.env.AI_PROVIDER || 'local') as 'vertex' | 'gemini-api' | 'local';
  const geminiModel = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const geminiApiKey = process.env.GEMINI_API_KEY || '';

  return {
    projectId,
    location,
    firestoreEnabled,
    aiProvider,
    geminiModel,
    geminiApiKey,
  };
}
