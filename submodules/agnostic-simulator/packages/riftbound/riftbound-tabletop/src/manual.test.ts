import { describe, expect, it } from "vitest";
import {
  createRiftboundClientMatchStateV1,
  reduceRiftboundClientMatchStateV1,
  manualBranch,
  manualRevision,
  projectManualTable,
  assertTableIntegrity,
  planManualPayment,
  parseRiftboundClientSnapshotV1,
  type RiftboundClientMatchStateV1,
  type ManualOperation,
} from "./index.js";
function fixture() {
  return createRiftboundClientMatchStateV1(
    ["a", "b", "c", "d"],
    {
      cardInstances: { a1: "unit", a2: "unit", a3: "unit", b1: "unit", r1: "rune", r2: "rune" },
      owners: { a: ["a1", "a2", "a3", "r1", "r2"], b: ["b1"], c: [], d: [] },
    },
    {
      unit: {
        name: "Stunned unit with an on-play effect",
        cardType: "Unit",
        domains: [],
        might: 3,
      },
      rune: { name: "Fury Rune", cardType: "Rune", domains: ["Fury"] },
    },
  );
}
function apply(state: RiftboundClientMatchStateV1, operations: ManualOperation[], actorId = "a") {
  return reduceRiftboundClientMatchStateV1(state, {
    type: "tabletop",
    actorId,
    actionId: crypto.randomUUID(),
    at: 100,
    expectedRevision: manualRevision(state),
    branchId: manualBranch(state),
    operations,
  });
}
function move(
  state: RiftboundClientMatchStateV1,
  id: string,
  zone: "base" | "hand" | "banished" | "play" | "discard",
  actor = "a",
) {
  const c = state.cards[id]!;
  return apply(
    state,
    [
      {
        kind: "move",
        sources: [{ id, zone: c.zone, locationId: c.locationId ?? c.ownerId }],
        zone,
        locationId: actor,
        placement: "top",
        ready: true,
        hidden: false,
        keepAnnotations: true,
      },
    ],
    actor,
  );
}
describe("manual tabletop public actions", () => {
  it("projects a created Recruit as a printed 1-Might unit to both players", () => {
    const state = apply(fixture(), [
      {
        kind: "token",
        id: "recruit",
        cardId: "manual-token-recruit",
        zone: "play",
        locationId: "a",
      },
    ]);
    for (const viewer of ["a", "b"]) {
      const projected = projectManualTable(state, viewer);
      expect(projected.cards.recruit).toMatchObject({ token: true, zone: "play", face: "up" });
      expect(projected.cardDefinitions["manual-token-recruit"]).toMatchObject({
        cardType: "Token Unit",
        might: 1,
        tags: ["Recruit"],
      });
    }
  });
  it("preserves a structurally valid four-seat table without adjudicating text, lethal damage or victory", () => {
    let state = move(fixture(), "a1", "base");
    state = apply(state, [
      {
        kind: "annotate",
        cardId: "a1",
        might: 0,
        buff: 2,
        damage: 100,
        labels: [{ text: "Stunned" }],
      },
      { kind: "score", playerId: "a", value: 12 },
    ]);
    state = move(state, "a1", "play");
    expect(state.cards.a1).toMatchObject({
      zone: "play",
      mightOverride: 0,
      buff: 2,
      counters: { damage: 100 },
    });
    expect(state.terminal).toBeUndefined();
    expect(state.manual?.chain).toEqual([]);
    expect(state.scores?.a).toBe(12);
    assertTableIntegrity(state);
  });
  it("rejects stale or duplicate sources atomically", () => {
    const state = fixture(),
      before = structuredClone(state);
    expect(() =>
      apply(state, [
        {
          kind: "move",
          sources: [
            { id: "a1", zone: "deck", locationId: "a" },
            { id: "a2", zone: "base", locationId: "a" },
          ],
          zone: "base",
          locationId: "a",
          placement: "top",
          ready: true,
          hidden: false,
          keepAnnotations: false,
        },
      ]),
    ).toThrow("Stale");
    expect(state).toEqual(before);
    expect(() =>
      apply(state, [{ kind: "reveal", cardIds: ["a1", "a1"], audience: ["b"] }]),
    ).toThrow("Duplicate");
  });
  it("keeps ownership separate from controller and returns borrowed cards to the owner", () => {
    let state = move(fixture(), "a1", "base");
    state = apply(state, [{ kind: "control", cardId: "a1", controllerId: "b" }]);
    expect(() => move(state, "a1", "play")).toThrow("controlled");
    state = move(state, "a1", "hand", "b");
    expect(state.cards.a1).toMatchObject({
      ownerId: "a",
      controllerId: "a",
      locationId: "a",
      zone: "hand",
    });
    expect(projectManualTable(state, "b").cards.a1?.cardId).toBe("hidden");
  });
  it("rejects cyclic attachments and nonfinite annotations without suppressing manual movement", () => {
    let state = move(move(fixture(), "a1", "base"), "a2", "base");
    state = apply(state, [{ kind: "attach", cardId: "a1", targetId: "a2" }]);
    expect(() => apply(state, [{ kind: "attach", cardId: "a2", targetId: "a1" }])).toThrow(
      "Cyclic",
    );
    expect(() =>
      apply(state, [
        { kind: "annotate", cardId: "a1", might: NaN, buff: 0, damage: 0, labels: [] },
      ]),
    ).toThrow();
  });
  it("projects only authorized private looks, expires stale handles on old and new pile commands", () => {
    let state = apply(fixture(), [
      { kind: "inspect", id: "look", zone: "deck", edge: "top", count: 2 },
    ]);
    const ownView = projectManualTable(state, "a"),
      otherView = projectManualTable(state, "b");
    const lookedAt = ownView.manual!.inspections.look!.cards[0]!;
    expect(ownView.cards[lookedAt]?.cardId).toBe("unit");
    expect(otherView.cards[lookedAt]?.cardId).toBe("hidden");
    expect(ownView.cards.a3).toBeUndefined();
    expect(projectManualTable(state, "b").manual?.inspections).toEqual({});
    state = reduceRiftboundClientMatchStateV1(state, {
      type: "draw",
      actorId: "a",
      ownerId: "a",
      count: 1,
      actionId: "draw",
      at: 1,
    });
    expect(() =>
      apply(state, [
        {
          kind: "extract",
          inspectionId: "look",
          cardIds: ["a2"],
          zone: "hand",
          recycleRemainder: false,
          order: [],
        },
      ]),
    ).toThrow("expired");
  });
  it("extracts and recycles the looked-at remainder in a single conserved batch", () => {
    let state = apply(fixture(), [
      { kind: "inspect", id: "look", zone: "deck", edge: "top", count: 3 },
    ]);
    state = apply(state, [
      {
        kind: "extract",
        inspectionId: "look",
        cardIds: ["a3"],
        zone: "hand",
        recycleRemainder: true,
        order: ["a2", "a1"],
      },
    ]);
    expect(state.zoneOrder["a:hand"]).toEqual(["a3"]);
    expect(state.zoneOrder["a:deck"]).toEqual(["a1", "a2"]);
    expect(state.manual?.recycled["a:deck"]).toEqual(["a1", "a2"]);
    assertTableIntegrity(state);
  });
  it("keeps physical Hidden separate from recipient grants and strips private annotations", () => {
    let state = move(fixture(), "a1", "hand");
    state = apply(state, [
      {
        kind: "annotate",
        cardId: "a1",
        might: 0,
        buff: 1,
        damage: 1,
        labels: [{ text: "Private identity" }],
      },
      { kind: "reveal", cardIds: ["a1"], audience: ["c"] },
    ]);
    expect(projectManualTable(state, "c").cards.a1?.cardId).toBe("unit");
    expect(projectManualTable(state, "b").cards.a1?.labels).toBeUndefined();
    state = apply(state, [{ kind: "reveal", cardIds: ["a1"], audience: [] }]);
    expect(projectManualTable(state, "c").cards.a1?.cardId).toBe("hidden");
  });
  it("creates unique tokens, removes off-board copies, and preserves registered deck cards", () => {
    let state = apply(fixture(), [
      { kind: "token", id: "t", cardId: "manual-token-gold", zone: "base", locationId: "a" },
      { kind: "duplicate", cardId: "t", id: "t2" },
    ]);
    expect(() => apply(state, [{ kind: "duplicate", cardId: "t", id: "t2" }])).toThrow("duplicate");
    state = move(state, "t", "discard");
    expect(state.cards.t).toBeUndefined();
    expect(state.cards.t2?.token).toBe(true);
    assertTableIntegrity(state);
  });
  it("distinguishes repeated source entries and resolves physical spells only once without effects", () => {
    let state = move(fixture(), "a1", "base");
    state = apply(state, [
      { kind: "chain_add", id: "e1", sourceId: "a1", text: "Declared ability" },
      { kind: "chain_add", id: "e2", sourceId: "a1", text: "Declared ability again" },
      { kind: "chain_add", id: "spell", physicalCardId: "a2", text: "Physical spell" },
    ]);
    expect(state.cards.a1?.zone).toBe("base");
    expect(state.cards.a2?.zone).toBe("chain");
    for (const actor of ["b", "c", "d"])
      state = apply(state, [{ kind: "chain_approve", id: "spell", approved: true }], actor);
    state = apply(state, [
      { kind: "chain_approve", id: "spell", approved: true },
      { kind: "chain_resolve", id: "spell" },
    ]);
    expect(state.cards.a2?.zone).toBe("discard");
    expect(state.manual?.chain.map((e) => e.id)).toEqual(["e1", "e2"]);
    expect(() => apply(state, [{ kind: "chain_resolve", id: "spell" }])).toThrow("changed");
  });
  it("pays a declared mixed cost once, exhausting then recycling the same rune, and never plays the card", () => {
    let state = reduceRiftboundClientMatchStateV1(fixture(), {
      type: "channel_runes",
      count: 2,
      actorId: "a",
      actionId: "channel",
      at: 1,
    });
    const plan = planManualPayment(state, "a", 2, { Fury: 1 });
    expect(plan.exhaust).toHaveLength(2);
    expect(plan.recycle).toHaveLength(1);
    state = apply(state, [plan]);
    expect(state.zoneOrder["a:runes"]).toHaveLength(1);
    expect(state.runePools?.a).toEqual({ energy: 0, power: { Fury: 0 } });
    expect(state.cards.a1?.zone).toBe("deck");
    const before = structuredClone(state);
    expect(() => apply(state, [plan])).toThrow();
    expect(state).toEqual(before);
  });
  it("runs a paused beginning only once and does not infer hold scoring", () => {
    let state = apply(fixture(), [
      {
        kind: "preferences",
        stopAtBeginning: true,
        skipDraw: false,
        confirmHold: true,
        showXp: true,
      },
      {
        kind: "routine",
        id: "turn",
        command: "start",
        draw: 1,
        channel: 2,
        holdPoints: 0,
        clearBuffs: false,
      },
    ]);
    expect(state.zoneOrder["a:hand"]).toBeUndefined();
    expect(state.zoneOrder["a:runes"] ?? []).toHaveLength(0);
    expect(state.turn.actorId).toBe("a");
    state = apply(state, [
      {
        kind: "routine",
        id: "turn",
        command: "continue",
        draw: 1,
        channel: 2,
        holdPoints: 0,
        clearBuffs: false,
      },
    ]);
    expect(state.zoneOrder["a:hand"]).toHaveLength(1);
    expect(state.scores?.a).toBe(0);
    expect(() =>
      apply(state, [
        {
          kind: "routine",
          id: "turn",
          command: "continue",
          draw: 1,
          channel: 2,
          holdPoints: 0,
          clearBuffs: false,
        },
      ]),
    ).toThrow("already");
  });
  it("leaves cards exhausted and resources in place when the player excludes those turn steps", () => {
    let state = move(fixture(), "a1", "base");
    state = reduceRiftboundClientMatchStateV1(state, {
      type: "rotate",
      cardId: "a1",
      rotation: 90,
      actorId: "a",
      actionId: "exhaust",
      at: 1,
    });
    state = reduceRiftboundClientMatchStateV1(state, {
      type: "add_rune_resources",
      energy: 2,
      power: { Fury: 1 },
      actorId: "a",
      actionId: "pool",
      at: 2,
    });
    const next = apply(state, [
      {
        kind: "routine",
        id: "custom-turn",
        command: "start",
        draw: 0,
        channel: 0,
        holdPoints: 0,
        clearBuffs: false,
        readyBoard: false,
        clearPool: false,
      },
    ]);
    expect(next.cards.a1?.rotation).toBe(90);
    expect(next.runePools?.a).toEqual({ energy: 2, power: { Fury: 1 } });
    expect(next.zoneOrder["a:hand"] ?? []).toHaveLength(0);
    expect(next.turn.actorId).toBe("a");
  });
  it("rejects a forged automated runtime snapshot and accepts a manual snapshot", () => {
    expect(
      parseRiftboundClientSnapshotV1({ ...fixture(), runtimeProfile: "automated" }),
    ).toBeNull();
    expect(parseRiftboundClientSnapshotV1(fixture())?.state?.runtimeProfile).toBe(
      "manual-tabletop",
    );
  });
});

