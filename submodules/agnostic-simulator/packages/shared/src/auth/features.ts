import { accountAllowsAds } from "../ads/ad-free-user";
import type { AuthUser } from "./types";
import { hasSubscriptionTier, type SubscriptionTier } from "./types";

export const FEATURES = {
  /** Ad-free access while the subscription is active. */
  adFree: { minTier: "tier2" },
  /** Use Enchanted (alternate) art selections in matches. */
  enchantedArt: { minTier: "free" },
} as const satisfies Record<string, { minTier: SubscriptionTier }>;

export type FeatureKey = keyof typeof FEATURES;

export function hasFeature(user: AuthUser | null, key: FeatureKey): boolean {
  if (key === "adFree") {
    return (
      !!user &&
      !accountAllowsAds(user.subscriptionTier, user.subscriptionExpiresAt, user.isAnonymous)
    );
  }
  return hasSubscriptionTier(user, FEATURES[key].minTier);
}

export function getEnabledFeatures(user: AuthUser | null): Set<FeatureKey> {
  const enabled = new Set<FeatureKey>();
  for (const key of Object.keys(FEATURES) as FeatureKey[]) {
    if (hasFeature(user, key)) enabled.add(key);
  }
  return enabled;
}
