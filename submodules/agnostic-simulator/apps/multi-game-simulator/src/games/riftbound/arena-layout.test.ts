import { riftboundBoardProfiles } from "./board-layout";
import { describe, expect, it } from "vitest";
import {
  createRiftboundClientMatchStateV1,
  reduceRiftboundClientMatchStateV1,
} from "@tcg/riftbound-tabletop";
import {
  arrangeBattlefieldCards,
  arenaZones,
  arenaViewportLayout,
  arenaZoneId,
  orderedZoneCards,
  arenaZoneCards,
  battlefieldTotals,
  combatFormation,
  shallowSingleUnitFields,
  formationBreaks,
} from "./arena-layout";

it("groups arrivals Tank, normal, Backline while preserving order inside each group", () => {
  const cards = ["normal-a", "back-a", "tank-a", "normal-b", "tank-b", "back-b"].map((id) => ({
    id,
  }));
  const ranks = new Map(
    cards.map((card) => [
      card.id,
      card.id.startsWith("tank") ? 0 : card.id.startsWith("back") ? 2 : 1,
    ]),
  );
  const sorted = combatFormation(cards, ranks);
  expect(sorted.map((card) => card.id)).toEqual([
    "tank-a",
    "tank-b",
    "normal-a",
    "normal-b",
    "back-a",
    "back-b",
  ]);
  expect(formationBreaks(sorted, ranks)).toEqual([0, 0, 1, 0, 1, 0]);
  expect(cards[0]!.id).toBe("normal-a");
  expect(combatFormation([...sorted, { id: "new-unit" }], ranks).map((card) => card.id)).toEqual([
    "tank-a",
    "tank-b",
    "normal-a",
    "normal-b",
    "new-unit",
    "back-a",
    "back-b",
  ]);
});

it("retains Hidden slots and does not infer their formation from concealed cards", () => {
  const cards = [{ id: "back" }, { id: "hidden", hiddenAt: {} }, { id: "tank" }];
  const ranks = new Map([
    ["back", 2],
    ["tank", 0],
  ]);
  for (const fromRight of [true, false]) {
    const sorted = arrangeBattlefieldCards(combatFormation(cards, ranks), "play", 3, fromRight);
    expect(sorted[fromRight ? 2 : 0]!.id).toBe("hidden");
    expect(sorted.filter((card) => !card.hiddenAt).map((card) => card.id)).toEqual([
      "tank",
      "back",
    ]);
    expect(formationBreaks(sorted, ranks).reduce((sum, count) => sum + count, 0)).toBe(1);
  }
});

