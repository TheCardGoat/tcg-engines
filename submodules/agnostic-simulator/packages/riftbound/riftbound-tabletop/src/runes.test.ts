import { describe, expect, it } from "vitest";
import {
  createRiftboundClientMatchStateV1,
  summarizeRuneResources,
  reduceRiftboundClientMatchStateV1,
  parseRiftboundClientSnapshotV1,
  type RiftboundClientMatchActionInputV1,
  type RiftboundClientMatchStateV1,
} from "./index";
const apply = (
  s: RiftboundClientMatchStateV1,
  action: RiftboundClientMatchActionInputV1,
  actorId = "p1",
) =>
  reduceRiftboundClientMatchStateV1(s, {
    ...action,
    actorId,
    actionId: crypto.randomUUID(),
    at: 1,
  });
function fixture() {
  return createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    {
      cardInstances: { a: "body", b: "mind", c: "body", enemy: "mind" },
      owners: { p1: ["a", "b", "c"], p2: ["enemy"] },
    },
    {
      body: { name: "Body Rune", cardType: "Rune", domains: ["Body"] },
      mind: { name: "Mind Rune", cardType: "Rune", domains: ["Mind"] },
    },
  );
}
describe("rune tabletop actions (Core 164, 417, 431)", () => {
  it("channels from the top, ready by default, stopping at an empty deck", () => {
    const s = apply(fixture(), { type: "channel_runes", count: 2 });
    expect(s.zoneOrder["p1:runes"]).toEqual(["c", "b"]);
    expect(s.zoneOrder["p1:runeDeck"]).toEqual(["a"]);
    expect(s.cards.c).toMatchObject({ zone: "runes", face: "up", rotation: 0 });
    const empty = apply(s, { type: "channel_runes", count: 3, exhausted: true });
    expect(empty.zoneOrder["p1:runeDeck"]).toEqual([]);
    expect(empty.cards.a).toMatchObject({ zone: "runes", face: "up", rotation: 90 });
    expect(empty.activity.at(-1)?.summary).toBe("channeled 1 rune exhausted");
    expect(apply(empty, { type: "channel_runes", count: 2 }).activity.at(-1)?.summary).toBe(
      "channeled 0 runes",
    );
  });
  it("exhausts once for Energy, then recycles that exhausted rune for domain Power", () => {
    let s = apply(fixture(), { type: "channel_runes", count: 2 });
    s = apply(s, { type: "use_rune", cardId: "c", resource: "energy" });
    expect(s.cards.c?.rotation).toBe(90);
    expect(s.runePools?.p1).toEqual({ energy: 1, power: {} });
    expect(() => apply(s, { type: "use_rune", cardId: "c", resource: "energy" })).toThrow(
      /exhausted/,
    );
    s = apply(s, { type: "use_rune", cardId: "c", resource: "power" });
    expect(s.runePools?.p1).toEqual({ energy: 1, power: { Body: 1 } });
    expect(s.zoneOrder["p1:runeDeck"]).toEqual(["c", "a"]);
    expect(s.cards.c).toMatchObject({ zone: "runeDeck", face: "down", rotation: 0 });
    expect(apply(s, { type: "channel_runes", count: 1 }).zoneOrder["p1:runes"]).toEqual(["b", "a"]);
  });
  it("recycles a ready rune without inventing Energy and preserves recycle order", () => {
    let s = apply(fixture(), { type: "channel_runes", count: 3 });
    s = apply(s, { type: "use_rune", cardId: "b", resource: "power" });
    s = apply(s, { type: "use_rune", cardId: "c", resource: "power" });
    expect(s.zoneOrder["p1:runeDeck"]).toEqual(["c", "b"]);
    expect(s.runePools?.p1).toEqual({ energy: 0, power: { Mind: 1, Body: 1 } });
    expect(apply(s, { type: "channel_runes", count: 2 }).zoneOrder["p1:runes"]).toEqual([
      "a",
      "b",
      "c",
    ]);
  });
  it("readies only the actor's runes and preserves resources through serialization", () => {
    let s = apply(fixture(), { type: "channel_runes", count: 2, exhausted: true });
    s = apply(s, { type: "channel_runes", count: 1, exhausted: true }, "p2");
    s = apply(s, { type: "ready_runes" });
    expect(s.cards.c?.rotation).toBe(0);
    expect(s.cards.enemy?.rotation).toBe(90);
    s = apply(s, { type: "use_rune", cardId: "b", resource: "power" });
    expect(parseRiftboundClientSnapshotV1(JSON.stringify(s))?.state).toEqual(s);
  });
  it("validates payment atomically, then spends and clears the pool", () => {
    let s = apply(fixture(), { type: "channel_runes", count: 2 });
    s = apply(s, { type: "use_rune", cardId: "c", resource: "energy" });
    s = apply(s, { type: "use_rune", cardId: "b", resource: "power" });
    const before = structuredClone(s);
    expect(() =>
      apply(s, { type: "spend_rune_resources", energy: 1, power: { Mind: 2 } }),
    ).toThrow();
    expect(s).toEqual(before);
    s = apply(s, { type: "spend_rune_resources", energy: 1, power: { Mind: 1 } });
    expect(s.runePools?.p1).toEqual({ energy: 0, power: { Mind: 0 } });
    expect(apply(s, { type: "clear_rune_pool" }).runePools?.p1).toEqual({ energy: 0, power: {} });
  });
  it("rejects invalid amounts, enemy runes, concealed runes and nonbasic abilities", () => {
    let s = apply(fixture(), { type: "channel_runes", count: 2 });
    for (const count of [-1, 0, 1.5, 101, NaN])
      expect(() => apply(s, { type: "channel_runes", count })).toThrow();
    for (const energy of [-1, NaN, 1.5])
      expect(() => apply(s, { type: "spend_rune_resources", energy, power: {} })).toThrow();
    expect(() => apply(s, { type: "use_rune", cardId: "c", resource: "power" }, "p2")).toThrow();
    s = apply(s, { type: "set_face", cardId: "c", face: "down" });
    expect(() => apply(s, { type: "use_rune", cardId: "c", resource: "power" })).toThrow();
    s.cardDefinitions.mind!.name = "Nonbasic Rune";
    expect(() => apply(s, { type: "use_rune", cardId: "b", resource: "energy" })).toThrow(
      /basic rune/,
    );
  });
});

