export const PRODUCTION_PLATFORM_ORIGIN = "https://tcg.online";
const STAGING_PLATFORM_ORIGIN = "https://staging.cardgoat.org";

export function isPlatformOrigin(origin: string): boolean {
  return origin === PRODUCTION_PLATFORM_ORIGIN || origin === STAGING_PLATFORM_ORIGIN;
}

// Railway can promote one image across environments. Only the two hosted
// sites use the page origin. Local and embedded clients keep their own config.
export function browserPlatformOrigin(): string | undefined {
  const origin = typeof window === "undefined" ? undefined : window.location.origin;
  return origin && isPlatformOrigin(origin) ? origin : undefined;
}