describe("Riftbound arena placement", () => {
  const state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: {}, owners: { p1: [], p2: [] } },
    {},
  );
  it("mirrors the board so each viewer's battlefield is on the left", () => {
    const first = arenaZones(state, "p1"),
      second = arenaZones(state, "p2");
    expect(new Set(first.map((z) => z.id)).size).toBe(first.length);
    for (const zone of first) {
      const other = second.find((z) => z.id === zone.id)!;
      expect(other.x).toBeCloseTo(-zone.x);
      expect(other.z).toBeCloseTo(zone.ownerId === "shared" ? zone.z : -zone.z);
    }
    expect(first.some((z) => z.zone === "hand")).toBe(false);
    expect(first.find((z) => z.id === "p1:base")!.z).toBeGreaterThan(0);
    expect(second.find((z) => z.id === "p2:base")!.z).toBeGreaterThan(0);
  });
  it("uses the battlefield contributor rather than the current turn or controller", () => {
    const bound: typeof state = {
      ...state,
      turn: { ...state.turn, actorId: "p2" },
      cards: {
        first: {
          id: "first",
          cardId: "field",
          ownerId: "p2",
          controllerId: "p1",
          zone: "battlefields",
          battlefieldZone: "play",
          face: "up",
          rotation: 0,
          position: { x: 0, y: 0 },
          counters: {},
        },
        second: {
          id: "second",
          cardId: "field",
          ownerId: "p1",
          controllerId: "p2",
          zone: "battlefields",
          battlefieldZone: "battlefieldTwo",
          face: "up",
          rotation: 0,
          position: { x: 0, y: 0 },
          counters: {},
        },
      },
    };
    const own = arenaZones(bound, "p1");
    expect(own.find((zone) => zone.id === "shared:battlefieldTwo")!.x).toBeLessThan(0);
    expect(own.find((zone) => zone.id === "shared:play")!.x).toBeGreaterThan(0);
    const rival = arenaZones(bound, "p2");
    expect(rival.find((zone) => zone.id === "shared:play")!.x).toBeLessThan(0);
    expect(rival.find((zone) => zone.id === "shared:battlefieldTwo")!.x).toBeGreaterThan(0);
  });
  it("allocates a crowded field by occupancy and holds its base and horizontal bounds through combat", () => {
    const board = structuredClone(state);
    const makeCard = (
      id: string,
      ownerId: string,
      zone: "play" | "base" | "battlefieldTwo" | "battlefieldThree",
    ) => {
      board.cards[id] = {
        id,
        cardId: id,
        ownerId,
        zone,
        face: "up",
        rotation: 0,
        position: { x: 0, y: 0 },
        counters: {},
      };
    };
    for (let i = 0; i < 7; i++) makeCard(`unit-${i}`, "p2", "play");
    makeCard("your-base", "p1", "base");
    const profile = riftboundBoardProfiles(2)[0]!;
    const normal = arenaZones(board, "p1", profile, 32);
    const combat = arenaZones(board, "p1", profile, 32, { zone: "shared:play", short: true });
    const field = combat.find((z) => z.id === "shared:play")!;
    const empty = combat.find((z) => z.id === "shared:battlefieldTwo")!;
    const before = normal.find((z) => z.id === field.id)!;
    expect(field.width).toBeCloseTo(profile.fieldWidth * 1.5);
    expect(field.x).toBe(before.x);
    expect(field.z + field.depth / 2).toBeCloseTo(before.z + before.depth / 2);
    expect(field.depth).toBeGreaterThan(before.depth);
    expect(field.x + field.width / 2 + profile.gutter).toBeCloseTo(empty.x - empty.width / 2);
    expect(combat.find((z) => z.id === "p1:base")).toEqual(normal.find((z) => z.id === "p1:base"));

    const tallerProfile = { ...profile, baseDepth: 3.5 };
    const tall = arenaZones(board, "p1", tallerProfile, 32, { zone: "shared:play", short: false });
    const tallField = tall.find((z) => z.id === field.id)!;
    expect(tallField.z + tallField.depth / 2).toBeCloseTo(before.z + before.depth / 2);
    expect(tallField.depth).toBeGreaterThan(field.depth);

    makeCard("other-field", "p2", "battlefieldTwo");
    makeCard("other-base", "p2", "base");
    const occupied = arenaZones(board, "p1", profile, 32, { zone: "shared:play", short: true });
    expect(occupied.find((z) => z.id === field.id)!.depth).toBe(profile.fieldDepth);
    expect(occupied.find((z) => z.id === empty.id)!.width).toBeGreaterThanOrEqual(
      profile.fieldWidth * 0.8,
    );
    expect(arenaZones(board, "p2", profile, 32).find((z) => z.id === field.id)!.x).toBeCloseTo(
      -occupied.find((z) => z.id === field.id)!.x,
    );

    makeCard("third-field", "p2", "battlefieldThree");
    const three = riftboundBoardProfiles(3)[0]!;
    const threeFields = arenaZones(board, "p1", three, 32, {
      zone: "shared:play",
      short: true,
    }).filter((z) => z.ownerId === "shared");
    expect(threeFields).toHaveLength(3);
    expect(
      threeFields.every((z) => z.width === three.fieldWidth && z.depth === three.fieldDepth),
    ).toBe(true);
  });
  it("gives a lone equipped unit an edge lane in ordinary play and beside an active clash", () => {
    const board = structuredClone(state);
    const host = {
      id: "host",
      cardId: "unit",
      ownerId: "p1",
      zone: "play",
      face: "up",
      rotation: 0,
      position: { x: 0, y: 0 },
      counters: {},
    } as const;
    board.cards.host = host;
    board.cards.gear = { ...host, id: "gear", cardId: "item", attachedTo: "host" };
    const zones = arenaZones(board, "p1").map((zone) => ({ ...zone, width: 8, depth: 3 }));
    const fields = () => shallowSingleUnitFields(board, zones, 30);
    expect([...fields()]).toEqual(["shared:play"]);
    expect([...shallowSingleUnitFields(board, zones, 30, "shared:battlefieldTwo")]).toEqual([
      "shared:play",
    ]);
    expect([...shallowSingleUnitFields(board, zones, 30, "shared:play")]).toEqual([]);
    board.cards.secondUnit = { ...host, id: "secondUnit" };
    expect([...fields()]).toEqual([]);
  });

  it.each(riftboundBoardProfiles(2))("keeps destination hit areas separate in $id", (profile) => {
    const zones = arenaZones(state, "p1", profile);
    expect(zones.map((zone) => zone.id)).toEqual(arenaZones(state, "p1").map((zone) => zone.id));
    for (let index = 0; index < zones.length; index++) {
      const a = zones[index]!;
      for (const b of zones.slice(index + 1)) {
        const overlapX = Math.abs(a.x - b.x) < (a.width + b.width) / 2;
        const overlapZ = Math.abs(a.z - b.z) < (a.depth + b.depth) / 2;
        expect(overlapX && overlapZ, `${a.id} overlaps ${b.id}`).toBe(false);
      }
    }
  });
  it.each(riftboundBoardProfiles(2))("preserves base/field order in $id", (profile) => {
    const zones = arenaZones(state, "p1", profile);
    const fields = zones.filter((zone) => zone.ownerId === "shared");
    const own = zones.find((zone) => zone.id === "p1:base")!;
    const rival = zones.find((zone) => zone.id === "p2:base")!;
    expect(own.x).toBeCloseTo(-rival.x);
    expect(own.x).toBeGreaterThan(0);
    expect(own.width).toBeGreaterThan(profile.width * 0.46);
    for (const field of fields) {
      expect(rival.z + rival.depth / 2).toBeLessThan(field.z - field.depth / 2);
      expect(own.z - own.depth / 2).toBeGreaterThan(field.z + field.depth / 2);
    }
  });
  it("keeps four-seat bases outside the three shared fields in landscape", () => {
    const four = createRiftboundClientMatchStateV1(
      ["p1", "p2", "p3", "p4"],
      { cardInstances: {}, owners: { p1: [], p2: [], p3: [], p4: [] } },
      {},
    );
    four.teams = { p1: "a", p2: "b", p3: "a", p4: "b" };
    const zones = arenaZones(four, "p1", riftboundBoardProfiles(3)[0]).filter(
      (zone) => zone.zone !== "battlefields",
    );
    for (let index = 0; index < zones.length; index++) {
      const a = zones[index]!;
      for (const b of zones.slice(index + 1)) {
        expect(
          Math.abs(a.x - b.x) < (a.width + b.width) / 2 &&
            Math.abs(a.z - b.z) < (a.depth + b.depth) / 2,
          `${a.id} overlaps ${b.id}`,
        ).toBe(false);
      }
    }
  });
  it("maps both players to the same battlefield targets and distinct bases", () => {
    expect(arenaZoneId("p1", "play")).toBe(arenaZoneId("p2", "play"));
    expect(arenaZoneId("p1", "battlefieldTwo")).toBe(arenaZoneId("p2", "battlefieldTwo"));
    expect(arenaZoneId("p1", "base")).not.toBe(arenaZoneId("p2", "base"));
  });
});

