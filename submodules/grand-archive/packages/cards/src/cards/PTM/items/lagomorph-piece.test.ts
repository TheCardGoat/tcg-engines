import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { createLineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { chargedDirective } from "../../MRC/attacks/charged-directive.ts";
import { turmSchwartzRook } from "../allies/turm-schwartz-rook.ts";
import { classicalOpening } from "../../RDO/attacks/classical-opening.ts";
import { lagomorphPiece } from "./lagomorph-piece.ts";

/** @covers JwgigfOaG8-a1 */
for (const actor of ["p1", "p2"])
  for (const alice of [false, true])
    for (const memory of [0, 1])
      it(`${actor}: Alice=${alice}, materialization memory=${memory}`, () => {
        const champion = enableAllTestElements(
          createLineageTestChampion(lagomorphPiece, alice ? "Alice" : "Other"),
        );
        const owner = {
          champion,
          zones: {
            "material-deck": [lagomorphPiece],
            memory: Array.from({ length: memory }, () => woodlandSquirrels),
          },
        };
        const foe = { champion, zones: {} };
        const game = GrandArchiveTestEngine.startFixture({
          phase: "materialize",
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          before = structuredClone(game.state);
        if (!alice && memory === 0) {
          expect(() => p.materialize(lagomorphPiece)).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        p.materialize(lagomorphPiece);
        expect(p.zone("memory")).toHaveLength(alice ? memory : 0);
        expect(p.zone("banishment")).toHaveLength(alice ? 0 : 1);
        passEffectsStack(game);
        expect(p.cards(lagomorphPiece, { zone: "field" })).toHaveLength(1);
      });

/** @covers JwgigfOaG8-a2 */
for (const actor of ["p1", "p2"])
  it(`${actor}: returns only a Chessman Command from its controller's graveyard`, () => {
    const champion = enableAllTestElements(createLineageTestChampion(lagomorphPiece, "Alice"));
    const owner = {
      champion,
      zones: {
        field: [lagomorphPiece],
        graveyard: [classicalOpening, woodlandSquirrels, chargedDirective, turmSchwartzRook],
        hand: [classicalOpening, ...Array.from({ length: 4 }, () => woodlandSquirrels)],
      },
    };
    const foe = { champion, zones: { graveyard: [classicalOpening] } };
    let game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1"),
      source = p.card(lagomorphPiece),
      target = p.card(classicalOpening, { zone: "graveyard" });
    const pay = (n: number) =>
      p
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, n)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
    const activate = (id: typeof target.objectId, n: number) =>
      p.activateAbility(source, "JwgigfOaG8-a2", {
        targets: { "target-card": [id] },
        reservePayment: pay(n),
      });
    const before = structuredClone(game.state);
    for (const id of [
      p.card(woodlandSquirrels, { zone: "graveyard" }).objectId,
      p.card(chargedDirective, { zone: "graveyard" }).objectId,
      p.card(turmSchwartzRook, { zone: "graveyard" }).objectId,
      p.card(classicalOpening, { zone: "hand" }).objectId,
      q.card(classicalOpening, { zone: "graveyard" }).objectId,
    ]) {
      expect(() => activate(id, 3)).toThrow();
      expect(game.state).toEqual(before);
    }
    expect(() => activate(target.objectId, 2)).toThrow();
    expect(game.state).toEqual(before);
    activate(target.objectId, 3);
    expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
    expect(game.state.objects[target.objectId]!.zone).toBe("graveyard");
    game = restoreImbuedEntry(game);
    passEffectsStack(game);
    expect(game.state.objects[target.objectId]!.zone).toBe("memory");
    expect(game.player(actor).zone("memory")).toHaveLength(4);
  });
