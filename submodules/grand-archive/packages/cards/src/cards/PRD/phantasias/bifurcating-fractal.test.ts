import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { bifurcatingFractal } from "./bifurcating-fractal.ts";
import { coreFractal } from "../tokens/core-fractal.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { reposition } from "../../ALC/actions/reposition.ts";
import {
  createClassBonusTestChampion,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers MiIBTi1hju-a2 */
for (const actor of ["p1", "p2"])
  for (const championClass of ["CLERIC", "MAGE", "SPIRIT"] as const)
    for (const rested of [false, true])
      for (const mixedPayment of [false, true])
        it(`${actor}: class=${championClass}, rested=${rested}, mixed payment=${mixedPayment}`, () => {
          const base = createClassBonusTestChampion(
            bifurcatingFractal,
            true,
            "activation-discount",
          );
          const face = requireSingleFace(base);
          const champion: typeof base = {
            ...base,
            layout: {
              kind: "single-faced" as const,
              face: {
                ...face,
                typeLine: { ...face.typeLine, classes: [championClass], subtypes: [championClass] },
              },
            },
          };
          const owner = {
            champion,
            zones: {
              field: [bifurcatingFractal, bifurcatingFractal],
              hand: [reposition, reposition, ...Array.from({ length: 6 }, () => woodlandSquirrels)],
              "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
            },
          };
          const foe = {
            champion,
            zones: {
              field: [bifurcatingFractal],
              "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
            },
          };
          let game = GrandArchiveTestEngine.startFixture({
            definitions: [coreFractal],
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const [source, support] = p.cards(bifurcatingFractal, { zone: "field" });
          if (!source || !support) throw Error("Missing fixture fractals");
          const pay = (n: number) =>
            p
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, n)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          if (rested) {
            p.activate(p.cards(reposition)[0]!, {
              reservePayment: [{ kind: "reservable", objectId: source.objectId }],
              targets: { "target-1": [p.card(champion).objectId] },
            });
            passEffectsStack(game);
          }
          const before = structuredClone(game.state);
          const payment = mixedPayment
            ? [{ kind: "reservable" as const, objectId: support.objectId }, ...pay(2)]
            : pay(3);
          if (rested || championClass === "SPIRIT") {
            expect(() =>
              p.activateAbility(source, "MiIBTi1hju-a2", { reservePayment: payment }),
            ).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          for (const invalid of [
            pay(2),
            pay(4),
            [{ kind: "reservable" as const, objectId: source.objectId }, ...pay(2)],
            [
              { kind: "reservable" as const, objectId: q.card(bifurcatingFractal).objectId },
              ...pay(2),
            ],
          ]) {
            expect(() =>
              p.activateAbility(source, "MiIBTi1hju-a2", { reservePayment: invalid }),
            ).toThrow();
            expect(game.state).toEqual(before);
          }
          p.activateAbility(source, "MiIBTi1hju-a2", { reservePayment: payment });
          expect(game.state.objects[source.objectId]?.zone).toBe("graveyard");
          expect(game.state.zones[p.id].memory).toHaveLength(mixedPayment ? 2 : 3);
          expect(game.state.objects[support.objectId]?.states.has("rested")).toBe(mixedPayment);
          expect(p.cards(coreFractal, { zone: "field" })).toHaveLength(0);
          game = restoreImbuedEntry(game);
          passEffectsStack(game);
          const tokens = game.player(actor).cards(coreFractal, { zone: "field" });
          expect(tokens).toHaveLength(2);
          for (const token of tokens) {
            expect(game.state.objects[token.objectId]?.controllerId).toBe(p.id);
            expect(game.state.objects[token.objectId]?.states.has("rested")).toBe(true);
          }
          expect(game.player(q.id).cards(coreFractal, { zone: "field" })).toHaveLength(0);
          const resolved = structuredClone(game.state);
          expect(() =>
            game
              .player(actor)
              .activate(game.player(actor).cards(reposition, { zone: "hand" })[0]!, {
                reservePayment: [{ kind: "reservable", objectId: tokens[0]!.objectId }],
                targets: { "target-1": [p.card(champion).objectId] },
              }),
          ).toThrow();
          expect(game.state).toEqual(resolved);
          game = restoreImbuedEntry(game);
          advanceToMain(game, q.id);
          for (const token of tokens)
            expect(game.state.objects[token.objectId]?.states.has("rested")).toBe(true);
          advanceToMain(game, p.id, game.state.turn.number);
          for (const token of tokens)
            expect(game.state.objects[token.objectId]?.states.has("rested")).toBe(false);
          expect(game.state.objects[source.objectId]?.zone).toBe("graveyard");
        });
