import { describe } from "vitest";

import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { channeltechCharmS } from "./channeltech-charm-s.ts";

/** @covers rR2j9dQRDH-a1 */
describe("ChannelTech Charm S — entry draw", () => {
  proveOnEnterDraw({
    card: channeltechCharmS,
    abilityId: "rR2j9dQRDH-a1",
    cost: { kind: "reserve", amount: 2 },
    destination: "memory",
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { fireball } from "../../DOA/actions/fireball.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers rR2j9dQRDH-a2 */
for (const actor of ["p1", "p2"])
  for (const cls of ["CLERIC", "MAGE", "SPIRIT"] as const)
    for (const uses of [1, 2])
      for (const expired of [false, true])
        it(`${actor}: ${cls}, sacrifices=${uses}, expired=${expired}`, () => {
          const base = enableAllTestElements(
            createClassBonusTestChampion(channeltechCharmS, true, "activation-discount"),
          );
          const face = requireSingleFace(base);
          const champion: typeof base = {
            ...base,
            layout: {
              kind: "single-faced",
              face: { ...face, typeLine: { ...face.typeLine, classes: [cls], subtypes: [cls] } },
            },
          };
          const owner = {
            champion,
            zones: {
              field: [channeltechCharmS, channeltechCharmS],
              hand: [
                channeltechCharmS,
                fireball,
                fireball,
                ...Array.from({ length: 10 }, () => woodlandSquirrels),
              ],
              "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
            },
          };
          const foe = {
            champion,
            zones: {
              hand: [fireball, ...Array.from({ length: 4 }, () => woodlandSquirrels)],
              "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
            },
          };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const sources = p.cards(channeltechCharmS, { zone: "field" });
          const before = structuredClone(game.state);
          expect(() =>
            p.activateAbility(p.card(channeltechCharmS, { zone: "hand" }), "rR2j9dQRDH-a2"),
          ).toThrow();
          expect(game.state).toEqual(before);
          if (cls === "SPIRIT") {
            expect(() => p.activateAbility(sources[0]!, "rR2j9dQRDH-a2")).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          for (const source of sources.slice(0, uses)) {
            game.player(actor).activateAbility(source, "rR2j9dQRDH-a2");
            expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
            const paid = structuredClone(game.state);
            expect(() => game.player(actor).activateAbility(source, "rR2j9dQRDH-a2")).toThrow();
            expect(game.state).toEqual(paid);
          }
          expect(game.state.players[p.id]!.states.empower ?? 0).toBe(0);
          game = restoreImbuedEntry(game);
          passEffectsStack(game);
          expect(game.state.players[p.id]!.states.empower).toBe(uses * 2);
          game
            .player(actor)
            .activate(game.player(actor).cards(woodlandSquirrels, { zone: "hand" })[0]!, {
              reservePayment: [],
            });
          passEffectsStack(game);
          expect(game.state.players[p.id]!.states.empower).toBe(uses * 2);
          game.player(actor).pass();
          game.player(q.id).activate(fireball, {
            reservePayment: game
              .player(q.id)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, cls === "MAGE" ? 2 : 4)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
            targets: { "target-1": [p.card(champion).objectId] },
          });
          passEffectsStack(game);
          expect(game.markedDamage(p.card(champion).objectId)).toBe(1);
          expect(game.state.players[p.id]!.states.empower).toBe(uses * 2);
          if (expired) advanceToMain(game, p.id, game.state.turn.number);
          let damage = 0;
          for (let n = 0; n < 2; n++) {
            game = restoreImbuedEntry(game);
            const player = game.player(actor),
              spell = player.cards(fireball, { zone: "hand" })[0]!;
            player.activate(spell, {
              reservePayment: player
                .cards(woodlandSquirrels, { zone: "hand" })
                .slice(0, cls === "MAGE" ? 2 : 4)
                .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
              targets: { "target-1": [q.card(champion).objectId] },
            });
            expect(
              game.state.stack
                .find((e) => e.sourceId === spell.objectId)
                ?.activationStates.includes("empowered"),
            ).toBe(n === 0 && !expired);
            game = restoreImbuedEntry(game);
            passEffectsStack(game);
            damage += 1 + (n === 0 && !expired ? uses * 2 : 0);
            expect(game.markedDamage(q.card(champion).objectId)).toBe(damage);
          }
          expect(game.player(actor).cards(channeltechCharmS, { zone: "graveyard" })).toHaveLength(
            uses,
          );
          expect(game.state.stack).toHaveLength(0);
        });