describe("Riftbound card rail ordering", () => {
  it("shows the top of the actual shuffled deck and the newest trash card", () => {
    let state = createRiftboundClientMatchStateV1(
      ["p1", "p2"],
      {
        cardInstances: { a: "unit", b: "unit", c: "unit" },
        owners: { p1: ["a", "b", "c"], p2: [] },
      },
      { unit: { name: "Unit", cardType: "Unit", domains: [] } },
    );
    state = reduceRiftboundClientMatchStateV1(state, {
      type: "shuffle",
      ownerId: "p1",
      zone: "deck",
      order: ["c", "b", "a"],
      actorId: "p1",
      actionId: "shuffle",
      at: 0,
    });
    expect(orderedZoneCards(state, "p1", "deck").at(-1)?.id).toBe("a");
    for (const cardId of ["c", "a"])
      state = reduceRiftboundClientMatchStateV1(state, {
        type: "move_card",
        cardId,
        zone: "discard",
        actorId: "p1",
        actionId: cardId,
        at: 0,
      });
    expect(orderedZoneCards(state, "p1", "discard").map((card) => card.id)).toEqual(["c", "a"]);
    expect(orderedZoneCards(state, "p2", "discard")).toEqual([]);
  });
});

describe("Riftbound zone inspection", () => {
  it("collects both players in shared fields without including hands or other destinations", () => {
    let state = createRiftboundClientMatchStateV1(
      ["p1", "p2"],
      {
        cardInstances: { a: "unit", b: "unit", c: "unit", d: "unit" },
        owners: { p1: ["a", "b"], p2: ["c", "d"] },
      },
      { unit: { name: "Unit", cardType: "Unit", domains: [] } },
    );
    for (const [cardId, actorId, zone] of [
      ["a", "p1", "play"],
      ["b", "p1", "base"],
      ["c", "p2", "play"],
      ["d", "p2", "hand"],
    ] as const) {
      state = reduceRiftboundClientMatchStateV1(state, {
        type: "move_card",
        cardId,
        actorId,
        zone,
        actionId: cardId,
        at: 0,
      });
    }
    expect(arenaZoneCards(state, "shared", "play").map((card) => card.id)).toEqual(["a", "c"]);
    expect(arenaZoneCards(state, "p1", "base").map((card) => card.id)).toEqual(["b"]);
    expect(arenaZoneCards(state, "p2", "base")).toEqual([]);
  });
});

