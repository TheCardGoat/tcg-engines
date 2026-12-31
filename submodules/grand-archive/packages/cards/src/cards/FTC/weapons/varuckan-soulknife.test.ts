import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  listGrandArchiveCardActivationOrigins,
  previewGrandArchiveCardActivation,
} from "@tcg/grand-archive-engine/simulator";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import {
  passEffectsStack,
  answerDecision,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { varuckanSoulknife } from "./varuckan-soulknife.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

function fixture(actor = "p1", matching = true, fire = true, materialize = false) {
  const base = createClassBonusTestChampion(varuckanSoulknife, matching, "activation-discount");
  const champion = enableAllTestElements({
    ...base,
    layout: {
      kind: "single-faced",
      face: { ...requireSingleFace(base), elements: fire ? ["FIRE"] : ["NORM"] },
    },
  });
  const player = (id: string) => ({
    id,
    champion,
    zones: {
      "material-deck": [varuckanSoulknife],
      graveyard: [fireball, fireball, fireball, fireball, woodlandSquirrels],
      hand: [fireball],
    },
  });
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    phase: materialize ? "materialize" : "main",
    playerOne: player("p1"),
    playerTwo: player("p2"),
  });
  const p = game.player(actor),
    source = p.card(varuckanSoulknife),
    fuel = p.cards(fireball, { zone: "graveyard" }).map((c) => c.objectId);
  return { game, p, source, fuel };
}
/** @covers 9ox7u6wzh9-a1 */
describe("Varuckan Soulknife — graveyard payment grants material-deck activation", () => {
  for (const actor of ["p1", "p2"])
    it(`${actor}: previews eligible graveyard cards and pays three before a restored activation`, () => {
      const { game, p, source, fuel } = fixture(actor),
        command = { move: "activate-card", cardId: source.objectId } as const;
      const before = structuredClone(game.state);
      expect(
        listGrandArchiveCardActivationOrigins(game.program, game.state, p.id).some(
          (o) => o.command.cardId === source.objectId,
        ),
      ).toBe(true);
      const request = { playerId: p.id, expectedStateVersion: game.state.stateVersion, command };
      const preview = previewGrandArchiveCardActivation(game.program, game.state, request);
      expect(preview.status).toBe("incomplete");
      expect(preview.steps).toEqual([]);
      expect(preview.paymentSteps.at(-1)).toMatchObject({
        kind: "cost-selection",
        candidateIds: fuel,
        minimum: 3,
        maximum: 3,
      });
      const paid = { ...command, costSelections: [fuel.slice(1)] };
      const ready = previewGrandArchiveCardActivation(game.program, game.state, {
        ...request,
        command: paid,
      });
      expect(ready.status, JSON.stringify(ready)).toBe("ready");
      expect(game.state).toEqual(before);
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        current.player(actor).execute(paid);
        for (const id of fuel.slice(1)) expect(current.state.objects[id]?.zone).toBe("banishment");
        expect(current.state.objects[fuel[0]!]!.zone).toBe("graveyard");
        expect(current.state.objects[source.objectId]?.zone).toBe("effects-stack");
        passEffectsStack(current);
        expect(current.state.objects[source.objectId]?.zone).toBe("field");
        expect(current.state.decision).toBeNull();
        expect(current.state.stack).toHaveLength(0);
      }
      expect(copy.state).toEqual(game.state);
    });
  it("rejects missing, short, excessive, duplicate, foreign, wrong-zone and wrong-element payments atomically", () => {
    const { game, p, source, fuel } = fixture();
    const before = structuredClone(game.state);
    for (const ids of [
      [],
      fuel.slice(0, 2),
      fuel,
      [fuel[0]!, fuel[0]!, fuel[1]!],
      [fuel[0]!, fuel[1]!, game.player("p2").cards(fireball, { zone: "graveyard" })[0]!.objectId],
      [fuel[0]!, fuel[1]!, p.card(fireball, { zone: "hand" }).objectId],
      [fuel[0]!, fuel[1]!, p.card(woodlandSquirrels).objectId],
    ]) {
      expect(() => p.activate(source, { costSelections: [ids] })).toThrow();
      expect(game.state).toEqual(before);
    }
    expect(() => p.activate(source)).toThrow();
    expect(game.state).toEqual(before);
    p.activate(source, { costSelections: [fuel.slice(0, 3)] });
    passEffectsStack(game);
    expect(game.state.objects[source.objectId]?.zone).toBe("field");
  });
  for (const matching of [false, true])
    for (const fire of [false, true]) {
      if (!matching || !fire)
        it(`activation requires both class and element bonus: class=${matching}, fire=${fire}`, () => {
          const { game, p, source, fuel } = fixture("p1", matching, fire);
          const before = structuredClone(game.state);
          expect(() => p.activate(source, { costSelections: [fuel.slice(0, 3)] })).toThrow();
          expect(game.state).toEqual(before);
        });
      it(`ordinary materialization never banishes the graveyard: class=${matching}, fire=${fire}`, () => {
        const { game, p, source, fuel } = fixture("p1", matching, fire, true);
        p.execute({ move: "materialize", cardId: source.objectId });
        passEffectsStack(game);
        expect(game.state.decision).toBeNull();
        expect(game.state.stack).toHaveLength(0);
        expect(game.state.objects[source.objectId]?.zone).toBe("field");
        for (const id of fuel) expect(game.state.objects[id]?.zone).toBe("graveyard");
      });
    }
});

/** @covers 9ox7u6wzh9-a2 */
for (const branch of ["itself", "other copy", "no class", "survives"])
  it(`returns a named banished card only on a kill, ${branch}`, () => {
    const { game, p, q, object } = cardScenario(varuckanSoulknife, {
      matching: branch !== "no class",
      zones: { field: [varuckanSoulknife], banishment: [varuckanSoulknife, trainingSword] },
      opponent: { field: [woodlandSquirrels, giantTortoise], banishment: [varuckanSoulknife] },
    });
    const weapon = p.card(varuckanSoulknife, { zone: "field" }),
      copy = p.card(varuckanSoulknife, { zone: "banishment" }),
      victim = q.card(branch === "survives" ? giantTortoise : woodlandSquirrels);
    p.declareAttack(p.zone("field")[0]!, victim, { weaponIds: [weapon.objectId] });
    if (branch === "itself" || branch === "other copy") {
      advanceCombatToTrigger(game, "9ox7u6wzh9-a2");
      passEffectsStack(game);
      expect(object(weapon).zone).toBe("banishment");
      for (const wrong of [p.card(trainingSword), q.card(varuckanSoulknife)])
        expect(() => answerDecision(game, "resolve-effect-choice", [wrong.objectId])).toThrow();
      answerDecision(game, "resolve-effect-choice", [
        branch === "itself" ? weapon.objectId : copy.objectId,
      ]);
      passEffectsStack(game);
    }
    game.resolveCombatWithoutRetaliation();
    expect(object(victim).zone).toBe(branch === "survives" ? "field" : "graveyard");
    expect(object(weapon).zone).toBe(branch === "itself" ? "material-deck" : "banishment");
    expect(object(copy).zone).toBe(branch === "other copy" ? "material-deck" : "banishment");
  });
