import { describe, it, expect } from "vitest";
import {
  createRiftboundClientMatchStateV1,
  reduceRiftboundClientMatchStateV1,
  type RiftboundClientMatchActionInputV1,
} from "./state";
function fixture() {
  const state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    {
      cardInstances: { u: "unit", g: "gear", h: "spell", e: "unit" },
      owners: { p1: ["u", "g", "h"], p2: ["e"] },
    },
    {
      unit: { name: "Unit", cardType: "unit", domains: [], might: 4 },
      gear: { name: "Gear", cardType: "gear", domains: [], mightBonus: 2 },
      spell: { name: "Hidden spell", cardType: "spell", domains: [] },
    },
  );
  for (const card of Object.values(state.cards)) {
    state.zoneOrder[`${card.ownerId}:${card.zone}`] = [];
    card.zone = "base";
    card.face = "up";
    (state.zoneOrder[`${card.ownerId}:base`] ??= []).push(card.id);
  }
  return state;
}
const act = (s: ReturnType<typeof fixture>, a: RiftboundClientMatchActionInputV1) =>
  reduceRiftboundClientMatchStateV1(s, { ...a, actorId: "p1", actionId: "test", at: 1 });
describe("manual tabletop annotations", () => {
  it("moves attached gear with its host and preserves each card's rotation", () => {
    let s = fixture();
    s.cards.g!.rotation = 90;
    s = act(s, { type: "attach_card", cardId: "g", hostId: "u" });
    s = act(s, { type: "move_card", cardId: "u", zone: "play" });
    expect(s.cards.g).toMatchObject({ zone: "play", attachedTo: "u", rotation: 90 });
    expect(s.zoneOrder["p1:play"]).toContain("g");
    expect(() => act(s, { type: "move_card", cardId: "g", zone: "base" })).toThrow("Detach");
  });
  it("detaches gear in place when the host leaves and clears host counters", () => {
    let s = act(fixture(), { type: "attach_card", cardId: "g", hostId: "u" });
    s.cards.u!.counters = { buff: 1, damage: 2, empowered: 1, might_turn: 2 };
    s = act(s, { type: "move_card", cardId: "u", zone: "discard" });
    expect(s.cards.g).toMatchObject({ zone: "base", attachedTo: undefined });
    expect(s.cards.u!.counters).toEqual({});
  });
  it("rejects attaching units but can record cross-player attachments from effects", () => {
    expect(() => act(fixture(), { type: "attach_card", cardId: "u", hostId: "g" })).toThrow();
    let s = act(fixture(), { type: "attach_card", cardId: "g", hostId: "e" });
    s = reduceRiftboundClientMatchStateV1(s, {
      type: "move_card",
      cardId: "e",
      zone: "play",
      actorId: "p2",
      actionId: "enemy-move",
      at: 2,
    });
    expect(s.cards.g).toMatchObject({ attachedTo: "e", zone: "play", ownerId: "p1" });
    expect(s.zoneOrder["p1:play"]).toContain("g");
  });
  it("records a battlefield facedown card without publishing its identity", () => {
    let s = act(fixture(), { type: "move_card", cardId: "h", zone: "hand" });
    s = act(s, { type: "hide_card", cardId: "h", battlefield: "battlefieldTwo" });
    expect(s.cards.h).toMatchObject({
      zone: "battlefieldTwo",
      face: "down",
      hiddenAt: "battlefieldTwo",
    });
    expect(s.activity.at(-1)?.summary).not.toContain("Hidden spell");
    const revealed = act(s, { type: "set_face", cardId: "h", face: "up" });
    expect(revealed.cards.h!.hiddenAt).toBeUndefined();
    s = act(s, { type: "move_card", cardId: "h", zone: "discard" });
    expect(s.cards.h).toMatchObject({ face: "up", hiddenAt: undefined });
    expect(s.activity.at(-1)?.summary).toContain("Hidden spell");
  });
  it("clears damage separately from turn might, preserving Buff and Empowered", () => {
    let s = fixture();
    s.cards.u!.counters = { buff: 1, empowered: 1, damage: 3, might_turn: 2, might: 1 };
    s.cards.e!.counters = { damage: 1 };
    s = act(s, { type: "clear_markers", scope: "damage" });
    expect(s.cards.u!.counters).toEqual({ buff: 1, empowered: 1, might_turn: 2, might: 1 });
    s = act(s, { type: "clear_markers", scope: "turn" });
    expect(s.cards.u!.counters).toEqual({ buff: 1, empowered: 1, might: 1 });
    expect(s.cards.e!.counters.damage).toBe(1);
  });
  it("validates marker values and permits signed might adjustments", () => {
    for (const value of [NaN, Infinity, 0.5])
      expect(() =>
        act(fixture(), { type: "set_counter", cardId: "u", counter: "damage", value }),
      ).toThrow();
    expect(() =>
      act(fixture(), { type: "set_counter", cardId: "u", counter: "buff", value: 2 }),
    ).toThrow();
    expect(
      act(fixture(), { type: "set_counter", cardId: "u", counter: "might_turn", value: -2 }).cards
        .u!.counters.might_turn,
    ).toBe(-2);
  });
});
