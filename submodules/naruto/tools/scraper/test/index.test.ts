import { readFile } from "node:fs/promises";

import { describe, expect, it, vi } from "vitest";

import {
  discoverNextChunkUrls,
  extractExBurstCardDetail,
  extractExBurstCatalogEntries,
  extractSimulatorCardsFromBundle,
  reconcileSources,
  scrapeNarutoCardGameSimulator,
  scrapeExBurst,
  reconcileRefresh,
  type NarutoCommunityCardSnapshot,
  type ExBurstCommunitySource,
  type SimulatorCommunitySource,
} from "../src/index.ts";

async function fixture(name: string): Promise<string> {
  return readFile(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
}

describe("Naruto community-source scraper", () => {
  it("discovers only same-origin Next.js chunks", async () => {
    expect(
      discoverNextChunkUrls(
        await fixture("simulator-collection.html"),
        "https://narutocardgamesimulator.com/en/collection",
      ),
    ).toEqual([
      "https://narutocardgamesimulator.com/_next/static/chunks/runtime.js",
      "https://narutocardgamesimulator.com/_next/static/chunks/cards.js",
    ]);
  });

  it("extracts and validates the serialized simulator card map", async () => {
    const cards = extractSimulatorCardsFromBundle(await fixture("simulator-cards.js"));
    expect(cards).toHaveLength(2);
    expect(cards[0]).toMatchObject({
      id: "N-001",
      cardType: "leader",
      nameEn: "Naruto Uzumaki",
      life: 15,
    });
    expect(cards[1]).toMatchObject({ id: "C-001", cardType: "chakra" });
  });

  it("fetches the collection and the single card-data chunk without calling a private API", async () => {
    const page = await fixture("simulator-collection.html");
    const bundle = await fixture("simulator-cards.js");
    const requests: string[] = [];
    const fetchImpl = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      requests.push(url);
      if (url.endsWith("/en/collection")) return new Response(page);
      if (url.endsWith("/cards.js")) return new Response(bundle);
      if (url.endsWith("/runtime.js")) return new Response("const runtime=true;");
      return new Response(null, { status: 404 });
    }) as typeof fetch;

    const source = await scrapeNarutoCardGameSimulator({
      fetchImpl,
      now: () => new Date("2026-08-02T12:00:00.000Z"),
    });
    expect(source.cards).toHaveLength(2);
    expect(source.payloadUrl).toMatch(/\/cards\.js$/);
    expect(requests.every((url) => !new URL(url).pathname.startsWith("/api/"))).toBe(true);
  });

  it("extracts ExBurst catalog identities and visible detail fields", async () => {
    expect(extractExBurstCatalogEntries(await fixture("exburst-list.html"))).toEqual([
      {
        number: "C-001",
        name: "Chakra Card",
        imageUrl: "https://exburst.dev/nrtb/cards/hd/C-001.webp",
      },
      {
        number: "N-001",
        name: "Naruto Uzumaki",
        imageUrl: "https://exburst.dev/nrtb/cards/hd/N-001.webp",
      },
    ]);
    expect(
      extractExBurstCardDetail(
        await fixture("exburst-detail.html"),
        "https://exburst.dev/naruto/cards/N-001",
      ),
    ).toMatchObject({
      number: "N-001",
      name: "Naruto Uzumaki",
      rarity: "L",
      fields: {
        Effect: ["[Recovery] Flip all CHAKRA face-up.", "[Rush] This card can attack."],
        Type: ["LEADER"],
        DMG: ["1"],
        POW: ["3"],
      },
    });
  });

  it("reports exact matches, source-only cards, and stat conflicts", async () => {
    const cards = extractSimulatorCardsFromBundle(await fixture("simulator-cards.js"));
    const simulator: SimulatorCommunitySource = {
      source: "naruto-card-game-simulator",
      sourceUrl: "https://narutocardgamesimulator.com/en/collection",
      payloadUrl: "https://narutocardgamesimulator.com/cards.js",
      fetchedAt: "2026-08-02T12:00:00.000Z",
      sha256: "a".repeat(64),
      cards,
    };
    const exBurst: ExBurstCommunitySource = {
      source: "exburst",
      sourceUrl: "https://exburst.dev/naruto/cardlist",
      fetchedAt: "2026-08-02T12:00:00.000Z",
      sha256: "b".repeat(64),
      reportedCardCount: 2,
      cards: [
        {
          number: "N-001",
          name: "Naruto Uzumaki",
          imageUrl: "",
          detailUrl: "https://exburst.dev/naruto/cards/N-001",
          rarity: "L",
          fields: { Type: ["LEADER"], DMG: ["1"], POW: ["4"] },
        },
        {
          number: "N-002",
          name: "Choji Akimichi",
          imageUrl: "",
          detailUrl: "https://exburst.dev/naruto/cards/N-002",
          rarity: "R",
          fields: { Type: ["CHARACTER"] },
        },
      ],
    };

    expect(reconcileSources(simulator, exBurst)).toEqual({
      exactNumberMatches: 1,
      variantMatches: [],
      inferredIdentityMatches: [],
      simulatorOnly: ["C-001"],
      exBurstOnly: ["N-002"],
      conflicts: [
        {
          simulatorId: "N-001",
          exBurstNumber: "N-001",
          fields: ["power"],
        },
      ],
    });
  });

  it("uses the reviewed reveal ordinal to disambiguate otherwise identical sample cards", async () => {
    const base = extractSimulatorCardsFromBundle(await fixture("simulator-cards.js"))[0]!;
    const reveal = {
      ...base,
      id: "N-reveal-04",
      number: "",
      cardType: "character" as const,
      life: null,
      health: 6,
      damage: 3,
      power: 6,
      skills: [],
    };
    const simulator: SimulatorCommunitySource = {
      source: "naruto-card-game-simulator",
      sourceUrl: "https://narutocardgamesimulator.com/en/collection",
      payloadUrl: "https://narutocardgamesimulator.com/cards.js",
      fetchedAt: "2026-08-02T12:00:00.000Z",
      sha256: "a".repeat(64),
      cards: [reveal],
    };
    const sample = (number: string) => ({
      number,
      name: "Naruto Uzumaki",
      imageUrl: "",
      detailUrl: `https://exburst.dev/naruto/cards/${number}`,
      rarity: null,
      fields: { Type: ["CHARACTER"], DMG: ["3"], POW: ["6"], HP: ["6"] },
    });
    const exBurst: ExBurstCommunitySource = {
      source: "exburst",
      sourceUrl: "https://exburst.dev/naruto/cardlist",
      fetchedAt: "2026-08-02T12:00:00.000Z",
      sha256: "b".repeat(64),
      reportedCardCount: 2,
      cards: [sample("SAMPLE-4"), sample("SAMPLE-12")],
    };

    expect(reconcileSources(simulator, exBurst)).toMatchObject({
      exactNumberMatches: 0,
      variantMatches: [],
      inferredIdentityMatches: [
        { simulatorId: "N-reveal-04", exBurstNumber: "SAMPLE-4", score: 28 },
      ],
      simulatorOnly: [],
      exBurstOnly: ["SAMPLE-12"],
    });
  });
});

