const WINDOW_MS = 60_000;
const hits = new Map<string, { count: number; reset: number }>();

/** Best-effort in-memory rate limit (per server instance). Nothing about the request text is stored. */
export function rateLimited(ip: string): boolean {
  const max = Number(process.env.RATE_LIMIT_PER_MIN) || 15;
  const now = Date.now();
  if (hits.size > 500) {
    for (const [k, v] of hits) if (now > v.reset) hits.delete(k);
  }
  const h = hits.get(ip);
  if (!h || now > h.reset) {
    hits.set(ip, { count: 1, reset: now + WINDOW_MS });
    return false;
  }
  h.count++;
  return h.count > max;
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}
