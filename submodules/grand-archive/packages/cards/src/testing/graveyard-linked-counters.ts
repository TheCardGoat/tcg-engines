import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "./class-bonus-test-champion.ts";
import { restoreImbuedEntry } from "./imbued-entry.ts";
import { advanceToMain, passEffectsStack } from "./decisions.ts";
import { fulguriteCoordinator } from "../cards/PRD/allies/fulgurite-coordinator.ts";
import { ionizerXUltra } from "../cards/PRD/items/ionizer-x-ultra.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";

import { cooktechApron } from "../cards/PRD/items/cooktech-apron.ts";

export function proveGraveyardLinkedCounters(
  card: GrandArchiveCard<GrandArchiveAbilityDefinition, "card">,
  abilityId: `${string}-a${number}`,
  requireClass: boolean,
  requireElement: boolean,
) {
  for (const actor of ["p1", "p2"])
    for (const classBonus of [false, true])
      for (const elementBonus of [false, true])
        for (const links of [0, 1, 2])
          it(`${actor}: graveyard counter class=${classBonus}, element=${elementBonus}, links=${links}`, () => {
            const base = createClassBonusTestChampion(card, classBonus, "activation-discount");
            const champion = enableAllTestElements({
              ...base,
              layout: {
                kind: "single-faced",
                face: {
                  ...requireSingleFace(base),
                  elements: [elementBonus ? "ARCANE" : "WIND"],
                },
              },
            });
            const owner = {
              champion,
              zones: {
                graveyard: [card],
                field: [fulguriteCoordinator, woodlandSquirrels],
                hand: [
                  card,
                  ...Array.from({ length: links }, () => ionizerXUltra),
                  ...Array.from({ length: 6 }, () => woodlandSquirrels),
                ],
                "main-deck": [woodlandSquirrels, woodlandSquirrels],
              },
            };
            const foe = { champion, zones: { field: [fulguriteCoordinator] } };
            let game = GrandArchiveTestEngine.startFixture({
              firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
              playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
              playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
            });
            const p = game.player(actor),
              q = game.player(actor === "p1" ? "p2" : "p1");
            const target = p.card(fulguriteCoordinator, { zone: "field" }).objectId;
            const source = p.card(card, { zone: "graveyard" });
            const pay = (n: number) =>
              game
                .player(actor)
                .cards(woodlandSquirrels, { zone: "hand" })
                .slice(0, n)
                .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
            const attached = p.cards(ionizerXUltra, { zone: "hand" });
            for (const card of attached) {
              p.activate(card, {
                reservePayment: pay(1),
                targets: { "intrinsic-link-target": [target] },
              });
              passEffectsStack(game);
              expect(game.state.objects[card.objectId]?.hostId).toBe(target);
            }
            const activate = (ids: (typeof target)[], n = 1) =>
              game.player(actor).activateAbility(source, abilityId, {
                reservePayment: pay(n),
                targets: { "target-1": ids },
              });
            const before = structuredClone(game.state);
            if ((requireClass && !classBonus) || (requireElement && !elementBonus)) {
              expect(() => activate([target])).toThrow();
              expect(game.state).toEqual(before);
              return;
            }
            for (const ids of [
              [],
              [q.card(fulguriteCoordinator, { zone: "field" }).objectId],
              [p.card(woodlandSquirrels, { zone: "field" }).objectId],
              [source.objectId],
              [target, target],
            ]) {
              expect(() => activate(ids)).toThrow();
              expect(game.state).toEqual(before);
            }
            for (const n of [0, 2]) {
              expect(() => activate([target], n)).toThrow();
              expect(game.state).toEqual(before);
            }
            expect(() =>
              p.activateAbility(p.card(card, { zone: "hand" }), abilityId, {
                reservePayment: pay(1),
                targets: { "target-1": [target] },
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
            const memory = game.state.zones[p.id].memory.length;
            activate([target]);
            expect(game.state.zones[p.id].memory).toHaveLength(memory + 1);
            expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
            expect(game.state.objects[target]?.counters.static ?? 0).toBe(links * 2);
            game = restoreImbuedEntry(game);
            passEffectsStack(game);
            for (let snapshot = 0; snapshot < 2; snapshot++) {
              expect(game.state.objects[target]?.counters.static).toBe(links * 2 + 1);
              for (const card of attached)
                expect(game.state.objects[card.objectId]?.counters.static).toBe(1);
              expect(
                game.state.objects[q.card(fulguriteCoordinator, { zone: "field" }).objectId]
                  ?.counters.static ?? 0,
              ).toBe(0);
              expect(game.state.stack).toHaveLength(0);
              game = restoreImbuedEntry(game);
            }
          });

  for (const actor of ["p1", "p2"])
    it(`${actor}: linked counters include non-arcane opposing attachments only on the chosen host`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(card, true, "activation-discount"),
      );
      const zones = {
        field: [fulguriteCoordinator],
        hand: [cooktechApron, cooktechApron, ...Array.from({ length: 6 }, () => woodlandSquirrels)],
        "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
      };
      const own = { champion, zones: { ...zones, graveyard: [card] } };
      const foe = { champion, zones };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerTwo" : "playerOne",
        playerOne: { id: "p1", ...(actor === "p1" ? own : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? own : foe) },
      });
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const target = p.card(fulguriteCoordinator, { zone: "field" }).objectId;
      const other = q.card(fulguriteCoordinator, { zone: "field" }).objectId;
      const pay = (player: typeof p, n: number) =>
        player
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      const foreignLinks = q.cards(cooktechApron, { zone: "hand" });
      for (const [index, attachment] of foreignLinks.entries()) {
        q.activate(attachment, {
          reservePayment: pay(q, 2),
          targets: { "intrinsic-link-target": [index === 0 ? target : other] },
        });
        passEffectsStack(game);
      }
      advanceToMain(game, p.id);
      const ownLink = p.cards(cooktechApron, { zone: "hand" })[0]!;
      p.activate(ownLink, {
        reservePayment: pay(p, 2),
        targets: { "intrinsic-link-target": [target] },
      });
      passEffectsStack(game);
      expect(game.state.objects[foreignLinks[0]!.objectId]?.hostId).toBe(target);
      expect(game.state.objects[ownLink.objectId]?.hostId).toBe(target);
      p.activateAbility(p.card(card, { zone: "graveyard" }), abilityId, {
        reservePayment: pay(p, 1),
        targets: { "target-1": [target] },
      });
      game = restoreImbuedEntry(game);
      passEffectsStack(game);
      for (const id of [target, foreignLinks[0]!.objectId, ownLink.objectId])
        expect(game.state.objects[id]?.counters.static).toBe(1);
      for (const id of [other, foreignLinks[1]!.objectId])
        expect(game.state.objects[id]?.counters.static ?? 0).toBe(0);
      expect(game.state.stack).toHaveLength(0);
    });
}
