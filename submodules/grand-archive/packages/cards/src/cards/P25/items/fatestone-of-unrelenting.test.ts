import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { fatestoneOfUnrelenting } from "./fatestone-of-unrelenting.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import {
  passEffectsStack,
  answerDecision,
  advanceToMain,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { igniteTheSoul } from "../../DOA/actions/ignite-the-soul.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { compileGrandArchiveAbilities } from "../../../../scripts/compile-card-abilities.ts";

/** @covers o37qtuvlxa-a3 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const rested of [false, true])
      it(`${actor}: Guo Jia=${bonus}, initially rested=${rested}`, () => {
        const setup = entryConditionResponse(`unrelenting-${rested}`, {
          kind: rested ? "rest" : "wake",
          subject: {
            kind: "each",
            collection: {
              zones: ["field"],
              player: "controller",
              filter: { kind: "type", oneOf: ["ITEM"] },
            },
          },
        });
        const owner = {
          champion: lineageTestChampion(bonus ? "Guo Jia" : "Other", 0),
          zones: {
            field: [fatestoneOfUnrelenting],
            hand: [setup, fireball],
            graveyard: [fireball, igniteTheSoul, woodlandSquirrels],
          },
        };
        const foe = {
          champion: lineageTestChampion("Opponent", 0),
          zones: { graveyard: [fireball] },
        };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        const source = p.card(fatestoneOfUnrelenting).objectId;
        const fuel = [
          p.card(fireball, { zone: "graveyard" }).objectId,
          p.card(igniteTheSoul).objectId,
        ];
        const nonfire = p.card(woodlandSquirrels).objectId;
        p.activate(setup);
        passEffectsStack(game);
        const before = structuredClone(game.state);
        for (const ids of [
          [],
          fuel.slice(0, 1),
          [fuel[0]!, fuel[0]!],
          [...fuel, nonfire],
          [fuel[0]!, nonfire],
          [fuel[0]!, q.card(fireball).objectId],
          [fuel[0]!, p.card(fireball, { zone: "hand" }).objectId],
        ]) {
          expect(() =>
            p.activateAbility(fatestoneOfUnrelenting, "o37qtuvlxa-a3", { costSelections: [ids] }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        if (!bonus || rested) {
          expect(() =>
            p.activateAbility(fatestoneOfUnrelenting, "o37qtuvlxa-a3", { costSelections: [fuel] }),
          ).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        const incarnation = game.state.objects[source]?.incarnation;
        p.activateAbility(fatestoneOfUnrelenting, "o37qtuvlxa-a3", { costSelections: [fuel] });
        expect(game.state.objects[source]?.states.has("rested")).toBe(true);
        expect(game.state.objects[source]?.face).toBe("default");
        expect(game.state.zones[p.id].banishment).toEqual(fuel);
        expect(game.state.objects[nonfire]?.zone).toBe("graveyard");
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            serializeGrandArchiveMatchSnapshot(game.state),
          ),
        );
        passEffectsStack(game);
        expect(game.state.objects[source]?.face).toBe("transformed");
        expect(game.state.objects[source]?.states.has("rested")).toBe(false);
        expect(game.state.objects[source]?.incarnation).toBe(incarnation);
        expect(game.state.objects[source]?.zone).toBe("field");
        expect(game.state.objects[q.card(fireball).objectId]?.zone).toBe("graveyard");
        expect(game.state.stack).toHaveLength(0);
        expect(game.state.decision).toBeNull();
      });

it("keeps the transformation compiler output reproducible", () => {
  if (fatestoneOfUnrelenting.layout.kind !== "double-faced")
    throw new Error("Expected double-faced card");
  const face = fatestoneOfUnrelenting.layout.defaultFace;
  const compiled = compileGrandArchiveAbilities({
    canonicalId: fatestoneOfUnrelenting.canonicalId,
    name: face.name,
    rulesText: face.rulesText,
    types: face.typeLine.types,
  });
  expect(compiled.unparsedParagraphs).toBe(0);
  expect(compiled.abilities).toEqual(face.abilities);
});

/** @covers o37qtuvlxa-a2 */
/** @covers 0g1drhiwhn-a1 */
for (const accept of [true, false])
  it(`returns the Cheetah as a rested Fatestone after a hit and triggers its entry damage, accept=${accept}`, () => {
    const { p, q, game, object, pay } = cardScenario(fatestoneOfUnrelenting, {
      name: "Guo Jia",
      reserve: 2,
      zones: {
        hand: [fatestoneOfUnrelenting],
        graveyard: copies(2, fireball),
        "main-deck": copies(6),
      },
      opponent: { field: [trainingSword], "main-deck": copies(6) },
    });
    const stone = p.card(fatestoneOfUnrelenting),
      foe = q.zone("field")[0]!;
    p.activate(stone, { reservePayment: pay(2) });
    passEffectsStack(game);
    announceTrigger(game, [foe], [[q.card(trainingSword)]]);
    passEffectsStack(game);
    expect(object(foe).damage).toBe(1);
    expect(object(stone).states.has("rested")).toBe(true);
    advanceToMain(game, p.id, game.state.turn.number);
    p.activateAbility(stone, "o37qtuvlxa-a3", {
      costSelections: [p.cards(fireball).map((c) => c.objectId)],
    });
    passEffectsStack(game);
    const incarnation = object(stone).incarnation;
    p.declareAttack(stone, foe);
    advanceCombatToTrigger(game, "0g1drhiwhn-a1");
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", accept);
    passEffectsStack(game);
    if (accept) {
      announceTrigger(game, [foe]);
      passEffectsStack(game);
      expect(object(stone).incarnation).toBeGreaterThan(incarnation);
    }
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(accept ? 4 : 3);
    expect(object(stone).zone).toBe("field");
    expect(object(stone).face).toBe(accept ? "default" : "transformed");
    expect(object(stone).states.has("rested")).toBe(true);
  });
