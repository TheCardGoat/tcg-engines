import { describe, expect, it } from "vitest";
import {
  createRiftboundClientMatchStateV1,
  reduceRiftboundClientMatchStateV1,
  prepareMulliganHelper,
  prepareTokenHelper,
  prepareDamageHelper,
  helperIsCurrent,
  projectManualTable,
  type TabletopHelperProposal,
} from "./index.js";

function fixture() {
  const ids = Array.from({ length: 8 }, (_, index) => `a${index}`);
  const state = createRiftboundClientMatchStateV1(
    ["a", "b"],
    {
      cardInstances: Object.fromEntries([...ids, "b0"].map((id) => [id, "unit"])),
      owners: { a: ids, b: ["b0"] },
    },
    { unit: { name: "Unit", domains: [], cardType: "Unit", might: 1 } },
  );
  return reduceRiftboundClientMatchStateV1(state, {
    type: "draw",
    ownerId: "a",
    count: 4,
    actorId: "a",
    actionId: "opening",
    at: 0,
  });
}
function confirm(state: ReturnType<typeof fixture>, proposal: TabletopHelperProposal) {
  return reduceRiftboundClientMatchStateV1(state, {
    ...proposal.batch,
    actorId: proposal.actorId,
    actionId: "confirmed",
    at: 1,
  });
}

describe("player-confirmed helpers", () => {
  it("prepares an inert mulligan and draws before recycling without touching the turn", () => {
    const state = fixture(),
      before = structuredClone(state);
    const selected = state.zoneOrder["a:hand"]!.slice(0, 2);
    const proposal = prepareMulliganHelper(state, "a", selected);
    expect(state).toEqual(before);
    const next = confirm(state, proposal);
    expect(next.zoneOrder["a:hand"]).toHaveLength(4);
    expect(next.zoneOrder["a:hand"]!.some((id) => selected.includes(id))).toBe(false);
    expect(next.zoneOrder["a:deck"]!.slice(0, 2).sort()).toEqual(selected.toSorted());
    expect(next.turn).toEqual(before.turn);
    expect(next.manual?.chain).toEqual([]);
    expect(next.terminal).toBeUndefined();
    expect(
      Object.values(projectManualTable(next, "b").cards)
        .filter((c) => c.ownerId === "a" && c.zone === "hand")
        .every((c) => c.cardId === "hidden"),
    ).toBe(true);
    expect(next.activity.at(-1)?.summary).not.toContain(selected[0]);
  });
  it("rejects duplicate acceptance, stale revisions, another seat, and an undo branch", () => {
    const state = fixture();
    const proposal = prepareMulliganHelper(state, "a", []);
    expect(helperIsCurrent(state, "b", proposal)).toBe(false);
    const next = confirm(state, proposal);
    expect(helperIsCurrent(next, "a", proposal)).toBe(false);
    expect(() => confirm(next, proposal)).toThrow("Table changed");
    const branch = structuredClone(state);
    branch.manual!.branchId = "undo";
    expect(() => confirm(branch, proposal)).toThrow("Table changed");
  });
  it("adds only confirmed tokens and never executes another effect", () => {
    const state = fixture(),
      before = structuredClone(state);
    const proposal = prepareTokenHelper(state, "a", {
      tokenId: "manual-token-recruit",
      count: 2,
      zone: "base",
      ready: false,
      might: 1,
      id: "tokens",
    });
    expect(state).toEqual(before);
    const next = confirm(state, proposal);
    expect(next.cards["tokens:0"]).toMatchObject({ token: true, rotation: 90, mightOverride: 1 });
    expect(next.cards["tokens:0"]?.animationOverride).toEqual({ cardType: "unit", might: 1 });
    expect(Object.keys(next.cards)).toHaveLength(Object.keys(state.cards).length + 2);
    expect(next.scores).toEqual(state.scores);
    expect(next.manual?.chain).toEqual([]);
    expect(next.turn).toEqual(state.turn);
  });
  it("supports token previews and optimistic confirmation from a private projection", () => {
    const projected = projectManualTable(fixture(), "a");
    expect(projected.cardDefinitions["manual-token-recruit"]).toBeDefined();
    const proposal = prepareTokenHelper(projected, "a", {
      tokenId: "manual-token-recruit",
      count: 1,
      zone: "base",
      ready: false,
      might: 1,
      id: "preview",
    });
    expect(confirm(projected, proposal).cards["preview:0"]?.animationOverride).toEqual({
      cardType: "unit",
      might: 1,
    });
  });
  it("records damage without lethal cleanup, control changes, or victory", () => {
    let state = fixture();
    state = reduceRiftboundClientMatchStateV1(state, {
      type: "move_card",
      cardId: "a0",
      zone: "play",
      actorId: "a",
      actionId: "move",
      at: 0,
    });
    state = reduceRiftboundClientMatchStateV1(state, {
      type: "set_face",
      cardId: "a0",
      face: "up",
      actorId: "a",
      actionId: "reveal",
      at: 0,
    });
    const next = confirm(state, prepareDamageHelper(state, "a", { a0: 99 }));
    expect(next.cards.a0).toMatchObject({ zone: "play", counters: { damage: 99 } });
    expect(next.manual?.fields).toEqual(state.manual?.fields);
    expect(next.terminal).toBeUndefined();
    expect(() => prepareDamageHelper(state, "b", { a0: 2 })).toThrow("your face-up");
  });
});

it("uses the same stable copy labels for duplicate damage targets regardless of selection order", () => {
  let state = fixture();
  for (const id of ["a0", "a1"]) {
    state = reduceRiftboundClientMatchStateV1(state, {
      type: "move_card",
      cardId: id,
      zone: "play",
      actorId: "a",
      actionId: `move:${id}`,
      at: 1,
    });
    state = reduceRiftboundClientMatchStateV1(state, {
      type: "set_face",
      cardId: id,
      face: "up",
      actorId: "a",
      actionId: `face:${id}`,
      at: 2,
    });
  }
  const proposal = prepareDamageHelper(state, "a", { a1: 4, a0: 2 });
  expect(proposal.details).toEqual([
    "Unit · copy 2 · Battlefield 1: 4 total damage",
    "Unit · copy 1 · Battlefield 1: 2 total damage",
  ]);
  const next = confirm(state, proposal);
  expect(next.cards.a0!.counters.damage).toBe(2);
  expect(next.cards.a1!.counters.damage).toBe(4);
});
