import { surgingObstruction } from "../../RDO/actions/surging-obstruction.ts";
import { describe, expect, it } from "vitest";
import {
  listGrandArchiveCardActivationOrigins,
  previewGrandArchiveCardActivation,
} from "@tcg/grand-archive-engine/simulator";
import {
  currentsCardFixture,
  currentsPayment,
  chooseCurrents,
} from "../../../testing/currents-card-fixture.ts";
import { passEffectsStack, answerDecision } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { baguaOfVitalDemise } from "./bagua-of-vital-demise.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";

function fixture(
  actor: string,
  zone: "hand" | "material-deck",
  direction: "north" | "south" | "east" | "west",
) {
  const result = currentsCardFixture(actor, {
    hand: [baguaOfVitalDemise, surgingObstruction],
    field: [giantTortoise],
  });
  const { game, p } = result;
  if (zone === "material-deck") {
    chooseCurrents(game, actor, "east");
    p.activate(baguaOfVitalDemise, {
      reservePayment: currentsPayment(game, actor, 2),
      targets: { "target-1": [p.card(giantTortoise).objectId] },
    });
    passEffectsStack(game);
    expect(game.state.objects[p.card(baguaOfVitalDemise).objectId]?.zone).toBe("material-deck");
  }
  if (game.state.players[p.id]?.states["shifting-currents"] !== direction)
    chooseCurrents(game, actor, direction);
  return result;
}

/** @covers imdj3c7oh0-a1 @covers imdj3c7oh0-a2 */
describe("Bagua of Vital Demise — direction-dependent activation and destination", () => {
  for (const actor of ["p1", "p2"]) {
    for (const zone of ["hand", "material-deck"] as const)
      for (const direction of ["north", "south", "east", "west"] as const) {
        it(`${actor}: ${zone} facing ${direction}`, () => {
          const { game, p, q } = fixture(actor, zone, direction);
          const source = p.card(baguaOfVitalDemise),
            target = q.card(giantTortoise);
          const command = {
            move: "activate-card" as const,
            cardId: source.objectId,
            reservePayment: currentsPayment(game, actor, 2),
            targets: { "target-1": [target.objectId] },
          };
          const before = structuredClone(game.state);
          if (zone === "material-deck" && direction !== "west") {
            expect(() => p.execute(command)).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          expect(
            listGrandArchiveCardActivationOrigins(game.program, game.state, p.id).some(
              (o) => o.command.cardId === source.objectId,
            ),
          ).toBe(true);
          const preview = previewGrandArchiveCardActivation(game.program, game.state, {
            playerId: p.id,
            expectedStateVersion: game.state.stateVersion,
            command,
          });
          expect(preview.status, JSON.stringify(preview)).toBe("ready");
          expect(game.state).toEqual(before);
          const copy = restoreImbuedEntry(game);
          for (const current of [game, copy]) {
            current.player(actor).execute(command);
            expect(current.state.objects[source.objectId]?.zone).toBe("effects-stack");
            expect(current.markedDamage(target.objectId)).toBe(0);
            for (const payment of command.reservePayment)
              expect(current.state.objects[payment.cardId]?.zone).toBe("memory");
            passEffectsStack(current);
            expect(current.markedDamage(target.objectId)).toBe(4);
            expect(current.state.objects[source.objectId]?.zone).toBe(
              direction === "east" ? "material-deck" : "graveyard",
            );
            expect(current.state.objects[source.objectId]?.states.has("preserved")).toBe(
              direction === "east",
            );
            if (direction === "east")
              expect(current.state.objects[source.objectId]?.facing).toBe("face-up");
          }
        });
      }
    it(`${actor}: West permits activation, but East at resolution preserves it`, () => {
      const { game, p, q } = fixture(actor, "material-deck", "west");
      const source = p.card(baguaOfVitalDemise),
        target = q.card(giantTortoise);
      p.activate(source, {
        reservePayment: currentsPayment(game, actor, 2),
        targets: { "target-1": [target.objectId] },
      });
      chooseCurrents(game, actor, "east");
      expect(game.state.objects[source.objectId]?.zone).toBe("effects-stack");
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        passEffectsStack(current);
        expect(current.markedDamage(target.objectId)).toBe(4);
        expect(current.state.objects[source.objectId]?.zone).toBe("material-deck");
        expect(current.state.objects[source.objectId]?.states.has("preserved")).toBe(true);
      }
    });
  }
});

