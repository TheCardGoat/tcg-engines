import { describe, it, expect } from "vitest";
import {
  createRiftboundClientMatchStateV1,
  reduceRiftboundClientMatchStateV1,
  projectManualTable,
  type RiftboundClientCardV1,
} from "@tcg/riftbound-tabletop";
import { canInspectTabletopCard } from "./card-visibility";
const hidden: RiftboundClientCardV1 = {
  id: "secret",
  cardId: "catalog-id",
  ownerId: "p1",
  zone: "play",
  hiddenAt: "play",
  face: "down",
  rotation: 0,
  position: { x: 0, y: 0 },
  counters: {},
};
describe("tabletop inspection privacy", () => {
  it("allows only the hidden card's owner to peek", () => {
    expect(canInspectTabletopCard(hidden, "p1")).toBe(true);
    expect(canInspectTabletopCard(hidden, "p2")).toBe(false);
    expect(canInspectTabletopCard(hidden, "spectator")).toBe(false);
  });
  it("never peeks decks or opponent hands", () => {
    for (const zone of ["deck", "runeDeck"] as const)
      expect(canInspectTabletopCard({ ...hidden, zone }, "p1")).toBe(false);
    expect(canInspectTabletopCard({ ...hidden, zone: "hand", face: "up" }, "p2")).toBe(false);
  });
  it("allows an active private deck inspection only for its participant", () => {
    let state = createRiftboundClientMatchStateV1(
      ["p1", "p2"],
      { cardInstances: { secret: "spell" }, owners: { p1: ["secret"], p2: [] } },
      { spell: { name: "Secret spell", cardType: "spell", domains: [] } },
    );
    expect(canInspectTabletopCard(state.cards.secret, "p1", state)).toBe(false);
    state = reduceRiftboundClientMatchStateV1(state, {
      type: "tabletop",
      actorId: "p1",
      actionId: "private-look",
      at: 1,
      expectedRevision: state.manual?.revision ?? 0,
      branchId: state.manual?.branchId ?? "initial",
      operations: [{ kind: "inspect", id: "look", zone: "deck", edge: "top", count: 1 }],
    });
    expect(canInspectTabletopCard(state.cards.secret, "p1", state)).toBe(true);
    expect(canInspectTabletopCard(state.cards.secret, "p2", state)).toBe(false);
  });
});

it("allows the owner to inspect a generically hidden table card without revealing it", () => {
  let state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: { secret: "spell" }, owners: { p1: [], p2: ["secret"] } },
    { spell: { name: "Secret spell", cardType: "spell", domains: [] } },
  );
  state = reduceRiftboundClientMatchStateV1(state, {
    type: "move_card",
    cardId: "secret",
    zone: "battlefieldTwo",
    actorId: "p2",
    actionId: "move",
    at: 1,
  });
  state = reduceRiftboundClientMatchStateV1(state, {
    type: "set_face",
    cardId: "secret",
    face: "down",
    actorId: "p2",
    actionId: "hide",
    at: 2,
  });
  expect(state.cards.secret.hiddenAt).toBeUndefined();
  const owner = projectManualTable(state, "p2");
  const opponent = projectManualTable(state, "p1");
  const spectator = projectManualTable(state, null);
  expect(canInspectTabletopCard(owner.cards.secret, "p2", owner)).toBe(true);
  expect(canInspectTabletopCard(opponent.cards.secret, "p1", opponent)).toBe(false);
  expect(canInspectTabletopCard(spectator.cards.secret, "spectator", spectator)).toBe(false);
  expect(opponent.cards.secret.cardId).toBe("hidden");
  expect(spectator.cards.secret.cardId).toBe("hidden");
  expect(state.cards.secret.face).toBe("down");
  expect(state.cards.secret.revealedTo ?? []).toEqual([]);
});
