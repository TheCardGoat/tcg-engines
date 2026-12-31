import { describe } from "vitest";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { potionOfHealing } from "../../ALC/items/potion-of-healing.ts";

import { proveIntrinsicLink } from "../../../testing/intrinsic-link.ts";
import { stridetechW } from "./stridetech-w.ts";

/** @covers rdI48Qb5mP-a1 */
describe("StrideTech W — Link", () => {
  proveIntrinsicLink({
    card: stridetechW,
    host: woodlandSquirrels,
    invalidHost: potionOfHealing,
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";

/** @covers rdI48Qb5mP-a2 @covers rdI48Qb5mP-a3 */
for (const actor of ["p1", "p2"])
  for (const own of [false, true])
    it(`${actor}: link to ${own ? "own" : "opposing"} ally, draw conditionally, then return it to its owner's memory`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(stridetechW, false, "activation-discount"),
      );
      const deck = Array.from({ length: 4 }, () => woodlandSquirrels);
      const owner = {
        champion,
        zones: {
          field: [giantTortoise],
          hand: [stridetechW, ...Array.from({ length: 4 }, () => woodlandSquirrels)],
          "main-deck": deck,
        },
      };
      const foe = { champion, zones: { field: [giantTortoise], "main-deck": deck } };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const source = p.card(stridetechW),
        host = (own ? p : q).card(giantTortoise),
        untouched = (own ? q : p).card(giantTortoise),
        top = p.zone("main-deck")[0]!;
      const pay = (n: number) =>
        game
          .player(actor)
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      p.activate(source, {
        reservePayment: pay(2),
        targets: { "intrinsic-link-target": [host.objectId] },
      });
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]!.hostId).toBe(host.objectId);
      expect(game.state.objects[top.objectId]!.zone).toBe(own ? "memory" : "main-deck");
      const before = structuredClone(game.state);
      expect(() => p.activateAbility(source, "rdI48Qb5mP-a3", { reservePayment: [] })).toThrow();
      expect(game.state).toEqual(before);
      p.activateAbility(source, "rdI48Qb5mP-a3", { reservePayment: pay(1) });
      expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
      expect(game.state.objects[host.objectId]!.zone).toBe("field");
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      passEffectsStack(game);
      expect(game.state.objects[host.objectId]!.zone).toBe("memory");
      expect((own ? p : q).zone("memory").map((c) => c.objectId)).toContain(host.objectId);
      expect(game.state.objects[untouched.objectId]!.zone).toBe("field");
    });

import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";

for (const actor of ["p1", "p2"])
  it(`${actor}: an ally that leaves and reenters is not the linked object`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(stridetechW, false, "activation-discount"),
    );
    const bounce = entryConditionResponse("stride-host-reentry", {
      kind: "sequence",
      effects: [
        {
          kind: "move",
          subject: {
            kind: "each",
            collection: { zones: ["field"], filter: { kind: "name", value: "Giant Tortoise" } },
          },
          destination: { zone: "hand" },
        },
        {
          kind: "move",
          subject: {
            kind: "each",
            collection: { zones: ["hand"], filter: { kind: "name", value: "Giant Tortoise" } },
          },
          destination: { zone: "field" },
        },
      ],
    });
    const owner = {
      champion,
      zones: {
        field: [giantTortoise],
        hand: [stridetechW, ...Array.from({ length: 3 }, () => woodlandSquirrels)],
        "main-deck": [woodlandSquirrels],
      },
    };
    const foe = { champion, zones: { hand: [bounce], "main-deck": [woodlandSquirrels] } };
    let game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    let p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1");
    const source = p.card(stridetechW),
      host = p.card(giantTortoise),
      pay = (n: number) =>
        game
          .player(actor)
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
    p.activate(source, {
      reservePayment: pay(2),
      targets: { "intrinsic-link-target": [host.objectId] },
    });
    passEffectsStack(game);
    p.activateAbility(source, "rdI48Qb5mP-a3", { reservePayment: pay(1) });
    p.pass();
    q.activate(bounce);
    passEffectsStack(game);
    game = restoreImbuedEntry(game);
    p = game.player(actor);
    q = game.player(q.id);
    passEffectsStack(game);
    expect(game.state.objects[host.objectId]!.zone).toBe("field");
    expect(p.zone("memory").map((c) => c.objectId)).not.toContain(host.objectId);
  });
