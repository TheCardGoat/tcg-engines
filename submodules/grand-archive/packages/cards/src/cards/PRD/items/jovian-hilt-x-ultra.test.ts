import { describe } from "vitest";
import { jovianHiltXUltra } from "./jovian-hilt-x-ultra.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { proveIntrinsicLink } from "../../../testing/intrinsic-link.ts";

/** @covers sZTH5LanyW-a1 */
describe("Jovian Hilt X Ultra — Sword Weapon Link", () => {
  proveIntrinsicLink({
    card: jovianHiltXUltra,
    host: trainingSword,
    invalidHost: woodlandSquirrels,
  });
});

import { proveLinkedStats } from "../../../testing/linked-stats.ts";

/** @covers sZTH5LanyW-a3 */
describe("Linked stat bonus", () => {
  proveLinkedStats({ card: jovianHiltXUltra, host: "weapon", power: 2, life: 0 });
});

import { expect, it } from "vitest";
import { linkedEntryFixture } from "../../../testing/linked-entry-counters.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
/** @covers sZTH5LanyW-a2 */
describe("Jovian Hilt X Ultra — separate host and attachment counters", () => {
  for (const actor of ["p1", "p2"])
    for (const opposing of [false, true])
      for (const initial of [0, 1, 2])
        it(`${actor}: initial=${initial}, opposing sword=${opposing}`, () => {
          const { game, p, source, host, other } = linkedEntryFixture(
            jovianHiltXUltra,
            actor,
            opposing,
            initial,
          );
          expect(p.zone("memory")).toHaveLength(0);
          expect(game.state.objects[host.objectId]?.counters.durability).toBe(2);
          const copy = restoreImbuedEntry(game);
          for (const current of [game, copy]) {
            passEffectsStack(current);
            expect(current.state.objects[host.objectId]?.counters.durability).toBe(3);
            expect(current.state.objects[host.objectId]?.counters.static ?? 0).toBe(initial);
            expect(current.state.objects[source.objectId]?.counters.static ?? 0).toBe(
              initial ? 2 : 0,
            );
            expect(current.state.objects[source.objectId]?.counters.durability ?? 0).toBe(0);
            expect(current.state.objects[other.objectId]?.counters.durability).toBe(2);
            expect(current.state.objects[other.objectId]?.counters.static ?? 0).toBe(0);
          }
          expect(copy.state).toEqual(game.state);
        });
  for (const [initial, operation, expected] of [
    [0, "add", 2],
    [1, "remove", 0],
  ] as const)
    it(`checks host static counters after a response can ${operation} them`, () => {
      const { game, source, host, modify } = linkedEntryFixture(
        jovianHiltXUltra,
        "p1",
        false,
        initial,
      );
      modify(operation, 1);
      passEffectsStack(game);
      expect(game.state.objects[host.objectId]?.counters.durability).toBe(3);
      expect(game.state.objects[source.objectId]?.counters.static ?? 0).toBe(expected);
    });
  it("does not modify a banished sword or its sacrificed attachment", () => {
    const { game, source, host, banish } = linkedEntryFixture(jovianHiltXUltra, "p1", false, 1);
    banish(host.objectId);
    passEffectsStack(game);
    expect(game.state.objects[host.objectId]?.zone).toBe("banishment");
    expect(game.state.objects[host.objectId]?.counters.durability ?? 0).toBe(0);
    expect(game.state.objects[source.objectId]?.zone).not.toBe("field");
    expect(game.state.objects[source.objectId]?.counters.static ?? 0).toBe(0);
  });
});

it("uses the departed attachment's last-known link when its trigger resolves", () => {
  const { game, p, source, host, banish } = linkedEntryFixture(jovianHiltXUltra, "p1", false, 2);
  banish(source.objectId);
  const memoryBefore = p.zone("memory").length;
  const copy = restoreImbuedEntry(game);
  for (const current of [game, copy]) {
    passEffectsStack(current);
    expect(current.state.objects[host.objectId]?.counters.static).toBe(2);
    expect(current.state.objects[host.objectId]?.counters.durability).toBe(3);
    expect(current.state.objects[source.objectId]?.counters.static ?? 0).toBe(0);
    expect(current.player(p.id).zone("memory")).toHaveLength(memoryBefore);
    expect(current.state.stack).toHaveLength(0);
  }
  expect(copy.state).toEqual(game.state);
});

it("counts counters on the host, never counters on the attachment", () => {
  const { game, p, source, host, modify } = linkedEntryFixture(jovianHiltXUltra);
  modify("add", 4, source.objectId);
  passEffectsStack(game);
  expect(game.state.objects[source.objectId]?.counters.static).toBe(4);
  expect(game.state.objects[host.objectId]?.counters.static ?? 0).toBe(0);
  expect(p.zone("memory")).toHaveLength(0);
});
it("negating its entry trigger leaves the link but adds no counters or draw", () => {
  const { game, p, source, host, negate } = linkedEntryFixture(jovianHiltXUltra, "p1", false, 2);
  negate();
  passEffectsStack(game);
  expect(game.state.objects[source.objectId]?.hostId).toBe(host.objectId);
  expect(game.state.objects[host.objectId]?.counters.static).toBe(2);
  expect(game.state.objects[host.objectId]?.counters.durability).toBe(2);
  expect(game.state.objects[source.objectId]?.counters.static ?? 0).toBe(0);
  expect(p.zone("memory")).toHaveLength(0);
  expect(game.state.stack).toHaveLength(0);
});
