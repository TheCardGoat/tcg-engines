import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cellwardenDroid } from "./cellwarden-droid.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import { deepSeaFractal } from "../../FTC/phantasias/deep-sea-fractal.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers EB5sNiPNvA-a1 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const water of [0, 1, 4, 5, 6])
      it(`${actor}: class=${bonus}, own graveyard water=${water}`, () => {
        const champion = createClassBonusTestChampion(
          cellwardenDroid,
          bonus,
          "activation-discount",
        );
        const owner = {
          champion,
          zones: {
            field: [cellwardenDroid, powercell, deepSeaFractal],
            graveyard: [
              ...Array.from({ length: water }, () => deepSeaFractal),
              ...Array.from({ length: 6 }, () => woodlandSquirrels),
            ],
            hand: Array.from({ length: 12 }, () => woodlandSquirrels),
            "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
          },
        };
        const foe = {
          champion,
          zones: {
            field: [powercell],
            graveyard: Array.from({ length: 6 }, () => deepSeaFractal),
            "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
          },
        };
        let game = GrandArchiveTestEngine.startFixture({
          definitions: [powercell],
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        const source = p.card(cellwardenDroid),
          existing = p.card(powercell);
        const cost = Math.max(0, 5 - water);
        const payment = (n: number) =>
          game
            .player(actor)
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const activate = (n: number) =>
          game
            .player(actor)
            .activateAbility(source, "EB5sNiPNvA-a1", { reservePayment: payment(n) });
        const before = structuredClone(game.state);
        if (!bonus) {
          expect(() => activate(cost)).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        for (const n of cost ? [cost - 1, cost + 1] : [1]) {
          expect(() => activate(n)).toThrow();
          expect(game.state).toEqual(before);
        }
        activate(cost);
        expect(game.state.zones[p.id].memory).toHaveLength(cost);
        expect(game.state.objects[source.objectId]?.states.has("rested")).toBe(true);
        expect(p.cards(powercell, { zone: "field" })).toHaveLength(1);
        const paid = structuredClone(game.state);
        expect(() => activate(cost)).toThrow();
        expect(game.state).toEqual(paid);
        game = restoreImbuedEntry(game);
        passEffectsStack(game);
        const created = game
          .player(actor)
          .cards(powercell, { zone: "field" })
          .filter((c) => c.objectId !== existing.objectId);
        expect(created).toHaveLength(1);
        const token = created[0]!;
        expect(game.state.objects[token.objectId]?.states.has("rested")).toBe(true);
        expect(game.state.objects[token.objectId]?.controllerId).toBe(p.id);
        expect(game.state.objects[existing.objectId]?.states.has("rested")).toBe(false);
        expect(game.player(q.id).cards(powercell, { zone: "field" })).toHaveLength(1);
        const resolved = structuredClone(game.state);
        expect(() => activate(cost)).toThrow();
        expect(game.state).toEqual(resolved);
        game = restoreImbuedEntry(game);
        advanceToMain(game, q.id);
        expect(game.state.objects[token.objectId]?.states.has("rested")).toBe(true);
        advanceToMain(game, p.id, game.state.turn.number);
        expect(game.state.objects[token.objectId]?.states.has("rested")).toBe(false);
        expect(game.state.objects[source.objectId]?.states.has("rested")).toBe(false);
        activate(cost);
        passEffectsStack(game);
        expect(game.player(actor).cards(powercell, { zone: "field" })).toHaveLength(3);
        expect(game.state.objects[source.objectId]?.zone).toBe("field");
      });