it("does not expose canonical shuffled order or bindings through old reveal/source metadata", () => {
  let state = apply(fixture(), [
    { kind: "inspect", id: "peek", zone: "deck", edge: "top", count: 3 },
    { kind: "reveal", cardIds: ["a3"], audience: ["b"] },
    { kind: "chain_add", id: "effect", sourceId: "a3", text: "Private declared source" },
  ]);
  const known = projectManualTable(state, "b");
  expect(Object.values(known.cards).some((c) => c.zone === "deck" && c.cardId === "unit")).toBe(
    true,
  );
  const oldHandles = known.zoneOrder["a:deck"];
  state = apply(state, [
    { kind: "shuffle_pile", zone: "deck", order: ["a3", "a1", "a2"], unrecycledOnly: false },
  ]);
  const shuffled = projectManualTable(state, "b");
  expect(shuffled.zoneOrder["a:deck"]).not.toEqual(oldHandles);
  expect(shuffled.cards.a3).toBeUndefined();
  expect(shuffled.manual?.chain[0]?.sourceId).toBeUndefined();
  expect(
    Object.values(shuffled.cards)
      .filter((c) => c.zone === "deck")
      .every((c) => c.cardId === "hidden"),
  ).toBe(true);
});

it("carries attached groups and restores original ownership in private destinations", () => {
  let state = move(move(fixture(), "a1", "base"), "a2", "base");
  state = apply(state, [{ kind: "attach", cardId: "a2", targetId: "a1" }]);
  state = move(state, "a1", "play");
  expect(state.cards.a2).toMatchObject({ zone: "play", attachedTo: "a1" });
  state = move(state, "a1", "hand");
  expect(state.cards.a2).toMatchObject({ zone: "hand", ownerId: "a", controllerId: "a" });
  expect(state.cards.a2?.attachedTo).toBeUndefined();
  assertTableIntegrity(state);
});
it("queues an extra turn and resumes the saved incoming seat without exposing its cards on End Turn", () => {
  let state = apply(fixture(), [
    {
      kind: "routine",
      id: "start-a",
      command: "start",
      draw: 0,
      channel: 0,
      holdPoints: 0,
      clearBuffs: false,
    },
  ]);
  state = apply(state, [{ kind: "extra_turn", playerId: "b", enabled: true }], "b");
  state = apply(state, [{ kind: "end_turn", id: "end-a", observedTurn: 1 }]);
  expect(state.manual?.pendingTurn?.to).toBe("b");
  expect(state.turn.actorId).toBe("a");
  expect(state.cards.b1?.zone).toBe("deck");
  state = apply(
    state,
    [
      {
        kind: "routine",
        id: "extra-b",
        command: "start",
        draw: 0,
        channel: 0,
        holdPoints: 0,
        clearBuffs: false,
      },
    ],
    "b",
  );
  state = apply(state, [{ kind: "end_turn", id: "end-extra", observedTurn: 2 }], "b");
  expect(state.manual?.pendingTurn?.to).toBe("b");
  state = apply(
    state,
    [
      {
        kind: "routine",
        id: "normal-b",
        command: "start",
        draw: 0,
        channel: 0,
        holdPoints: 0,
        clearBuffs: false,
      },
    ],
    "b",
  );
  state = apply(state, [{ kind: "end_turn", id: "end-b", observedTurn: 3 }], "b");
  expect(state.manual?.pendingTurn?.to).toBe("c");
});
it("resumes focus after an explicitly approved chain and applies only declared conquer bookkeeping", () => {
  let state = move(fixture(), "a1", "base");
  state = apply(state, [
    { kind: "focus", id: "focus", field: "play", command: "open", score: 0, draw: 0 },
    { kind: "chain_add", id: "effect", sourceId: "a1", text: "Declared response" },
  ]);
  expect(state.manual?.focus?.stage).toBe("response");
  expect(() => apply(state, [{ kind: "chain_resolve", id: "effect" }])).toThrow("approvals");
  for (const actor of state.players)
    state = apply(state, [{ kind: "chain_approve", id: "effect", approved: true }], actor);
  state = apply(state, [{ kind: "chain_resolve", id: "effect" }]);
  expect(state.manual?.focus).toMatchObject({ holderId: "a", stage: "open" });
  state = apply(state, [
    { kind: "focus", id: "focus", field: "play", command: "conquer", score: 1, draw: 1 },
  ]);
  expect(state.scores?.a).toBe(1);
  expect(state.manual?.fields.play?.controllerId).toBe("a");
  expect(state.zoneOrder["a:hand"]).toHaveLength(1);
  expect(state.terminal).toBeUndefined();
});

