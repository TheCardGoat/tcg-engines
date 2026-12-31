import { expect, it } from "vitest";
import { allRiftboundCards, riftboundCatalog } from "./index.ts";
import {
  riftboundCardFaceAsset,
  riftboundCardFaceSource,
  riftboundCardFaceUrl,
} from "./card-face-url.ts";

it("maps every printing to a distinct first-party face and preserves the source snapshot", () => {
  const sources = riftboundCatalog.cards.flatMap((card) =>
    card.printings.map((printing) => printing.imageUrl),
  );
  const faces = allRiftboundCards.flatMap((card) =>
    card.printings.map((printing) => printing.imageUrl),
  );
  expect(faces.length).toBeGreaterThan(1400);
  expect(new Set(faces).size).toBe(sources.length);
  for (const [index, face] of faces.entries()) {
    expect(face).toMatch(/^https:\/\/cdn\.tcg\.online\/public\/riftbound\/cards\/v1\//);
    const source = sources[index]!;
    expect(riftboundCardFaceSource(face)).toBe(source.split("?")[0]);
    expect(riftboundCardFaceUrl(face + "?artwork-cors=1")).toBe(face);
    expect(
      riftboundCardFaceUrl("/riftbound/simulator/card-art?asset=" + riftboundCardFaceAsset(source)),
    ).toBe(face);
  }
});

it("suppresses unsupported Riot image locations and keeps local artwork", () => {
  expect(riftboundCardFaceUrl("https://assetcdn.rgpub.io/new-layout/card.png")).toBe("");
  expect(riftboundCardFaceUrl("//cdn.rgpub.io/unmapped-card.webp")).toBe("");
  expect(riftboundCardFaceUrl("/riftbound/simulator/card-art?asset=../bad.png")).toBe("");
  expect(riftboundCardFaceUrl("/images/fixture.png")).toBe("/images/fixture.png");
});
