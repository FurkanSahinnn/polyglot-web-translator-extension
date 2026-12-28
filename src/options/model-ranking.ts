/**
 * Which model to use when the user has not chosen one.
 *
 * Translation is a short, high-volume task, so the small fast tier is the right
 * default everywhere: it is cheaper and quicker, and on a sentence of prose the
 * difference in quality is negligible.
 */

import type { ApiProviderType, DynamicModelItem } from '@/shared/types';

/** Model families per provider, most preferred first. Within one, the newest wins. */
const TIERS: Record<ApiProviderType, RegExp[]> = {
  gemini: [/^gemini-[\d.]+-flash$/, /flash-lite$/, /flash/, /^gemini-[\d.]+-pro$/],
  // OpenAI called its small tier "mini" up to GPT-5.4 and "luna" from GPT-5.6 on.
  openai: [
    /^gpt-[\d.]+o?-(?:luna|mini)$/,
    /^gpt-[\d.]+o?(?:-(?:terra|sol))?$/,
    /^gpt-[\d.]+-nano$/,
    /-(?:luna|mini)\b/
  ],
  claude: [/haiku/, /sonnet/, /opus/],
  openrouter: [
    /^google\/gemini-[\d.]+-flash$/,
    /^openai\/gpt-[\d.]+o?-(?:luna|mini)$/,
    /^anthropic\/claude-.*haiku/,
    /flash/,
    /-mini$/
  ]
};

/** Names that signal a model may change or vanish without notice. */
const UNSTABLE_MODEL = /(preview|experimental|-exp\b|-exp-|:free|nightly|alpha|beta)/i;

/** How far down the list a model's family sits; unlisted families come last. */
function tierOf(provider: ApiProviderType, value: string): number {
  const tiers = TIERS[provider];
  const id = value.toLowerCase();
  const index = tiers.findIndex((pattern) => pattern.test(id));
  return index === -1 ? tiers.length : index;
}

interface ModelVersion {
  /** Generation numbers, most significant first: "gpt-5.4-mini" gives 5, 4. */
  parts: number[];
  /** Anthropic's build date, as in "claude-haiku-4-5-20251001". */
  build: number;
  /** OpenAI's snapshot date, as in "gpt-4o-mini-2024-07-18". */
  snapshot: string;
}

/**
 * Dates are kept apart from the version. Compared position by position they would
 * swamp it: "claude-3-haiku-20240307" has its date where "claude-3-5-haiku" has
 * its 5, so the older model would win.
 */
function versionOf(id: string): ModelVersion {
  const snapshot = /\d{4}-\d{2}-\d{2}/.exec(id)?.[0] ?? '';
  const parts: number[] = [];
  let build = 0;

  for (const token of id.replace(snapshot, '').match(/\d+/g) ?? []) {
    if (/^20\d{6}$/.test(token)) build = Math.max(build, Number(token));
    else parts.push(Number(token));
  }
  return { parts, build, snapshot };
}

/** Newest first. A missing number counts as older than any present one. */
function byNewest(a: string, b: string): number {
  const left = versionOf(a);
  const right = versionOf(b);

  for (let index = 0; index < Math.max(left.parts.length, right.parts.length); index += 1) {
    const delta = (right.parts[index] ?? -1) - (left.parts[index] ?? -1);
    if (delta !== 0) return delta;
  }
  if (left.build !== right.build) return right.build - left.build;

  // The undated name follows the model's updates; a snapshot of it expires.
  if (!left.snapshot || !right.snapshot) return left.snapshot ? 1 : right.snapshot ? -1 : 0;
  return right.snapshot.localeCompare(left.snapshot);
}

/**
 * Every usable model, best first: family, then newest generation.
 *
 * Preview and experimental builds drop out while any stable model exists. They are
 * exactly the ones that get retired underneath a working setup.
 */
export function rankModels(
  provider: ApiProviderType,
  models: DynamicModelItem[]
): DynamicModelItem[] {
  const stable = models.filter((model) => !UNSTABLE_MODEL.test(model.value));
  const pool = stable.length > 0 ? stable : models;

  return [...pool].sort(
    (a, b) =>
      tierOf(provider, a.value) - tierOf(provider, b.value) ||
      byNewest(a.value, b.value) ||
      a.value.localeCompare(b.value)
  );
}

/** The list as a person reads it: the families we would pick from first, then A to Z. */
export function sortForDisplay(
  provider: ApiProviderType,
  models: DynamicModelItem[]
): DynamicModelItem[] {
  const top = rankModels(provider, models).filter(
    (model) => tierOf(provider, model.value) < TIERS[provider].length
  );
  const rest = models.filter((model) => !top.includes(model));
  return [...top, ...rest.sort((a, b) => a.label.localeCompare(b.label))];
}

export function recommendModel(provider: ApiProviderType, models: DynamicModelItem[]): string {
  return rankModels(provider, models)[0]?.value ?? '';
}

const MAX_AUTO_TRIES = 4;

/**
 * Two per tier keeps one starved family, say a generation with no free quota, from
 * using up every attempt before a different tier is reached.
 */
const MAX_PER_TIER = 2;

/**
 * The models to try, best first. One recommendation is not enough: it can be
 * retired, missing from the account's plan, or capped at zero free requests, and
 * its name does not say so.
 */
export function autoCandidates(
  provider: ApiProviderType,
  models: DynamicModelItem[],
  preferred?: string
): DynamicModelItem[] {
  // A model the user already had keeps its place at the front.
  const current = models.find((model) => model.value === preferred);
  const picked = current ? [current] : [];

  const perTier = new Map<number, number>();
  for (const model of rankModels(provider, models)) {
    if (picked.length >= MAX_AUTO_TRIES) break;
    if (model.value === current?.value) continue;

    const tier = tierOf(provider, model.value);
    const used = perTier.get(tier) ?? 0;
    if (used >= MAX_PER_TIER) continue;

    perTier.set(tier, used + 1);
    picked.push(model);
  }
  return picked;
}
