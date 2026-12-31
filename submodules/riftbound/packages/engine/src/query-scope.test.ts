import { triggeredAbilities } from "./abilities.ts";
import { expect, it } from "vitest";
import {
  keyword,
  might,
  passiveMightReductions,
  rulesTextInstances,
  withQueryIndex,
} from "./queries.ts";
import { RiftboundTestEngine } from "./test-engine.ts";

it("releases a shared snapshot index before the next board mutation", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-219-298" }, { cardId: "sfd-009-221" }] },
  });
  const state = game.state;
  const unit = state.cards[game.id("p1", "ogn-219-298")];
  const gear = state.cards[game.id("p1", "sfd-009-221")];
  gear.attachedTo = { id: unit.id, version: unit.version, turn: state.turn };
  const snapshot = () =>
    withQueryIndex(state, () => ({
      assault: keyword(state, unit, "assault"),
      might: might(state, unit),
    }));
  expect(snapshot().assault).toBe(2);
  gear.zone = "trash";
  expect(snapshot()).toEqual({ assault: 0, might: might(state, unit) });
  gear.zone = "board";
  expect(snapshot().assault).toBe(2);
});

it("reads changed attachments and incarnations on the same mutable snapshot", () => {
  // This tests query lifetime, not Equip legality (covered by equipment tests).
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-219-298" }, { cardId: "sfd-009-221" }] },
  });
  const state = game.state;
  const unit = state.cards[game.id("p1", "ogn-219-298")];
  const gear = state.cards[game.id("p1", "sfd-009-221")];
  expect(keyword(state, unit, "assault")).toBe(0);
  gear.attachedTo = { id: unit.id, version: unit.version, turn: state.turn };
  expect(keyword(state, unit, "assault")).toBe(2);
  gear.zone = "trash";
  expect(keyword(state, unit, "assault")).toBe(0);
  gear.zone = "board";
  unit.version++;
  expect(keyword(state, unit, "assault")).toBe(0);
  gear.attachedTo.version = unit.version;
  expect(keyword(state, unit, "assault")).toBe(2);
});

it("discards a read index when a calculation throws", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-219-298" }, { cardId: "sfd-009-221" }] },
  });
  const state = game.state;
  const unit = state.cards[game.id("p1", "ogn-219-298")];
  const gear = state.cards[game.id("p1", "sfd-009-221")];
  gear.attachedTo = { id: unit.id, version: unit.version, turn: state.turn };
  gear.copiedText = { cardId: "invalid-query-test-card", instance: 1 };
  expect(() => might(state, unit)).toThrow();
  gear.copiedText = undefined;
  gear.zone = "trash";
  expect(keyword(state, unit, "assault")).toBe(0);
});

it("releases the trigger collection index before an attachment leaves or changes incarnation", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-219-298" }, { cardId: "unl-096-219" }] },
  });
  // Query-lifetime fixture; native Equip and departure behavior have separate coverage.
  const state = game.state;
  const unit = state.cards[game.id("p1", "ogn-219-298")];
  const gear = state.cards[game.id("p1", "unl-096-219")];
  const hasHunt = () => triggeredAbilities(state, unit).some((option) => option.id === "hunt");
  expect(hasHunt()).toBe(false);
  gear.attachedTo = { id: unit.id, version: unit.version, turn: state.turn };
  expect(hasHunt()).toBe(true);
  gear.zone = "trash";
  expect(hasHunt()).toBe(false);
  gear.zone = "board";
  unit.version++;
  expect(hasHunt()).toBe(false);
  gear.attachedTo.version = unit.version;
  expect(hasHunt()).toBe(true);
  gear.copiedText = { cardId: "invalid-query-test-card", instance: 1 };
  expect(hasHunt).toThrow();
  gear.copiedText = undefined;
  gear.zone = "trash";
  expect(hasHunt()).toBe(false);
});

it("refreshes copied rules text after leaving each read-only query scope", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-219-298" }, { cardId: "sfd-009-221" }] },
  });
  const state = game.state,
    unit = state.cards[game.id("p1", "ogn-219-298")],
    gear = state.cards[game.id("p1", "sfd-009-221")];
  gear.attachedTo = { id: unit.id, version: unit.version, turn: state.turn };
  gear.copiedText = { cardId: unit.cardId, instance: 1 };
  const read = () =>
    withQueryIndex(state, () => {
      const first = rulesTextInstances(state, unit),
        expected = structuredClone(first);
      first.pop();
      expect(rulesTextInstances(state, unit)).toEqual(expected);
      return expected;
    });
  expect(read()).toHaveLength(2);
  gear.zone = "trash";
  expect(read()).toHaveLength(1);
  gear.zone = "board";
  gear.copiedText = { cardId: unit.cardId, instance: 2 };
  expect(read()[1].timestamp).toBe(2);
  unit.version++;
  expect(read()).toHaveLength(1);
});

it("shares Might arithmetic with reduction reads only within the current scope", () => {
  // Query-lifetime fixture; native reduction events are covered by might-reductions.
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-219-298" }] },
    p2: { board: [{ cardId: "ogn-079-298" }] },
  });
  const state = game.state;
  const unit = state.cards[game.id("p1", "ogn-219-298")];
  const enemy = state.cards[game.id("p2", "ogn-079-298")];
  enemy.location = unit.location;
  unit.stunned = true;
  const read = () =>
    withQueryIndex(state, () => {
      const value = might(state, unit);
      const reductions = passiveMightReductions(state, unit);
      const expected = reductions.map((reduction) => ({ ...reduction }));
      if (reductions[0]) reductions[0].amount = 999;
      reductions.pop();
      expect(passiveMightReductions(state, unit)).toEqual(expected);
      expect(might(state, unit)).toBe(value);
      return { value, reductions: expected };
    });
  expect(read()).toMatchObject({ value: 1, reductions: [{ amount: 3 }] });
  unit.stunned = false;
  expect(read()).toEqual({ value: 4, reductions: [] });
  unit.stunned = true;
  expect(read().value).toBe(1);
  enemy.zone = "trash";
  expect(read()).toEqual({ value: 4, reductions: [] });
});
