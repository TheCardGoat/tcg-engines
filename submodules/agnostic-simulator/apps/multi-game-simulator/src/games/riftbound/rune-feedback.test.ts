import { describe, expect, it } from "vitest";
import {
  createRiftboundClientMatchStateV1,
  reduceRiftboundClientMatchStateV1,
  projectManualTable,
  manualState,
} from "@tcg/riftbound-tabletop";
import { runeFeedback } from "./rune-feedback";
const base = { actorId: "p1", at: 1, actionId: "channel" };
function initial() {
  return createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: { a: "rune", b: "rune" }, owners: { p1: ["a", "b"], p2: [] } },
    { rune: { name: "Body Rune", cardType: "Rune", domains: ["Body"] } },
  );
}
describe("rune feedback", () => {
  it("plays one reveal cue for a channel batch, never on hydration or an unrelated player", () => {
    const from = initial();
    const to = reduceRiftboundClientMatchStateV1(from, {
      ...base,
      type: "channel_runes",
      count: 2,
    });
    expect(runeFeedback(from, to, "p1")).toEqual({
      changed: true,
      shuffled: false,
      channeled: ["b", "a"],
      cues: ["card.reveal"],
    });
    expect(runeFeedback(to, to, "p1").cues).toEqual([]);
    expect(runeFeedback(from, to, "p2").cues).toEqual([]);
    expect(runeFeedback(to, from, "p1").cues).toEqual([]);
  });
  it("distinguishes exhaustion, readying, recycling and payment", () => {
    const from = reduceRiftboundClientMatchStateV1(initial(), {
      ...base,
      type: "channel_runes",
      count: 1,
    });
    const exhaust = reduceRiftboundClientMatchStateV1(from, {
      ...base,
      actionId: "exhaust",
      type: "use_rune",
      cardId: "b",
      resource: "energy",
    });
    expect(runeFeedback(from, exhaust, "p1").cues).toEqual(["resource.spend"]);
    const recycle = reduceRiftboundClientMatchStateV1(exhaust, {
      ...base,
      actionId: "recycle",
      type: "use_rune",
      cardId: "b",
      resource: "power",
    });
    expect(runeFeedback(exhaust, recycle, "p1").cues).toEqual(["card.move", "resource.spend"]);
    const ready = reduceRiftboundClientMatchStateV1(exhaust, {
      ...base,
      actionId: "ready",
      type: "ready_runes",
    });
    expect(runeFeedback(exhaust, ready, "p1").cues).toEqual(["resource.gain"]);
    const spent = reduceRiftboundClientMatchStateV1(recycle, {
      ...base,
      actionId: "spent",
      type: "spend_rune_resources",
      energy: 1,
      power: { Body: 1 },
    });
    expect(runeFeedback(recycle, spent, "p1").cues).toEqual(["resource.spend"]);
  });
});

it("distinguishes rune-deck shuffling from returning a rune", () => {
  const from = initial();
  const to = reduceRiftboundClientMatchStateV1(from, {
    ...base,
    type: "shuffle",
    ownerId: "p1",
    zone: "runeDeck",
    order: ["b", "a"],
  });
  expect(runeFeedback(from, to, "p1")).toMatchObject({ shuffled: true, cues: ["deck.shuffle"] });
});

it("detects an authoritative rune shuffle through opaque handles and silences branch recovery", () => {
  const before = initial();
  const after = reduceRiftboundClientMatchStateV1(before, {
    ...base,
    actionId: "shuffle",
    type: "shuffle",
    ownerId: "p1",
    zone: "runeDeck",
    order: ["b", "a"],
  });
  const a = projectManualTable(before, "p1"),
    b = projectManualTable(after, "p1");
  expect(runeFeedback(a, b, "p1").shuffled).toBe(true);
  expect(runeFeedback(a, b, "p1").cues).toEqual(["deck.shuffle"]);
  manualState(b).branchId = "restored";
  expect(runeFeedback(a, b, "p1").cues).toEqual([]);
});
