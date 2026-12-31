import type { AuthUser } from "./types";
import { hasSubscriptionTier, type SubscriptionTier } from "./types";

/** All platform features are available on the free tier. */
export const FEATURES = {
  /** Ad-free access is available to every player. */
  adFree: { minTier: "free" },
  /** Use Enchanted (alternate) art selections in matches. */
  enchantedArt: { minTier: "free" },
} as const satisfies Record<string, { minTier: SubscriptionTier }>;

export type FeatureKey = keyof typeof FEATURES;

export function hasFeature(user: AuthUser | null, key: FeatureKey): boolean {
  return hasSubscriptionTier(user, FEATURES[key].minTier);
}

export function getEnabledFeatures(user: AuthUser | null): Set<FeatureKey> {
  const enabled = new Set<FeatureKey>();
  for (const key of Object.keys(FEATURES) as FeatureKey[]) {
    if (hasFeature(user, key)) enabled.add(key);
  }
  return enabled;
}
