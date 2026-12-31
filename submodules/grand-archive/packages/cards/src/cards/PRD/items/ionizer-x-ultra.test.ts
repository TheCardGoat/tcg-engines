import { describe } from "vitest";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

import { proveIntrinsicLink } from "../../../testing/intrinsic-link.ts";
import { ionizerXUltra } from "./ionizer-x-ultra.ts";

/** @covers 1Hb6HXKXzG-a1 */
describe("Ionizer X Ultra — Link", () => {
  proveIntrinsicLink({
    card: ionizerXUltra,
    host: woodlandSquirrels,
    invalidHost: "champion",
  });
});

import { expect, it } from "vitest";
import { linkedEntryFixture } from "../../../testing/linked-entry-counters.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
/** @covers 1Hb6HXKXzG-a2 */
describe("Ionizer X Ultra — host static counters and memory threshold", () => {
  for (const actor of ["p1", "p2"])
    for (const opposing of [false, true])
      for (const initial of [0, 1, 2, 3, 4])
        it(`${actor}: initial=${initial}, opposing host=${opposing}`, () => {
          const { game, p, q, source, host, other } = linkedEntryFixture(
            ionizerXUltra,
            actor,
            opposing,
            initial,
          );
          expect(game.state.objects[host.objectId]?.counters.static ?? 0).toBe(initial);
          expect(p.zone("memory")).toHaveLength(1);
          const copy = restoreImbuedEntry(game);
          for (const current of [game, copy]) {
            passEffectsStack(current);
            expect(current.state.objects[host.objectId]?.counters.static).toBe(initial + 2);
            expect(current.state.objects[source.objectId]?.counters.static ?? 0).toBe(0);
            expect(current.state.objects[other.objectId]?.counters.static ?? 0).toBe(0);
            expect(current.player(p.id).zone("memory")).toHaveLength(initial >= 2 ? 2 : 1);
            expect(current.player(q.id).zone("memory")).toHaveLength(0);
          }
          expect(copy.state).toEqual(game.state);
        });
  for (const [initial, operation, amount, expected] of [
    [0, "add", 2, 4],
    [2, "remove", 1, 3],
  ] as const)
    it(`checks counters at resolution after ${operation}`, () => {
      const { game, p, host, modify } = linkedEntryFixture(ionizerXUltra, "p1", false, initial);
      modify(operation, amount);
      expect(game.state.stack).toHaveLength(1);
      passEffectsStack(game);
      expect(game.state.objects[host.objectId]?.counters.static).toBe(expected);
      expect(p.zone("memory")).toHaveLength(expected >= 4 ? 2 : 1);
    });
  it("two real Ionizers accumulate on one host and only the second draws", () => {
    const { game, p, host } = linkedEntryFixture(ionizerXUltra);
    passEffectsStack(game);
    expect(p.zone("memory")).toHaveLength(1);
    p.activate(p.cards(ionizerXUltra, { zone: "hand" })[0]!, {
      targets: { "intrinsic-link-target": [host.objectId] },
      reservePayment: [
        { kind: "card", cardId: p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId },
      ],
    });
    resolveEntryTop(game);
    expect(p.zone("memory")).toHaveLength(2);
    expect(game.state.objects[host.objectId]?.counters.static).toBe(2);
    passEffectsStack(game);
    expect(p.zone("memory")).toHaveLength(3);
    expect(game.state.objects[host.objectId]?.counters.static).toBe(4);
  });
  it("does not put counters on a departed host or draw after its link breaks", () => {
    const { game, p, source, host, banish } = linkedEntryFixture(ionizerXUltra, "p1", false, 2);
    banish(host.objectId);
    expect(game.state.objects[host.objectId]?.zone).toBe("banishment");
    expect(game.state.objects[source.objectId]?.zone).toBe("graveyard");
    passEffectsStack(game);
    expect(game.state.objects[host.objectId]?.counters.static ?? 0).toBe(0);
    expect(p.zone("memory")).toHaveLength(1);
  });
});

it("uses the departed attachment's last-known link when its trigger resolves", () => {
  const { game, p, source, host, banish } = linkedEntryFixture(ionizerXUltra, "p1", false, 2);
  banish(source.objectId);
  const memoryBefore = p.zone("memory").length;
  const copy = restoreImbuedEntry(game);
  for (const current of [game, copy]) {
    passEffectsStack(current);
    expect(current.state.objects[host.objectId]?.counters.static).toBe(4);
    expect(current.state.objects[host.objectId]?.counters.durability).toBe(2);
    expect(current.state.objects[source.objectId]?.counters.static ?? 0).toBe(0);
    expect(current.player(p.id).zone("memory")).toHaveLength(memoryBefore + 1);
    expect(current.state.stack).toHaveLength(0);
  }
  expect(copy.state).toEqual(game.state);
});

it("counts counters on the host, never counters on the attachment", () => {
  const { game, p, source, host, modify } = linkedEntryFixture(ionizerXUltra);
  modify("add", 4, source.objectId);
  passEffectsStack(game);
  expect(game.state.objects[source.objectId]?.counters.static).toBe(4);
  expect(game.state.objects[host.objectId]?.counters.static ?? 0).toBe(2);
  expect(p.zone("memory")).toHaveLength(1);
});
it("negating its entry trigger leaves the link but adds no counters or draw", () => {
  const { game, p, source, host, negate } = linkedEntryFixture(ionizerXUltra, "p1", false, 2);
  negate();
  passEffectsStack(game);
  expect(game.state.objects[source.objectId]?.hostId).toBe(host.objectId);
  expect(game.state.objects[host.objectId]?.counters.static).toBe(2);
  expect(game.state.objects[host.objectId]?.counters.durability).toBe(2);
  expect(game.state.objects[source.objectId]?.counters.static ?? 0).toBe(0);
  expect(p.zone("memory")).toHaveLength(1);
  expect(game.state.stack).toHaveLength(0);
});

import { reclaim } from "../../DOA/actions/reclaim.ts";
it("a real Reclaim removes the ally host before Ionizer's trigger resolves", () => {
  const { game, p, source, host } = linkedEntryFixture(
    ionizerXUltra,
    "p1",
    false,
    2,
    woodlandSquirrels,
  );
  p.activate(reclaim, {
    targets: { "target-1": [host.objectId] },
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, 2)
      .map((ref) => ({ kind: "card", cardId: ref.objectId })),
  });
  resolveEntryTop(game);
  expect(game.state.objects[host.objectId]?.zone).toBe("hand");
  expect(game.state.objects[source.objectId]?.zone).toBe("graveyard");
  const copy = restoreImbuedEntry(game);
  for (const current of [game, copy]) {
    passEffectsStack(current);
    expect(current.state.objects[host.objectId]?.counters.static ?? 0).toBe(0);
    expect(current.player(p.id).zone("memory")).toHaveLength(3);
    expect(current.state.stack).toHaveLength(0);
  }
  expect(copy.state).toEqual(game.state);
});
