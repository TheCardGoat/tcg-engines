import { describe, expect, it } from "vitest";
import {
  SIMULATOR_SOCIAL_GAMES,
  getSimulatorSocialMetadata,
  renderSimulatorSocialHead,
  simulatorSocialMetaDescriptors,
} from "./simulator-social";

const metadata = (path: string) =>
  getSimulatorSocialMetadata(new URL(path, "https://staging.cardgoat.org"));
const quick = "/lorcana/simulator/sandbox/simulator/vs-ai/quick";

describe("public simulator share previews", () => {
  for (const [slug, name] of Object.entries(SIMULATOR_SOCIAL_GAMES)) {
    const entry = slug === "lorcana" ? quick : `/${slug}/simulator/practice`;
    it(`shares ${name} practice without deck or session data`, () => {
      const meta = metadata(
        `${entry}?mode=bot&deck=private&ticket=secret&playerId=p1&utm_source=discord#state`,
      )!;
      expect(meta.title).toBe(`${name} Practice vs Bot | TCG Online`);
      expect(meta.url).toBe(`https://tcg.online${entry}?mode=bot`);
      expect(meta.description).toContain("against a bot");
      expect(meta.image.endsWith(`${slug}-practice.png`)).toBe(true);
      expect(meta.imageWidth / meta.imageHeight).toBe(1200 / 630);
    });
    it(`keeps ${name} demo identity on a launch URL`, () => {
      const meta = metadata(`${entry}?demo=1&seed=random&mode=bot&playerDeck=private`)!;
      expect(meta.title).toBe(`${name} Free Demo | TCG Online`);
      expect(meta.description).toContain("No account needed.");
      expect(meta.image.endsWith(`${slug}-demo.png`)).toBe(true);
      expect(meta.url).toBe(
        `https://tcg.online${slug === "lorcana" ? `${quick}?demo=1` : `/${slug}/simulator/demo`}`,
      );
    });
  }

  it.each(["manual", "self"])("describes %s as controlling both sides", (mode) => {
    const meta = metadata(`/riftbound/simulator/practice?mode=${mode}`)!;
    expect(meta.title).toContain("Solo Practice");
    expect(meta.description).toContain("Control both sides");
    expect(meta.url.endsWith("?mode=self")).toBe(true);
  });

  it.each(["practice", "play/practice", "vs-ai"])("supports the %s entry alias", (entry) => {
    expect(metadata(`/gundam/simulator/${entry}`)?.title).toContain("Gundam Practice");
  });

  it.each(["cyberpunk", "flesh-and-blood"])("shares the %s tutorial", (slug) => {
    const meta = metadata(`/${slug}/simulator/tutorial/?utm_source=discord`)!;
    expect(meta.title).toContain("Tutorial");
    expect(meta.description).toContain("guided first game");
    expect(meta.image.endsWith(`${slug}-tutorial.png`)).toBe(true);
    expect(meta.url.endsWith("/tutorial")).toBe(true);
  });

  it("recognizes the Cyberpunk demo fixture destination", () => {
    expect(metadata("/cyberpunk/simulator/tests/demo")?.url).toBe(
      "https://tcg.online/cyberpunk/simulator/demo",
    );
  });

  it.each([
    "/riftbound/simulator/matches/private/games/private?demo=1",
    "/riftbound/simulator/practice/private?demo=1",
    "/riftbound/simulator/replay/private",
    "/riftbound/simulator/tests/demo",
    "/riftbound/simulator/tutorial",
    "/lorcana/simulator/practice",
    "/unknown/simulator/practice",
    "/__proto__/simulator/practice",
    "/%E0%A4%A/simulator/practice",
    "/riftbound/simulator/practice-extra",
  ])("does not apply public metadata to %s", (path) => {
    expect(metadata(path)).toBeNull();
  });

  it("includes complete Open Graph and Twitter metadata in initial shell HTML", () => {
    const url = new URL(`${quick}?demo=1&deck=%22%3E%3Cscript%3E`, "https://tcg.online");
    const html = renderSimulatorSocialHead(url);
    expect(html).toContain("<title>Disney Lorcana Free Demo | TCG Online</title>");
    expect(html).toContain('property="og:image:width" content="1200"');
    expect(html).toContain('property="og:image:height" content="630"');
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    expect(html).toContain('rel="canonical"');
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("deck=");
    expect(renderSimulatorSocialHead(new URL("https://tcg.online/"))).toBe("");
  });

  it("uses the same image, text, and URL across social tags", () => {
    const meta = metadata("/riftbound/simulator/practice?mode=bot")!;
    const tags = simulatorSocialMetaDescriptors(meta);
    expect(tags).toContainEqual({ property: "og:image", content: meta.image });
    expect(tags).toContainEqual({ name: "twitter:image", content: meta.image });
    expect(tags).toContainEqual({ property: "og:url", content: meta.url });
    expect(tags).toContainEqual({ name: "twitter:title", content: meta.title });
  });
});