describe("server-rendered community refresh", () => {
  const link = '<li><a href="/naruto/cards/N-007">Sample Character <span>N-007</span></a></li>';
  const list =
    '<details class="card-index__group"><summary>1 card</summary><ul class="card-index__cards">' +
    link +
    "</ul></details>";
  const detail =
    '<main><h1>Sample Character</h1><span class="card-detail__cardno">N-007</span><div class="card-detail__img"><img src="https://cdn.exburst.dev/nrtb/cards/hd/N-007.webp?width=240"></div><div class="card-detail__stat"><div class="card-detail__stat-label">Type</div><div class="card-detail__stat-value">CHARACTER</div></div><div class="card-detail__stat"><div class="card-detail__stat-label">Power</div><div class="card-detail__stat-value">7</div></div><section class="card-detail__rule"><h2 class="card-detail__rule-title">Effect</h2><p class="effect-text"><button class="effect-text__pill">Quick</button> Draw.<br>Second line.</p></section></main>';
  it("reads public HTML only and preserves timing, lines and power", async () => {
    const urls: string[] = [];
    const result = await scrapeExBurst({
      fetchImpl: async (url, params) => {
        expect(params?.redirect).toBe("error");
        urls.push(String(url));
        return new Response(String(url).endsWith("cardlist") ? list : detail);
      },
    });
    expect(urls).toEqual([
      "https://exburst.dev/naruto/cardlist",
      "https://exburst.dev/naruto/cards/N-007",
    ]);
    expect(result.cards[0]).toMatchObject({
      number: "N-007",
      fields: { POW: ["7"], Effect: ["[Quick] Draw.", "Second line."] },
    });
  });
  it("keeps a promo printing separate from its displayed number and checks its detail identity", async () => {
    const promo = list
      .replace("/N-007", "/CP-001-YANKEES")
      .replace("N-007", "CP-001")
      .replace("Sample Character", "Chakra Card -Gen Con 2026 Ver.- (YANKEES)");
    const face = detail
      .replaceAll("N-007", "CP-001-YANKEES")
      .replace("CHARACTER", "CHAKRA")
      .replace("Sample Character", "Chakra Card -New York Yankees Ver.-");
    const scrape = (html: string) =>
      scrapeExBurst({
        fetchImpl: async (url) => new Response(String(url).endsWith("cardlist") ? promo : html),
      });
    const result = await scrape(face);
    expect(result.cards[0]).toMatchObject({
      number: "CP-001-YANKEES",
      indexNumber: "CP-001",
      name: "Chakra Card -New York Yankees Ver.-",
      detailUrl: "https://exburst.dev/naruto/cards/CP-001-YANKEES",
    });
    await expect(scrape(face.replace("New York Yankees", "Other"))).rejects.toThrow(/mismatch/);
    const sharedName = face.replace(
      "Chakra Card -New York Yankees Ver.-",
      "Chakra Card -Gen Con 2026 Ver.- (YANKEES)",
    );
    await expect(scrape(sharedName)).rejects.toThrow(/mismatch/);
    await expect(scrape(sharedName.replace("CHAKRA", "CHARACTER"))).rejects.toThrow(/mismatch/);
    expect(() =>
      extractExBurstCatalogEntries(promo.replace("CP-001-YANKEES", "CP-001-OTHER")),
    ).toThrow(/link/);
    expect(() =>
      extractExBurstCatalogEntries(promo.replace("<span>CP-001", "<span>CP-009")),
    ).toThrow(/link/);
  });
  it("accepts starter deck and nested premium identifiers, without accepting query strings", async () => {
    const starter = list.replaceAll("N-007", "ST01-001");
    expect(extractExBurstCatalogEntries(starter)[0]?.number).toBe("ST01-001");
    expect(() =>
      extractExBurstCatalogEntries(starter.replace('ST01-001"', 'ST01-001?q=x"')),
    ).toThrow(/link/);
    const premium = list
      .replaceAll("N-007", "PCC0-C-002")
      .replace("Sample Character", "Chakra Card");
    const face = detail
      .replaceAll("N-007", "PCC0-C-002")
      .replace("CHARACTER", "CHAKRA")
      .replace("Sample Character", "Chakra Card (Sasuke Uchiha)");
    const result = await scrapeExBurst({
      fetchImpl: async (url) => new Response(String(url).endsWith("cardlist") ? premium : face),
    });
    expect(result.cards[0]).toMatchObject({
      number: "PCC0-C-002",
      indexName: "Chakra Card",
      name: "Chakra Card (Sasuke Uchiha)",
    });
    const mislabeled = face.replace("CHAKRA", "CHARACTER").replace(" (Sasuke Uchiha)", "");
    await expect(
      scrapeExBurst({
        fetchImpl: async (url) =>
          new Response(String(url).endsWith("cardlist") ? premium : mislabeled),
      }),
    ).rejects.toThrow(/mismatch/);
  });
  it("only accepts reviewed no-effect demo printings with their stats", () => {
    const stat = (name: string, value: string) =>
      `<div class="card-detail__stat"><div class="card-detail__stat-label">${name}</div><div class="card-detail__stat-value">${value}</div></div>`;
    const face = detail.split("<section")[0] + stat("HP", "7") + stat("DMG", "2") + "</main>";
    const base = "https://exburst.dev/naruto/cards/";
    expect(() => extractExBurstCardDetail(face, base + "N-007")).toThrow(/effect/);
    for (const [id, name] of [
      ["N-011", "Ino Yamanaka"],
      ["N-019", "Jugo"],
    ] as const) {
      const reviewed = face.replaceAll("N-007", id).replace("Sample Character", name);
      expect(extractExBurstCardDetail(reviewed, base + id).fields.Effect).toBeUndefined();
      expect(() => extractExBurstCardDetail(reviewed.replace(">7<", ">6<"), base + id)).toThrow(
        /effect/,
      );
    }
  });
  it("refuses partial groups, duplicate numbers, unreviewed routes and mismatched details", () => {
    expect(() => extractExBurstCatalogEntries(list.replace("1 card", "2 cards"))).toThrow(
      /Incomplete/,
    );
    expect(() => extractExBurstCatalogEntries(list + list)).toThrow(/duplicate/);
    expect(() => extractExBurstCatalogEntries(list.replace("/naruto/cards/", "/api/"))).toThrow(
      /link/,
    );
    expect(() =>
      extractExBurstCardDetail(detail, "https://exburst.dev/naruto/cards/N-009"),
    ).toThrow(/mismatch/);
  });
  it("reconciles variant IDs once per printing, preserving the prior fetch when only its timestamp changes", async () => {
    const snapshot: NarutoCommunityCardSnapshot = JSON.parse(
      await readFile(
        new URL("../../../packages/cards/community-card-source-snapshot.json", import.meta.url),
        "utf8",
      ),
    );
    const { narutoCardGameSimulator: main, exBurst: secondary } = snapshot.sources;
    const matches = reconcileSources(main, secondary);
    expect(matches.exBurstOnly).not.toContain("CP-001-YANKEES");
    expect(matches.exBurstOnly).toEqual(
      expect.arrayContaining(["ST01-001", "ST02-001", "ST03-001", "PCC0-C-002", "CP-001-CON"]),
    );
    expect(matches.inferredIdentityMatches).toContainEqual(
      expect.objectContaining({ simulatorId: "N-hinata", exBurstNumber: "N-010" }),
    );
    expect(matches.variantMatches).toEqual(
      expect.arrayContaining([
        { simulatorId: "CP-001-yankees", exBurstNumber: "CP-001-YANKEES" },
        { simulatorId: "S-001-illustrated", exBurstNumber: "S-001" },
      ]),
    );
    expect(
      matches.exactNumberMatches +
        matches.variantMatches.filter((match) =>
          secondary.cards.some((row) => row.number === match.exBurstNumber && row.indexNumber),
        ).length +
        matches.inferredIdentityMatches.length +
        matches.exBurstOnly.length,
    ).toBe(secondary.cards.length);
    const previous = {
      ...snapshot,
      sources: {
        ...snapshot.sources,
        narutoCardGameSimulator: {
          ...main,
          cards: main.cards.map((row) => (row.id === "N-010" ? { ...row, number: "N-010" } : row)),
        },
      },
    };
    expect(reconcileRefresh(snapshot, previous).reconciliation).toEqual(matches);
    const wrongIdentity = {
      ...previous,
      sources: {
        ...previous.sources,
        narutoCardGameSimulator: {
          ...main,
          cards: main.cards.map((row) => (row.id === "N-010" ? { ...row, number: "N-009" } : row)),
        },
      },
    };
    expect(() => reconcileRefresh(snapshot, wrongIdentity)).toThrow(/identity N-010/);
    expect(reconcileRefresh({ ...snapshot, fetchedAt: "2026-12-17T00:00:00Z" }, snapshot)).toEqual(
      snapshot,
    );
    expect(() =>
      reconcileRefresh(
        {
          ...snapshot,
          sources: {
            ...snapshot.sources,
            exBurst: { ...secondary, cards: secondary.cards.slice(1) },
          },
        },
        snapshot,
      ),
    ).toThrow(/Unverified/);
    expect(() =>
      reconcileRefresh({ ...snapshot, reconciliation: { ...matches, conflicts: [] } }, snapshot),
    ).toThrow(/Stale/);
  });
});
