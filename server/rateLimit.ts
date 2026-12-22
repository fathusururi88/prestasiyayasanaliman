interface RateBucket {
  count: number;
  resetAt: number;
}

export class LoginRateLimiter {
  private buckets = new Map<string, RateBucket>();
  private readonly windowMs: number;
  private readonly maxPerIp: number;
  private readonly maxPerIpEmail: number;

  constructor(options?: { windowMs?: number; maxPerIp?: number; maxPerIpEmail?: number }) {
    this.windowMs = options?.windowMs ?? 15 * 60 * 1000; // 15 menit
    this.maxPerIp = options?.maxPerIp ?? 10;
    this.maxPerIpEmail = options?.maxPerIpEmail ?? 5;
  }

  private prune(now: number): void {
    if (this.buckets.size < 1000) return;
    for (const [key, bucket] of this.buckets.entries()) {
      if (bucket.resetAt <= now) {
        this.buckets.delete(key);
      }
    }
  }

  private getActive(key: string, now: number): RateBucket | null {
    const existing = this.buckets.get(key);
    if (!existing) return null;
    if (existing.resetAt <= now) {
      this.buckets.delete(key);
      return null;
    }
    return existing;
  }

  public check(ip: string, email?: string): { allowed: true } | { allowed: false; retryAfterSec: number } {
    const now = Date.now();
    this.prune(now);

    const ipKey = `ip:${ip}`;
    const ipBucket = this.getActive(ipKey, now);
    if (ipBucket && ipBucket.count >= this.maxPerIp) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((ipBucket.resetAt - now) / 1000)),
      };
    }

    if (email) {
      const pairKey = `pair:${ip}:${email.trim().toLowerCase()}`;
      const pairBucket = this.getActive(pairKey, now);
      if (pairBucket && pairBucket.count >= this.maxPerIpEmail) {
        return {
          allowed: false,
          retryAfterSec: Math.max(1, Math.ceil((pairBucket.resetAt - now) / 1000)),
        };
      }
    }

    return { allowed: true };
  }

  public recordFailure(ip: string, email?: string): void {
    const now = Date.now();
    this.prune(now);

    const bump = (key: string) => {
      const cur = this.getActive(key, now);
      if (cur) {
        cur.count += 1;
      } else {
        this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
      }
    };

    bump(`ip:${ip}`);
    if (email) {
      bump(`pair:${ip}:${email.trim().toLowerCase()}`);
    }
  }

  public resetPair(ip: string, email: string): void {
    this.buckets.delete(`pair:${ip}:${email.trim().toLowerCase()}`);
  }
}
