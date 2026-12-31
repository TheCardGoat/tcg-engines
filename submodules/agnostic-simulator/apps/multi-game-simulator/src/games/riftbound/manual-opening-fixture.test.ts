import { expect, it } from "vitest";
import { prepareTabletopHelper, reduceRiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { createManualOpeningFixture } from "./manual-practice";
import { prepareOpeningChampion } from "./RiftboundOpeningGuide";
it("starts both seats with empty hands and three registered fields", () => {
  const state = createManualOpeningFixture();
  for (const player of state.players) {
    const cards = Object.values(state.cards).filter((card) => card.ownerId === player);
    expect(cards.filter((card) => card.zone === "hand" || card.zone === "champion")).toHaveLength(
      0,
    );
    expect(cards.filter((card) => card.zone === "battlefields")).toHaveLength(3);
    expect(cards.filter((card) => card.zone === "deck")).toHaveLength(40);
    expect(cards.filter((card) => card.zone === "runeDeck")).toHaveLength(12);
  }
});
it("can inspect and choose a catalog Champion, then draw four through manual actions", () => {
  let state = createManualOpeningFixture();
  const inspect = prepareTabletopHelper(
    state,
    "p1",
    "Inspect",
    [],
    [{ kind: "inspect", id: "peek", zone: "deck", count: 40, edge: "top" }],
  );
  state = reduceRiftboundClientMatchStateV1(state, {
    ...inspect.batch,
    actorId: "p1",
    actionId: "inspect",
    at: 1,
  });
  const chosen = Object.values(state.cards).find(
    (card) =>
      card.ownerId === "p1" && state.cardDefinitions[card.cardId]?.cardType === "champion unit",
  )!;
  const champion = prepareOpeningChampion(state, "p1", chosen.id, () => 0);
  state = reduceRiftboundClientMatchStateV1(state, {
    ...champion.batch,
    actorId: "p1",
    actionId: "champion",
    at: 2,
  });
  state = reduceRiftboundClientMatchStateV1(state, {
    type: "draw",
    ownerId: "p1",
    count: 4,
    actorId: "p1",
    actionId: "draw",
    at: 3,
  });
  expect(state.cards[chosen.id]!.zone).toBe("champion");
  expect(
    Object.values(state.cards).filter((card) => card.ownerId === "p1" && card.zone === "hand"),
  ).toHaveLength(4);
});