it("skips optional four-seat responders while returning focus to the initiator", () => {
  let state = apply(fixture(), [
    { kind: "focus", id: "f", field: "play", command: "open", score: 0, draw: 0 },
  ]);
  for (const actor of ["b", "c"])
    state = apply(
      state,
      [{ kind: "focus", id: "f", field: "play", command: "optional", score: 0, draw: 0 }],
      actor,
    );
  state = apply(state, [
    { kind: "focus", id: "f", field: "play", command: "pass", score: 0, draw: 0 },
  ]);
  expect(state.manual?.focus?.holderId).toBe("d");
  state = apply(
    state,
    [{ kind: "focus", id: "f", field: "play", command: "pass", score: 0, draw: 0 }],
    "d",
  );
  expect(state.manual?.focus?.holderId).toBe("a");
});

it("conserves physical chain entries through generic moves, duplication and off-board token removal", () => {
  let state = fixture();
  state = apply(state, [
    {
      kind: "move",
      sources: [{ id: "a1", zone: "deck", locationId: "a" }],
      zone: "chain",
      locationId: "a",
      placement: "top",
      ready: true,
      hidden: false,
      keepAnnotations: false,
    },
  ]);
  expect(state.manual?.chain.filter((e) => e.physicalCardId === "a1")).toHaveLength(1);
  expect(() =>
    apply(state, [
      { kind: "chain_add", id: "duplicate-entry", physicalCardId: "a1", text: "Again" },
    ]),
  ).toThrow("already");
  state = apply(state, [{ kind: "duplicate", cardId: "a1", id: "copy" }]);
  expect(state.manual?.chain.filter((e) => e.physicalCardId === "copy")).toHaveLength(1);
  state = move(state, "copy", "discard");
  expect(state.cards.copy).toBeUndefined();
  expect(state.manual?.chain.some((e) => e.physicalCardId === "copy")).toBe(false);
  state = move(state, "a1", "hand");
  expect(state.manual?.chain).toEqual([]);
  assertTableIntegrity(state);
});

