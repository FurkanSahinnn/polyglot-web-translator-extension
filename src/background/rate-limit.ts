/**
 * Caps how often each kind of request may run, so a misbehaving page or a stuck
 * loop cannot spend the user's quota.
 *
 * Key checks and model probes have separate budgets: finding a working model can
 * take several probes, which used to use up the allowance for checking the key.
 */

const WINDOW_MS = 60_000;

const LIMITS = {
  translate: 30,
  'check-key': 10,
  'probe-model': 30
} as const;

const windows = new Map<string, { count: number; resetAt: number }>();

/** Counts the request and says whether it may run. `scope` splits the budget, e.g. by provider. */
export function takeRequest(kind: keyof typeof LIMITS, scope = ''): boolean {
  const key = `${kind}:${scope}`;
  const now = Date.now();
  const current = windows.get(key);

  if (!current || now >= current.resetAt) {
    windows.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (current.count >= LIMITS[kind]) return false;

  current.count += 1;
  return true;
}
