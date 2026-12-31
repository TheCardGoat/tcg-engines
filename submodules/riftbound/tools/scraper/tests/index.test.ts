import { readFile } from "node:fs/promises";

import { describe, expect, it, vi } from "vitest";

import {
  extractGalleryPayloadFromHtml,
  requiredGalleryPrintings,
  scrapeRiotCardGallery,
  scrapeRiotContentApi,
} from "../src/index.ts";

const fixtureUrl = new URL("./fixtures/card-gallery.html", import.meta.url);

describe("Riftbound official-source scraper", () => {
  it("extracts the single complete Card Gallery payload without executing it", async () => {
    const html = await readFile(fixtureUrl, "utf8");
    expect(extractGalleryPayloadFromHtml(html)).toEqual({
      sets: [{ id: "OGN", name: "Origins", collectorNumberMax: 1 }],
      cards: [
        {
          id: "ogn-001-298",
          publicCode: "OGN-001/001",
          collectorNumber: 1,
          name: "Test Unit",
          set: { value: { id: "OGN" } },
        },
      ],
      reportedTotal: 2,
    });
  });

  it("keeps the empty Legacy announcement separate until Pre-Rift with a complete baseline", async () => {
    const html = await readFile(fixtureUrl, "utf8");
    const legacy = { id: "LGC", name: "Legacy", collectorNumberMax: 239 };
    const announced = html.replace(
      '"sets":{"items":[',
      '"sets":{"items":[' + JSON.stringify(legacy) + ",",
    );
    const required = new Set(["ogn-001-298"]);
    const now = new Date("2026-12-20T09:00:00Z");
    const scrape = await scrapeRiotCardGallery("en-US", {
      required,
      now: () => now,
      fetchImpl: vi.fn<typeof fetch>(async () => new Response(announced)),
    });
    expect(scrape.payload).toMatchObject({
      announcedSets: [legacy],
      sets: [{ id: "OGN" }],
      cards: [{ id: "ogn-001-298" }],
    });
    expect(scrape.sha256).not.toEqual(
      (
        await scrapeRiotCardGallery("en-US", {
          required,
          now: () => now,
          fetchImpl: vi.fn<typeof fetch>(async () => new Response(html)),
        })
      ).sha256,
    );
    expect(() => extractGalleryPayloadFromHtml(announced)).toThrow("set LGC");
    expect(() =>
      extractGalleryPayloadFromHtml(announced, required, new Date("2027-01-22T00:00:00Z")),
    ).toThrow("set LGC");
    expect(() => extractGalleryPayloadFromHtml(announced, new Set(["ogn-001a-298"]), now)).toThrow(
      "ogn-001a-298",
    );
    expect(() =>
      extractGalleryPayloadFromHtml(announced.replace("Legacy", "Other"), required, now),
    ).toThrow("set LGC");
    expect(() =>
      extractGalleryPayloadFromHtml(announced.replace("239", "240"), required, now),
    ).toThrow("set LGC");
    const firstPreview = announced.replace(
      '"cards":{"items":[',
      '"cards":{"items":[{"id":"lgc-001-239","publicCode":"LGC-001/239","collectorNumber":1,"set":{"value":{"id":"LGC"}}},',
    );
    expect(() => extractGalleryPayloadFromHtml(firstPreview, required, now)).toThrow(
      "set LGC is missing base collector numbers 2,",
    );
    const staged = await scrapeRiotCardGallery("en-US", {
      required,
      stagePreviews: true,
      now: () => now,
      fetchImpl: async () => new Response(firstPreview),
    });
    expect(staged.payload).toMatchObject({
      announcedSets: [legacy],
      previewCards: [{ id: "lgc-001-239", publicCode: "LGC-001/239" }],
      sets: [{ id: "OGN" }],
      cards: [{ id: "ogn-001-298" }],
    });
    expect(staged.sha256).not.toBe(scrape.sha256);
    expect(() => extractGalleryPayloadFromHtml(firstPreview, undefined, now, true)).toThrow(
      "set LGC",
    );
    expect(() =>
      extractGalleryPayloadFromHtml(firstPreview, required, new Date("2027-01-22T00:00:00Z"), true),
    ).toThrow("set LGC");
    expect(() =>
      extractGalleryPayloadFromHtml(firstPreview, new Set(["lgc-001-239"]), now, true),
    ).toThrow("baseline");
    expect(() =>
      extractGalleryPayloadFromHtml(firstPreview.replace("Legacy", "Unknown"), required, now, true),
    ).toThrow("set LGC");
    expect(() =>
      extractGalleryPayloadFromHtml(
        firstPreview.replace("OGN-001/001", "OGN-T01"),
        required,
        now,
        true,
      ),
    ).toThrow("set OGN");
    expect(() =>
      extractGalleryPayloadFromHtml(
        firstPreview.replace("lgc-001-239", "ogn-001-298"),
        required,
        now,
        true,
      ),
    ).toThrow("Duplicate");
  });

  it.each(["OGN-T01", "OGN-R01a", "OGN-SP1/001", "OGN-001a/001", "OGN-001/002"])(
    "does not let %s cover an absent base printing",
    async (code) => {
      const html = await readFile(fixtureUrl, "utf8");
      expect(() => extractGalleryPayloadFromHtml(html.replace("OGN-001/001", code))).toThrow(
        "missing base collector numbers 1",
      );
    },
  );

  function duplicateJax() {
    const card = (id: string, collectorNumber: number) => ({
      id,
      collectorNumber,
      name: "Jax",
      set: { value: { id: "SFD" } },
    });
    const blade = {
      type: "riftboundCardGallery",
      sets: { items: [{ id: "SFD", name: "Spiritforged", collectorNumberMax: 2 }] },
      cards: {
        items: [card("sfd-054a-221", 1), card("sfd-119a-221", 2), card("sfd-119a-221", 2)],
        async: { linkdata: { totalItems: 3 } },
      },
    };
    const html =
      '<script id="__NEXT_DATA__" type="application/json">' +
      JSON.stringify({ props: { pageProps: { page: { blades: [blade] } } } }) +
      "</script>";
    return html;
  }

  it("rejects a repeated Jax printing even when every collector number is present", () => {
    expect(() => extractGalleryPayloadFromHtml(duplicateJax())).toThrow(
      /Duplicate Card Gallery printing sfd-119a-221/,
    );
  });

  it("only keeps a complete retry after the live gallery duplicates a printing", async () => {
    const complete = await readFile(fixtureUrl, "utf8");
    const sleep = vi.fn(async () => undefined);
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(duplicateJax()))
      .mockResolvedValueOnce(new Response(complete));
    const data = await scrapeRiotCardGallery("en-US", { fetchImpl, sleep });
    expect(data.payload).toEqual(extractGalleryPayloadFromHtml(complete));
    expect(sleep).toHaveBeenCalledTimes(1);
  });

  it("rejects a missing alternate even with complete base numbers", async () => {
    const valid = await readFile(fixtureUrl, "utf8");
    const entry = { upstreamPrintingId: "ogn-001a-298" };
    const required = requiredGalleryPrintings({ cards: [{ printings: [entry] }] });
    expect(() => extractGalleryPayloadFromHtml(valid, required)).toThrow("ogn-001a-298");
    expect(() => requiredGalleryPrintings({ cards: [{ printings: [entry, entry] }] })).toThrow(
      "repeated",
    );
    expect(() => requiredGalleryPrintings({ cards: [] })).toThrow("Empty");
  });
  it("recovers from three stale pages without mixing versions", async () => {
    const complete = await readFile(fixtureUrl, "utf8");
    const sleep = vi.fn(async (_ms: number) => undefined);
    const onRetry = vi.fn();
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(duplicateJax()))
      .mockResolvedValueOnce(new Response(duplicateJax()))
      .mockResolvedValueOnce(new Response(duplicateJax()))
      .mockResolvedValueOnce(new Response(complete));
    const data = await scrapeRiotCardGallery("en-US", {
      fetchImpl,
      sleep,
      onRetry,
      required: new Set(["ogn-001-298"]),
    });
    expect(data.payload).toEqual(extractGalleryPayloadFromHtml(complete));
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([20000, 60000, 90000]);
    expect(onRetry).toHaveBeenCalledTimes(3);
    expect(fetchImpl.mock.calls[3]?.[1]?.headers).toHaveProperty("cache-control", "no-cache");
  });

  it("fails closed on persistent duplicate gallery data and unexpected page formats", async () => {
    const sleep = vi.fn(async () => undefined);
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response(duplicateJax()));
    await expect(scrapeRiotCardGallery("en-US", { fetchImpl, sleep })).rejects.toThrow(
      "sfd-119a-221",
    );
    expect(fetchImpl).toHaveBeenCalledTimes(5);
    const changed = vi.fn<typeof fetch>(async () => new Response("<html>Missing</html>"));
    await expect(scrapeRiotCardGallery("en-US", { fetchImpl: changed, sleep })).rejects.toThrow(
      "NEXT_DATA",
    );
    expect(changed).toHaveBeenCalledTimes(1);
  });
  it("rejects a payload missing base collector numbers of a declared set", () => {
    const html = [
      '<html><script id="__NEXT_DATA__" type="application/json">',
      JSON.stringify({
        props: {
          pageProps: {
            page: {
              blades: [
                {
                  type: "riftboundCardGallery",
                  sets: { items: [{ id: "OGN", name: "Origins", collectorNumberMax: 2 }] },
                  cards: {
                    items: [
                      {
                        id: "ogn-001-298",
                        publicCode: "OGN-001/002",
                        collectorNumber: 1,
                        name: "Test Unit",
                        set: { value: { id: "OGN" } },
                      },
                    ],
                    async: { linkdata: {}, metadata: { totalItems: 2 } },
                  },
                },
              ],
            },
          },
        },
      }),
      "</script></html>",
    ].join("");
    expect(() => extractGalleryPayloadFromHtml(html)).toThrow(
      "set OGN is missing base collector numbers 2",
    );
  });

  it("rejects missing, duplicated, injected, and incomplete Next data", () => {
    expect(() => extractGalleryPayloadFromHtml("<html></html>")).toThrow(
      "Expected exactly one __NEXT_DATA__ script",
    );
    const valid = '<script id="__NEXT_DATA__" type="application/json">{}</script>';
    expect(() => extractGalleryPayloadFromHtml(valid + valid)).toThrow("received 2");
    expect(() =>
      extractGalleryPayloadFromHtml(
        '<script id="__NEXT_DATA__" type="application/json">{"x":"</script><script>alert(1)</script>"}</script>',
      ),
    ).toThrow("did not contain valid JSON");
    expect(() =>
      extractGalleryPayloadFromHtml(
        '<script id="__NEXT_DATA__" type="application/json">{"props":{"pageProps":{"page":{"blades":[{"type":"riftboundCardGallery","sets":{"items":[]},"cards":{"items":[],"async":{"linkdata":{"totalItems":1}}}}]}}}}</script>',
      ),
    ).toThrow("returned no cards");
  });

  it("records official Card Gallery provenance and payload checksum", async () => {
    const html = await readFile(fixtureUrl, "utf8");
    const snapshot = await scrapeRiotCardGallery("en_US", {
      fetchImpl: vi.fn(async () => new Response(html)) as typeof fetch,
      now: () => new Date("2026-07-20T12:00:00.000Z"),
    });
    expect(snapshot).toMatchObject({
      source: "riot-card-gallery",
      locale: "en-US",
      fetchedAt: "2026-07-20T12:00:00.000Z",
    });
    expect(snapshot.sha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it("authenticates the official API and never places the key in its URL or snapshot", async () => {
    const fetchSpy = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      expect(new Headers(init?.headers).get("X-Riot-Token")).toBe("secret-key");
      return Response.json({ game: "riftbound", version: "2026.7", sets: [] });
    });
    const fetchImpl = fetchSpy as typeof fetch;
    const snapshot = await scrapeRiotContentApi({
      apiKey: "secret-key",
      fetchImpl,
      now: () => new Date("2026-07-20T12:00:00.000Z"),
    });
    expect(snapshot.source).toBe("riot-content-api");
    expect(snapshot.sourceVersion).toBe("2026.7");
    expect(JSON.stringify(snapshot)).not.toContain("secret-key");
    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      "https://europe.api.riotgames.com/riftbound/content/v1/contents?locale=en",
    );
  });

  it("retries rate limits and transient failures but not authentication failures", async () => {
    const sleep = vi.fn(async () => undefined);
    const rateLimited = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 429, headers: { "retry-after": "1" } }))
      .mockResolvedValueOnce(Response.json({ game: "riftbound", version: "v1", sets: [] }));
    await scrapeRiotContentApi({
      apiKey: "key",
      fetchImpl: rateLimited as typeof fetch,
      sleep,
    });
    expect(rateLimited).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(1_000);

    const unauthorized = vi.fn(async () => new Response(null, { status: 401 }));
    await expect(
      scrapeRiotContentApi({ apiKey: "key", fetchImpl: unauthorized as typeof fetch }),
    ).rejects.toMatchObject({ status: 401 });
    expect(unauthorized).toHaveBeenCalledTimes(1);
  });

  it("reports malformed official API JSON without leaking credentials", async () => {
    const response = new Response("not-json", {
      status: 200,
      headers: { "content-type": "application/json" },
    });
    await expect(
      scrapeRiotContentApi({
        apiKey: "do-not-log-this",
        fetchImpl: vi.fn(async () => response) as typeof fetch,
      }),
    ).rejects.toThrow("malformed JSON");
  });

  it("retries transient server failures and reports timeouts safely", async () => {
    const transient = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ game: "riftbound", version: "v1", sets: [] }));
    await scrapeRiotContentApi({
      apiKey: "key",
      fetchImpl: transient as typeof fetch,
      sleep: async () => undefined,
    });
    expect(transient).toHaveBeenCalledTimes(2);

    const timeoutFetch = vi.fn(
      async (_input: string | URL | Request, init?: RequestInit): Promise<Response> =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
        }),
    );
    await expect(
      scrapeRiotContentApi({
        apiKey: "timeout-secret",
        fetchImpl: timeoutFetch as typeof fetch,
        timeoutMs: 1,
      }),
    ).rejects.toThrow("timed out");
  });
});