it("extracts selected looked-at cards directly into play with explicit exhausted entry", () => {
  let state = apply(fixture(), [
    { kind: "inspect", id: "look", zone: "deck", edge: "top", count: 2 },
  ]);
  const id = state.manual!.inspections.look!.cards[0]!;
  state = apply(state, [
    {
      kind: "extract",
      inspectionId: "look",
      cardIds: [id],
      zone: "play",
      placement: "top",
      ready: false,
      recycleRemainder: false,
      order: [],
    },
  ]);
  expect(state.cards[id]).toMatchObject({ zone: "play", rotation: 90 });
  expect(state.manual?.inspections.look).toBeUndefined();
  assertTableIntegrity(state);
});

it.each([undefined, true, false])(
  "extracts mixed material with declared ready=%s and per-card defaults",
  (ready) => {
    let state = createRiftboundClientMatchStateV1(
      ["a", "b"],
      {
        cardInstances: { u: "unit", g: "gear" },
        owners: { a: ["u", "g"], b: [] },
      },
      {
        unit: { name: "Unit", cardType: "unit", domains: [] },
        gear: { name: "Gear", cardType: "gear", domains: [] },
      },
    );
    state = apply(state, [{ kind: "inspect", id: "mixed", zone: "deck", edge: "top", count: 2 }]);
    state = apply(state, [
      {
        kind: "extract",
        inspectionId: "mixed",
        cardIds: ["u", "g"],
        zone: "base",
        ready,
        recycleRemainder: false,
        order: [],
      },
    ]);
    expect(state.cards.u).toMatchObject({ zone: "base", rotation: ready === true ? 0 : 90 });
    expect(state.cards.g).toMatchObject({ zone: "base", rotation: ready === false ? 90 : 0 });
    expect(state.manual?.inspections.mixed).toBeUndefined();
    assertTableIntegrity(state);
  },
);