for (const actor of ["p1", "p2"])
  it(`${actor}: a negated material-deck activation also returns to graveyard`, () => {
    const { game, p, q } = fixture(actor, "material-deck", "west");
    const source = p.card(baguaOfVitalDemise),
      target = q.card(giantTortoise);
    p.activate(source, {
      reservePayment: currentsPayment(game, actor, 2),
      targets: { "target-1": [target.objectId] },
    });
    const activation = game.state.stack.at(-1)!;
    p.pass();
    q.activate(surgingObstruction, {
      reservePayment: currentsPayment(game, q.id, 3),
      targets: { "target-stack-item": [activation.id] },
    });
    passEffectsStack(game);
    expect(game.state.decision?.kind).toBe("resolve-effect-payment");
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      answerDecision(current, "resolve-effect-payment", false);
      passEffectsStack(current);
      expect(current.state.objects[source.objectId]?.zone).toBe("graveyard");
      expect(current.markedDamage(target.objectId)).toBe(0);
    }
  });
for (const actor of ["p1", "p2"])
  it(`${actor}: East preservation is public and can replace the next materialization`, () => {
    const { game, p, q } = fixture(actor, "material-deck", "east"),
      source = p.card(baguaOfVitalDemise);
    const view = q.view().players.find((player) => player.id === p.id)!.zones["material-deck"];
    if (view.visibility !== "hidden") throw new Error("Expected private material deck");
    expect(view.revealedObjects.map((object) => object.id)).toContain(source.objectId);
    const before = structuredClone(game.state);
    expect(() => p.execute({ move: "return-preserved-card", cardId: source.objectId })).toThrow();
    expect(game.state).toEqual(before);
    const initial = game.state.turn.number;
    for (let step = 0; step < 128; step++) {
      const wait = game.waitState();
      if (
        wait.kind === "materialization-choice" &&
        wait.playerId === p.id &&
        game.state.turn.number > initial
      )
        break;
      if (wait.kind === "materialization-choice")
        game.player(wait.playerId).execute({ move: "skip-materialization" });
      else if (wait.kind === "opportunity") game.player(wait.playerId).pass();
      else if (game.state.decision?.kind === "resolve-optional-effect")
        answerDecision(game, "resolve-optional-effect", false);
      else throw new Error(`Unexpected ${wait.kind}`);
    }
    expect(game.waitState().kind).toBe("materialization-choice");
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      const state = structuredClone(current.state);
      expect(() =>
        current.player(q.id).execute({ move: "return-preserved-card", cardId: source.objectId }),
      ).toThrow();
      expect(current.state).toEqual(state);
      current.player(actor).execute({ move: "return-preserved-card", cardId: source.objectId });
      expect(current.state.objects[source.objectId]).toMatchObject({
        zone: "hand",
        facing: "face-down",
      });
      expect(current.state.objects[source.objectId]?.states.has("preserved")).toBe(false);
      const returned = structuredClone(current.state);
      expect(() =>
        current.player(actor).execute({ move: "return-preserved-card", cardId: source.objectId }),
      ).toThrow();
      expect(current.state).toEqual(returned);
    }
  });

import { advanceToMain } from "../../../testing/shifting-currents.ts";
for (const actor of ["p1", "p2"])
  it(`${actor}: West allows fast activation on the opposing turn and targeting a champion`, () => {
    const { game, p, q, champion } = fixture(actor, "material-deck", "west");
    const source = p.card(baguaOfVitalDemise),
      target = q.card(champion);
    advanceToMain(game, q.id);
    q.pass();
    const before = structuredClone(game.state);
    expect(() =>
      p.activate(source, {
        reservePayment: currentsPayment(game, actor, 1),
        targets: { "target-1": [target.objectId] },
      }),
    ).toThrow();
    expect(() =>
      p.activate(q.card(baguaOfVitalDemise), {
        reservePayment: currentsPayment(game, actor, 2),
        targets: { "target-1": [target.objectId] },
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    p.activate(source, {
      reservePayment: currentsPayment(game, actor, 2),
      targets: { "target-1": [target.objectId] },
    });
    passEffectsStack(game);
    expect(game.markedDamage(target.objectId)).toBe(4);
    expect(game.state.objects[source.objectId]?.zone).toBe("graveyard");
    expect(game.state.players[q.id]?.states["shifting-currents"]).toBe("north");
  });
