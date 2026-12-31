/** Public simulator entry points only. Never share match credentials or deck payloads. */
export const SIMULATOR_SOCIAL_GAMES = {
  riftbound: "Riftbound",
  "alpha-clash": "Alpha Clash",
  "one-piece": "One Piece",
  gundam: "Gundam",
  cyberpunk: "Cyberpunk",
  lorcana: "Disney Lorcana",
  "flesh-and-blood": "Flesh and Blood",
  "grand-archive": "Grand Archive",
  naruto: "Naruto Card Game",
} as const;

export type SimulatorSocialMode = "practice" | "demo" | "tutorial";
export interface SimulatorSocialMetadata {
  title: string;
  description: string;
  url: string;
  image: string;
  imageAlt: string;
  imageWidth: number;
  imageHeight: number;
}

const SITE_URL = "https://tcg.online";
const LORCANA_PRACTICE = "/lorcana/simulator/sandbox/simulator/vs-ai/quick";

export function getSimulatorSocialMetadata(url: URL): SimulatorSocialMetadata | null {
  const path = url.pathname.replace(/\/+$/, "");
  const match =
    /^\/([^/]+)\/simulator\/(practice|play\/practice|vs-ai|tutorial|demo|tests\/demo)$/.exec(path);
  const slug = path === LORCANA_PRACTICE ? "lorcana" : match?.[1];
  if (!slug || !Object.hasOwn(SIMULATOR_SOCIAL_GAMES, slug)) return null;
  // Lorcana has its own app and public entry path.
  if (slug === "lorcana" && path !== LORCANA_PRACTICE) return null;
  const route = match?.[2];
  if (route === "tutorial" && slug !== "cyberpunk" && slug !== "flesh-and-blood") return null;
  if (route === "tests/demo" && slug !== "cyberpunk") return null;
  const game = SIMULATOR_SOCIAL_GAMES[slug as keyof typeof SIMULATOR_SOCIAL_GAMES];
  const mode: SimulatorSocialMode =
    route === "tutorial"
      ? "tutorial"
      : route === "demo" || route === "tests/demo" || url.searchParams.get("demo") === "1"
        ? "demo"
        : "practice";
  const manual = ["self", "manual"].includes(url.searchParams.get("mode") ?? "");
  const label =
    mode === "tutorial"
      ? "Tutorial"
      : mode === "demo"
        ? "Free Demo"
        : manual
          ? "Solo Practice"
          : "Practice vs Bot";
  const description =
    mode === "tutorial"
      ? `Learn ${game} by playing. Follow a guided first game on TCG Online.`
      : mode === "demo"
        ? `Try ${game} online for free. Start a demo with ready-to-play decks. No account needed.`
        : manual
          ? `Practice ${game} online for free. Control both sides, test your deck, and explore your next play on TCG Online.`
          : `Play ${game} against a bot for free. Test decks, try new strategies, and practice at your own pace on TCG Online.`;
  const canonical = new URL(
    mode === "demo" && slug !== "lorcana" ? `/${slug}/simulator/demo` : path,
    SITE_URL,
  );
  if (slug === "lorcana" && mode === "demo") canonical.searchParams.set("demo", "1");
  if (mode === "practice") canonical.searchParams.set("mode", manual ? "self" : "bot");
  return {
    title: `${game} ${label} | TCG Online`,
    description,
    url: canonical.href,
    image: `https://cdn.tcg.online/public/thecardgoat/social/simulator/v1/${slug}-${mode}.png`,
    imageAlt: `${game} ${mode} on TCG Online`,
    imageWidth: 1200,
    imageHeight: 630,
  };
}

/** Framework-neutral descriptors for React Router and the client-only Lorcana shell. */
export function simulatorSocialMetaDescriptors(meta: SimulatorSocialMetadata) {
  return [
    { title: meta.title },
    { name: "description", content: meta.description },
    { tagName: "link" as const, rel: "canonical", href: meta.url },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "TCG Online" },
    { property: "og:title", content: meta.title },
    { property: "og:description", content: meta.description },
    { property: "og:url", content: meta.url },
    { property: "og:image", content: meta.image },
    { property: "og:image:type", content: "image/png" },
    { property: "og:image:width", content: String(meta.imageWidth) },
    { property: "og:image:height", content: String(meta.imageHeight) },
    { property: "og:image:alt", content: meta.imageAlt },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: meta.title },
    { name: "twitter:description", content: meta.description },
    { name: "twitter:image", content: meta.image },
    { name: "twitter:image:alt", content: meta.imageAlt },
  ];
}

/** Lorcana's practice pages disable SSR; their initial shell still needs crawler metadata. */
export function renderSimulatorSocialHead(url: URL): string {
  const meta = getSimulatorSocialMetadata(url);
  if (!meta) return "";
  const escape = (value: string) =>
    value.replace(/[&<>"']/g, (char) => {
      const entities: Record<string, string> = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      };
      return entities[char]!;
    });
  return simulatorSocialMetaDescriptors(meta)
    .map((tag) => {
      if (tag.title) return `<title>${escape(tag.title)}</title>`;
      const { tagName = "meta", ...attributes } = tag;
      const attrs = Object.entries(attributes)
        .filter(([, value]) => value !== undefined)
        .map(([key, value]) => `${key}="${escape(value)}"`)
        .join(" ");
      return `<${tagName} ${attrs}>`;
    })
    .join("\n");
}
