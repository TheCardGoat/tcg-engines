import { expect, it } from "vitest";
import {
  currentsCardFixture,
  currentsPayment,
  chooseCurrents,
} from "../../../testing/currents-card-fixture.ts";
import { passEffectsStack, answerDecision } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { serializeGrandArchiveMatchSnapshot } from "@tcg/grand-archive-engine/simulator";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { heightenSpellcraft } from "../../P24/actions/heighten-spellcraft.ts";
import { everlongingThorns } from "./everlonging-thorns.ts";

/** @covers C3YucOomEM-a1 @covers C3YucOomEM-a2 */
for (const actor of ["p1", "p2"]) {
  for (const direction of ["north", "east", "south", "west"] as const) {
    for (const bonus of [false, true]) {
      for (const empowered of [false, true]) {
        if (!bonus && direction !== "north") continue;
        it(`${actor}, ${direction}, Kongming ${bonus}, empowered ${empowered}`, () => {
          const { game, p, q, champion } = currentsCardFixture(
            actor,
            {
              hand: [everlongingThorns, heightenSpellcraft],
              field: [giantTortoise],
            },
            bonus,
          );
          if (direction !== "north") chooseCurrents(game, actor, direction);
          passEffectsStack(game);
          if (empowered) {
            p.activate(heightenSpellcraft, { reservePayment: currentsPayment(game, actor, 1) });
            passEffectsStack(game);
          }
          const source = p.card(everlongingThorns),
            target = q.card(giantTortoise);
          const payment = currentsPayment(game, actor, 1);
          const before = game.state;
          expect(() =>
            p.activate(source, {
              reservePayment: payment,
              targets: { "target-1": [q.card(champion).objectId] },
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
          p.activate(source, {
            reservePayment: payment,
            targets: { "target-1": [target.objectId] },
          });
          expect(game.state.objects[source.objectId]!.zone).toBe("effects-stack");
          expect(game.state.objects[target.objectId]!.counters.debuff ?? 0).toBe(0);
          const restored = restoreImbuedEntry(game);
          for (const current of [game, restored]) {
            passEffectsStack(current);
            const own = current.player(actor),
              other = current.player(q.id);
            expect(current.state.objects[target.objectId]!.counters.debuff).toBe(
              2 + ((direction === "east" || direction === "west") && empowered ? 3 : 0),
            );
            expect(
              current.state.objects[own.card(giantTortoise).objectId]!.counters.debuff ?? 0,
            ).toBe(0);
            const preserved = bonus && empowered;
            expect(current.state.objects[source.objectId]!.zone).toBe(
              preserved ? "material-deck" : "graveyard",
            );
            expect(current.state.objects[source.objectId]!.states.has("preserved")).toBe(preserved);
            if (!preserved) continue;
            expect(current.state.objects[source.objectId]!.facing).toBe("face-up");
            const view = other.view().players.find((seat) => seat.id === own.id)!.zones[
              "material-deck"
            ];
            if (view.visibility !== "hidden") throw new Error("Material deck should remain hidden");
            expect(view.revealedObjects.map((card) => card.id)).toContain(source.objectId);
            const beforeReturn = current.state;
            expect(() =>
              own.execute({ move: "return-preserved-card", cardId: source.objectId }),
            ).toThrow();
            expect(current.state).toEqual(beforeReturn);
            const turn = current.state.turn.number;
            for (let step = 0; step < 128; step++) {
              const wait = current.waitState();
              if (
                wait.kind === "materialization-choice" &&
                wait.playerId === own.id &&
                current.state.turn.number > turn
              )
                break;
              if (current.state.decision?.kind === "resolve-optional-effect")
                answerDecision(current, "resolve-optional-effect", false);
              else if (wait.kind === "materialization-choice")
                current.player(wait.playerId).execute({ move: "skip-materialization" });
              else if (wait.kind === "opportunity") current.player(wait.playerId).pass();
              else throw new Error(`Unexpected wait ${wait.kind}`);
            }
            expect(current.waitState().kind).toBe("materialization-choice");
            own.execute({ move: "return-preserved-card", cardId: source.objectId });
            expect(current.state.objects[source.objectId]).toMatchObject({
              zone: "hand",
              facing: "face-down",
            });
            expect(current.state.objects[source.objectId]!.states.has("preserved")).toBe(false);
          }
          expect(serializeGrandArchiveMatchSnapshot(restored.state)).toEqual(
            serializeGrandArchiveMatchSnapshot(game.state),
          );
        });
      }
    }
  }
}

for (const actor of ["p1", "p2"]) {
  it(`${actor} reads the current direction when the empowered spell resolves`, () => {
    const { game, p, q } = currentsCardFixture(actor, {
      hand: [everlongingThorns, heightenSpellcraft],
      field: [giantTortoise],
    });
    chooseCurrents(game, actor, "west");
    passEffectsStack(game);
    p.activate(heightenSpellcraft, { reservePayment: currentsPayment(game, actor, 1) });
    passEffectsStack(game);
    const source = p.card(everlongingThorns),
      target = q.card(giantTortoise);
    p.activate(source, {
      reservePayment: currentsPayment(game, actor, 1),
      targets: { "target-1": [target.objectId] },
    });
    chooseCurrents(game, actor, "south");
    expect(game.state.objects[source.objectId]!.zone).toBe("effects-stack");
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      expect(current.state.objects[target.objectId]!.counters.debuff).toBe(2);
      expect(current.state.objects[source.objectId]!.zone).toBe("material-deck");
      expect(current.state.objects[source.objectId]!.states.has("preserved")).toBe(true);
    }
    expect(serializeGrandArchiveMatchSnapshot(copy.state)).toEqual(
      serializeGrandArchiveMatchSnapshot(game.state),
    );
  });
}