it("rejects a shuffle that duplicates a rune and loses another", () => {
  const s = fixture();
  expect(() =>
    apply(s, { type: "shuffle", ownerId: "p1", zone: "runeDeck", order: ["a", "a", "c"] }),
  ).toThrow();
  expect(s.zoneOrder["p1:runeDeck"]).toEqual(["a", "b", "c"]);
  expect(
    apply(s, { type: "shuffle", ownerId: "p1", zone: "runeDeck", order: ["b", "c", "a"] })
      .zoneOrder["p1:runeDeck"],
  ).toEqual(["b", "c", "a"]);
});

it("separates basic-rune capacity from the pool through exhaust, spend, recycle and ready", () => {
  let s = apply(fixture(), { type: "channel_runes", count: 3 });
  expect(summarizeRuneResources(s, "p1").availableEnergy).toBe(3);
  s = apply(s, { type: "use_rune", cardId: "c", resource: "energy" });
  expect(summarizeRuneResources(s, "p1")).toMatchObject({
    availableEnergy: 3,
    readyBasic: 2,
    pool: { energy: 1 },
  });
  s = apply(s, { type: "spend_rune_resources", energy: 1, power: {} });
  expect(summarizeRuneResources(s, "p1").availableEnergy).toBe(2);
  s = apply(s, { type: "use_rune", cardId: "c", resource: "power" });
  expect(summarizeRuneResources(s, "p1")).toMatchObject({
    availableEnergy: 2,
    totalRunes: 2,
    pool: { energy: 0, power: { Body: 1 } },
  });
  s = apply(s, { type: "use_rune", cardId: "b", resource: "power" });
  expect(summarizeRuneResources(s, "p1")).toMatchObject({ availableEnergy: 1, totalRunes: 1 });
  s = apply(s, { type: "channel_runes", count: 2, exhausted: true });
  expect(summarizeRuneResources(s, "p1").availableEnergy).toBe(1);
  s = apply(s, { type: "ready_runes" });
  expect(summarizeRuneResources(s, "p1").availableEnergy).toBe(3);
});

it("tracks effect resources and Universal Power without assigning it to every domain", () => {
  let s = apply(fixture(), {
    type: "add_rune_resources",
    energy: 2,
    power: { Body: 1, Universal: 2 },
  });
  expect(summarizeRuneResources(s, "p1")).toMatchObject({
    availableEnergy: 2,
    readyBasic: 0,
    pool: { energy: 2, power: { Body: 1, Universal: 2 } },
  });
  expect(summarizeRuneResources(s, "p1").domains.every((entry) => entry.recyclable === 0)).toBe(
    true,
  );
  expect(() => apply(s, { type: "spend_rune_resources", energy: 0, power: { Mind: 1 } })).toThrow();
  s = apply(s, { type: "spend_rune_resources", energy: 1, power: { Universal: 1 } });
  expect(s.runePools?.p1).toEqual({ energy: 1, power: { Body: 1, Universal: 1 } });
  expect(parseRiftboundClientSnapshotV1(JSON.stringify(s))?.state).toEqual(s);
  const before = structuredClone(s);
  expect(() => apply(s, { type: "add_rune_resources", energy: 1, power: { Body: -1 } })).toThrow();
  expect(() =>
    apply(s, { type: "add_rune_resources", energy: Number.MAX_SAFE_INTEGER, power: {} }),
  ).toThrow();
  expect(s).toEqual(before);
  expect(apply(s, { type: "clear_rune_pool" }).runePools?.p1).toEqual({ energy: 0, power: {} });
});

it("accepts catalog casing and excludes concealed and nonbasic abilities from capacity", () => {
  const initial = fixture();
  initial.cardDefinitions.body!.cardType = "basic rune";
  initial.cardDefinitions.body!.domains = ["body"];
  let s = apply(initial, { type: "channel_runes", count: 3 });
  expect(summarizeRuneResources(s, "p1").availableEnergy).toBe(3);
  s = apply(s, { type: "set_face", cardId: "c", face: "down" });
  s.cardDefinitions.mind!.name = "Nonbasic Rune";
  const result = summarizeRuneResources(s, "p1");
  expect(result).toMatchObject({ availableEnergy: 1, readyBasic: 1, totalRunes: 3, other: 2 });
  expect(result.domains.find((entry) => entry.domain === "Body")).toMatchObject({
    count: 1,
    recyclable: 1,
  });
  expect(result.domains.find((entry) => entry.domain === "Mind")).toMatchObject({
    count: 1,
    recyclable: 0,
  });
});
