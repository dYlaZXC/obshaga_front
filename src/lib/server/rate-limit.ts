/**
 * Fixed-window attempt counter, per key (an IP, an email). In memory: it
 * protects one server process. Behind several instances use a shared store
 * (Redis) or the proxy's limit instead.
 */
export interface Limiter {
  /** Counts an attempt; false when the key is over the limit for this window. */
  hit: (key: string, now?: number) => boolean;
  /** Seconds until the key may try again (0 when it may now). */
  retryAfter: (key: string, now?: number) => number;
  reset: (key: string) => void;
}

export function createLimiter({ limit, windowMs }: { limit: number; windowMs: number }): Limiter {
  const hits = new Map<string, { count: number; start: number }>();

  const current = (key: string, now: number) => {
    const h = hits.get(key);
    if (!h || now - h.start >= windowMs) return null;
    return h;
  };

  return {
    hit: (key, now = Date.now()) => {
      // drop stale windows now and then so the map cannot grow without bound
      if (hits.size > 10_000) for (const [k, h] of hits) if (now - h.start >= windowMs) hits.delete(k);
      const h = current(key, now);
      if (!h) {
        hits.set(key, { count: 1, start: now });
        return true;
      }
      h.count += 1;
      return h.count <= limit;
    },
    retryAfter: (key, now = Date.now()) => {
      const h = current(key, now);
      return h && h.count > limit ? Math.ceil((h.start + windowMs - now) / 1000) : 0;
    },
    reset: (key) => {
      hits.delete(key);
    },
  };
}
