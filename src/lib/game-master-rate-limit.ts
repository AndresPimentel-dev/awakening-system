export type GeminiEndpoint = "mission_proposals" | "evolution_report";

const WINDOW_MS = 24 * 60 * 60 * 1000;
const DEFAULT_LIMITS: Record<GeminiEndpoint, number> = {
  mission_proposals: 3,
  evolution_report: 1,
};

export function createGeminiRateLimiter() {
  const requests = new Map<string, number[]>();

  return {
    consume(userId: string, endpoint: GeminiEndpoint, now = Date.now()): boolean {
      const key = `${userId}:${endpoint}`;
      const cutoff = now - WINDOW_MS;
      const recent = (requests.get(key) ?? []).filter((requestAt) => requestAt > cutoff);
      if (recent.length >= DEFAULT_LIMITS[endpoint]) {
        requests.set(key, recent);
        return false;
      }
      recent.push(now);
      requests.set(key, recent);

      if (requests.size > 10000) {
        for (const [requestKey, timestamps] of requests) {
          const active = timestamps.filter((requestAt) => requestAt > cutoff);
          if (active.length === 0) requests.delete(requestKey);
          else requests.set(requestKey, active);
        }
      }
      return true;
    },
  };
}

export const geminiRateLimiter = createGeminiRateLimiter();