it("resolves to declared deck bottom, clears the next entry's votes and records extra-turn source", () => {
  let state = apply(move(fixture(), "a1", "base"), [
    { kind: "chain_add", id: "older", sourceId: "a1", text: "First" },
    { kind: "chain_approve", id: "older", approved: true },
    { kind: "chain_add", id: "newer", physicalCardId: "a2", text: "Second" },
    {
      kind: "chain_edit",
      id: "newer",
      repeat: 2,
      flow: true,
      destination: "deck",
      placement: "bottom",
    },
    { kind: "extra_turn", playerId: "a", enabled: true, sourceId: "newer" },
  ]);
  expect(state.manual?.extraTurnSources?.a).toBe("newer");
  expect(state.manual?.chain.at(-1)).toMatchObject({ repeat: 2, flow: true, placement: "bottom" });
  for (const actor of state.players)
    state = apply(state, [{ kind: "chain_approve", id: "newer", approved: true }], actor);
  state = apply(state, [{ kind: "chain_resolve", id: "newer" }]);
  expect(state.zoneOrder["a:deck"]?.[0]).toBe("a2");
  expect(state.manual?.chain[0]?.approvals).toEqual([]);
  expect(state.cards.a2?.face).toBe("down");
  assertTableIntegrity(state);
});

