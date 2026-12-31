import type { AuthUser } from "../auth/types";

/** Guest accounts are eligible regardless of subscription metadata. */
export function accountAllowsAds(
  tier: unknown,
  expiresAt?: unknown,
  isAnonymous?: unknown,
): boolean {
  if (isAnonymous === true) return true;
  if (tier === "free") return true;
  // Unknown tiers and paid tiers without a valid expiration keep ads off.
  if (tier !== "tier2" && tier !== "tier3" && tier !== "tier4") return false;

  const expiration =
    expiresAt instanceof Date
      ? expiresAt.getTime()
      : typeof expiresAt === "string"
        ? Date.parse(expiresAt)
        : NaN;
  return expiration <= Date.now();
}

export type AdFreeUserState = {
  /** true = user should see ads; false = ad-free; undefined = not yet loaded */
  showAds: boolean | undefined;
  /** true once auth state has been resolved on the client */
  isLoaded: boolean;
};

/**
 * Pure helper: derive ad-free state from the Better Auth user object.
 *
 * SSR: during server render there is no `window`; we return `isLoaded: false`
 * so ad scripts never attempt to mount. The client layout should compute this
 * via `$derived` from the hydrated `authSession`, keeping subscription state
 * consistent between SSR and CSR.
 */
export function computeAdFreeState(user: AuthUser | null, isLoading: boolean): AdFreeUserState {
  if (typeof window === "undefined") {
    return { showAds: undefined, isLoaded: false };
  }

  if (isLoading) {
    return { showAds: undefined, isLoaded: false };
  }

  return {
    showAds:
      !user ||
      accountAllowsAds(user.subscriptionTier, user.subscriptionExpiresAt, user.isAnonymous),
    isLoaded: true,
  };
}
