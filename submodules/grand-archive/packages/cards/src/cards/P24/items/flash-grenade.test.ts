import { describe } from "vitest";
import { flashGrenade } from "./flash-grenade.ts";
import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
/** @covers isxy5lh23q-a1 */
describe("flashGrenade — Class Bonus entry draw", () => {
  proveOnEnterDraw({
    card: flashGrenade,
    abilityId: "isxy5lh23q-a1",
    cost: { kind: "memory", amount: 1 },
    destination: "hand",
    classBonus: true,
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { throneSentinel } from "../../MRC/allies/throne-sentinel.ts";

/** @covers isxy5lh23q-a2 */
for (const actor of ["p1", "p2"])
  for (const expired of [false, true])
    it(`${actor}: prevents three from each instance to own distant units, expired=${expired}`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(flashGrenade, false, "activation-discount"),
      );
      const mark = entryConditionResponse("flash-mark-distant", {
        kind: "sequence",
        effects: [
          {
            kind: "set-object-state",
            subject: { kind: "champion", player: "controller" },
            state: "distant",
            value: true,
          },
          {
            kind: "set-object-state",
            subject: {
              kind: "each",
              collection: { zones: ["field"], filter: { kind: "name", value: "Giant Tortoise" } },
            },
            state: "distant",
            value: true,
          },
        ],
      });
      const heroHit = entryConditionResponse("flash-hit-hero", {
        kind: "deal-damage",
        source: { kind: "source" },
        recipient: { kind: "champion", player: "controller" },
        amount: 4,
      });
      const ownHit = entryConditionResponse("flash-hit-own", {
        kind: "deal-damage",
        source: { kind: "source" },
        recipient: {
          kind: "each",
          collection: {
            zones: ["field"],
            player: "controller",
            filter: { kind: "name", value: "Giant Tortoise" },
          },
        },
        amount: 4,
      });
      const otherHit = entryConditionResponse("flash-hit-other", {
        kind: "deal-damage",
        source: { kind: "source" },
        recipient: {
          kind: "each",
          collection: {
            zones: ["field"],
            player: "opponent",
            filter: { kind: "name", value: "Giant Tortoise" },
          },
        },
        amount: 4,
      });
      const normalHit = entryConditionResponse("flash-hit-normal", {
        kind: "deal-damage",
        source: { kind: "source" },
        recipient: {
          kind: "each",
          collection: {
            zones: ["field"],
            player: "controller",
            filter: { kind: "name", value: "Throne Sentinel" },
          },
        },
        amount: 2,
      });
      const unavoidable = entryConditionResponse("flash-unavoidable", {
        kind: "deal-damage",
        source: { kind: "source" },
        recipient: { kind: "champion", player: "controller" },
        amount: 1,
        preventable: false,
      });
      const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
      const owner = {
        champion,
        zones: {
          field: [flashGrenade, giantTortoise, throneSentinel],
          hand: [mark, heroHit, heroHit, ownHit, ownHit, otherHit, normalHit, unavoidable],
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
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(flashGrenade),
        hero = p.card(champion),
        own = p.card(giantTortoise),
        opposing = q.card(giantTortoise),
        normal = p.card(throneSentinel);
      p.activateAbility(source, "isxy5lh23q-a2");
      expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      passEffectsStack(game);
      if (expired) advanceToMain(game, actor, game.state.turn.number);
      p.activate(mark);
      passEffectsStack(game);
      for (const unit of [hero, own, opposing])
        expect(game.state.objects[unit.objectId]!.states.has("distant")).toBe(true);
      p.activate(unavoidable);
      passEffectsStack(game);
      expect(game.markedDamage(hero.objectId)).toBe(1);
      p.activate(otherHit);
      passEffectsStack(game);
      expect(game.markedDamage(opposing.objectId)).toBe(4);
      p.activate(normalHit);
      passEffectsStack(game);
      expect(game.markedDamage(normal.objectId)).toBe(2);
      for (let n = 1; n <= 2; n++) {
        p.activate(p.cards(heroHit, { zone: "hand" })[0]!);
        passEffectsStack(game);
        expect(game.markedDamage(hero.objectId)).toBe(1 + (expired ? 4 : 1) * n);
        if (!expired) {
          p.activate(p.cards(ownHit, { zone: "hand" })[0]!);
          passEffectsStack(game);
          expect(game.markedDamage(own.objectId)).toBe(n);
        }
      }
    });