describe("battlefield public totals", () => {
  function populated() {
    let state = createRiftboundClientMatchStateV1(
      ["p1", "p2"],
      {
        cardInstances: { a: "unit", b: "unit", c: "spell", d: "unit" },
        owners: { p1: ["a", "b", "c"], p2: ["d"] },
      },
      {
        unit: { name: "Unit", cardType: "Unit", domains: [], might: 4 },
        spell: { name: "Spell", cardType: "Spell", domains: [] },
      },
    );
    for (const id of ["a", "b", "c", "d"]) {
      state = reduceRiftboundClientMatchStateV1(state, {
        actorId: id === "d" ? "p2" : "p1",
        actionId: `move-${id}`,
        at: 0,
        type: "move_card",
        cardId: id,
        zone: "play",
      });
      state = reduceRiftboundClientMatchStateV1(state, {
        actorId: id === "d" ? "p2" : "p1",
        actionId: `face-${id}`,
        at: 0,
        type: "set_face",
        cardId: id,
        face: "up",
      });
    }
    return state;
  }
  it("counts only the player's units and includes recorded might changes on rested units", () => {
    let state = populated();
    state = reduceRiftboundClientMatchStateV1(state, {
      actorId: "p1",
      actionId: "counter",
      at: 0,
      type: "set_counter",
      cardId: "a",
      counter: "might",
      value: 2,
    });
    state = reduceRiftboundClientMatchStateV1(state, {
      actorId: "p1",
      actionId: "rotate",
      at: 0,
      type: "rotate",
      cardId: "a",
      rotation: 90,
    });
    expect(battlefieldTotals(state, "p1", "play")).toEqual({
      units: 2,
      might: 10,
      unknownUnits: false,
    });
    expect(battlefieldTotals(state, "p2", "play")).toEqual({
      units: 1,
      might: 4,
      unknownUnits: false,
    });
    expect(battlefieldTotals(state, "p1", "battlefieldTwo")).toEqual({
      units: 0,
      might: 0,
      unknownUnits: false,
    });
  });
  it("does not reveal the type or might of face-down cards", () => {
    const state = reduceRiftboundClientMatchStateV1(populated(), {
      actorId: "p1",
      actionId: "hide",
      at: 0,
      type: "set_face",
      cardId: "a",
      face: "down",
    });
    expect(battlefieldTotals(state, "p1", "play")).toEqual({
      units: 1,
      might: null,
      unknownUnits: true,
    });
  });
  it("marks legacy definitions without might as unknown instead of zero", () => {
    const state = populated();
    delete state.cardDefinitions.unit!.might;
    expect(battlefieldTotals(state, "p1", "play")).toEqual({
      units: 2,
      might: null,
      unknownUnits: false,
    });
  });
});

describe("Hidden card placement", () => {
  const cards = [
    { id: "a", hiddenAt: undefined },
    { id: "hidden", hiddenAt: { battlefield: "play" } },
    { id: "b", hiddenAt: undefined },
    { id: "c", hiddenAt: undefined },
  ];
  it("mirrors Hidden slots at the center while preserving the visible order and input", () => {
    expect(arrangeBattlefieldCards(cards, "play", 4).map((card) => card.id)).toEqual([
      "a",
      "b",
      "c",
      "hidden",
    ]);
    expect(arrangeBattlefieldCards(cards, "battlefieldTwo", 4).map((card) => card.id)).toEqual([
      "hidden",
      "a",
      "b",
      "c",
    ]);
    expect(cards[1]?.id).toBe("hidden");
  });
  it("keeps Hidden cards against the center gap when rows wrap", () => {
    const multiple = [...cards, { id: "second-hidden", hiddenAt: { battlefield: "play" } }];
    expect(arrangeBattlefieldCards(multiple, "play", 3).map((card) => card.id)).toEqual([
      "a",
      "b",
      "hidden",
      "c",
      "second-hidden",
    ]);
    expect(arrangeBattlefieldCards(multiple, "battlefieldTwo", 3).map((card) => card.id)).toEqual([
      "hidden",
      "a",
      "b",
      "second-hidden",
      "c",
    ]);
  });
  it("leaves ordinary face-down cards in their existing order", () => {
    const visible = cards.filter((card) => !card.hiddenAt);
    expect(arrangeBattlefieldCards(visible, "play", 2)).toBe(visible);
  });
});
describe("Riftbound responsive board mode", () => {
  it.each([
    [844, 390],
    [844, 400],
    [667, 375],
    [1024, 500],
  ])("uses short landscape mode at %s×%s", (width, height) => {
    expect(arenaViewportLayout(width, height)).toMatchObject({ wide: true, compact: false });
  });
  it.each([
    [390, 844],
    [768, 1024],
    [1280, 720],
  ])("keeps portrait/desktop layouts at %s×%s", (width, height) => {
    expect(arenaViewportLayout(width, height).wide).toBe(false);
  });
});