it("restores a declared animated type without changing printed data or white zero", () => {
  let state = move(fixture(), "a1", "base");
  state = apply(state, [
    { kind: "source_link", cardId: "a1", sourceId: "a2", unitMight: 7 },
    { kind: "choose_legend", cardId: "a1", name: "Declared additional legend" },
    {
      kind: "annotate",
      cardId: "a1",
      might: 0,
      buff: 2,
      damage: 8,
      labels: [{ text: "Stunned" }, { text: "Shield", count: 2 }, { text: "Temporary" }],
    },
  ]);
  expect(state.cards.a1).toMatchObject({
    animationOverride: { might: 7 },
    mightOverride: 0,
    legendChoice: "Declared additional legend",
  });
  expect(() =>
    apply(state, [
      {
        kind: "annotate",
        cardId: "a1",
        might: 0,
        buff: 0,
        damage: 0,
        labels: [{ text: "A" }, { text: "B" }, { text: "C" }, { text: "D" }],
      },
    ]),
  ).toThrow("replace");
  state = apply(state, [
    { kind: "source_link", cardId: "a1", unitMight: null },
    { kind: "annotate", cardId: "a1", might: null, buff: 0, damage: 0, labels: [] },
  ]);
  expect(state.cards.a1?.animationOverride).toBeUndefined();
  expect(state.cards.a1?.mightOverride).toBeUndefined();
  expect(state.cardDefinitions.unit?.might).toBe(3);
  expect(state.cards.a1?.counters).toEqual({});
});

it("preserves the recycled bottom partition only during unrecycled shuffle and expires bottom looks", () => {
  let state = apply(fixture(), [
    { kind: "inspect", id: "bottom", zone: "deck", edge: "bottom", count: 1 },
  ]);
  expect(state.manual?.inspections.bottom?.cards).toEqual(["a1"]);
  state = apply(state, [
    {
      kind: "extract",
      inspectionId: "bottom",
      cardIds: ["a1"],
      zone: "deck",
      placement: "bottom",
      recycleRemainder: false,
      order: [],
    },
  ]);
  state = apply(state, [
    { kind: "inspect", id: "look", zone: "deck", edge: "top", count: 1 },
    { kind: "shuffle_pile", zone: "deck", unrecycledOnly: true, order: ["a3", "a2"] },
  ]);
  expect(state.zoneOrder["a:deck"]).toEqual(["a1", "a3", "a2"]);
  expect(state.manual?.inspections.look).toBeUndefined();
  state = apply(state, [
    { kind: "shuffle_pile", zone: "deck", unrecycledOnly: false, order: ["a2", "a1", "a3"] },
  ]);
  expect(state.manual?.recycled["a:deck"]).toEqual([]);
  expect(state.zoneOrder["a:deck"]).toEqual(["a2", "a1", "a3"]);
});

it("never publishes a hidden chain card's printed identity in generated entry text", () => {
  const state = apply(fixture(), [
    {
      kind: "move",
      sources: [{ id: "a1", zone: "deck", locationId: "a" }],
      zone: "chain",
      locationId: "a",
      placement: "top",
      ready: true,
      hidden: true,
      keepAnnotations: false,
    },
  ]);
  const view = projectManualTable(state, "b");
  expect(view.cards.a1?.cardId).toBe("hidden");
  expect(view.manual?.chain[0]?.text).toBe("Hidden physical card");
});

it("clears only the declared additional legend when the nullable choice is removed", () => {
  let state = move(fixture(), "a1", "base");
  state = apply(state, [
    { kind: "choose_legend", cardId: "a1", name: "Additional legend" },
    { kind: "source_link", cardId: "a1", sourceId: "a2" },
    { kind: "annotate", cardId: "a1", might: 0, buff: 2, damage: 3, labels: [{ text: "Stunned" }] },
  ]);
  state = apply(state, [{ kind: "choose_legend", cardId: "a1", name: null }]);
  expect(state.cards.a1?.legendChoice).toBeUndefined();
  expect(state.cards.a1).toMatchObject({
    sourceId: "a2",
    mightOverride: 0,
    buff: 2,
    counters: { damage: 3 },
    labels: [{ text: "Stunned" }],
  });
});
