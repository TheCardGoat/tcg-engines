import { slateWhetstone } from "../../P24/items/slate-whetstone.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { sheenScenario } from "../../../testing/fractured-memories-fixture.ts";
import {
  answerDecision,
  advanceToMain,
  advanceToPhase,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { proveChampionLineage, lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { merlinBrilliantVestige } from "./merlin-brilliant-vestige.ts";

/** @covers 2TCyILvBYa-a1 */
describe("Merlin, Brilliant Vestige — Lineage restriction", () => {
  proveChampionLineage({
    card: merlinBrilliantVestige,
    lineageName: "Merlin",
    level: 3,
    memoryCost: 3,
  });
});

/** @covers 2TCyILvBYa-a2 */
/** @covers 2TCyILvBYa-a3 */
function levelUp(sheen: number) {
  const second = enableAllTestElements(lineageTestChampion("Merlin", 2));
  const setup = sheenScenario(sheen, {
    zones: {
      "material-deck": [second, merlinBrilliantVestige, trainingSword, slateWhetstone],
      hand: [giantTortoise],
    },
    opponent: { hand: [nascentBlast, nascentBlast, ...copies(6)] },
  });
  const { p, q, game, pay, foe } = setup;
  advanceToPhase(game, p.id, "materialize", game.state.turn.number);
  p.materialize(second);
  passEffectsStack(game);
  advanceToMain(game, p.id);
  p.activate(giantTortoise, { reservePayment: pay(4) });
  passEffectsStack(game);
  advanceToMain(game, q.id);
  const [cast, reserved] = q.cards(nascentBlast, { zone: "hand" });
  q.activate(cast!, {
    targets: { "target-1": [foe.objectId] },
    reservePayment: [reserved!, ...q.cards(woodlandSquirrels, { zone: "hand" }).slice(0, 2)].map(
      (c) => ({ kind: "card" as const, cardId: c.objectId }),
    ),
  });
  passEffectsStack(game);
  advanceToPhase(game, p.id, "materialize");
  p.materialize(merlinBrilliantVestige);
  passEffectsStack(game);
  return { ...setup, reserved: reserved! };
}
for (const sheen of [7, 8, 10])
  for (const accept of [false, true])
    it(`offers regalia banishment only at eight, sheen=${sheen}, accept=${accept}`, () => {
      const { game, p, object, hero } = levelUp(sheen);
      const sword = p.card(trainingSword),
        size = p.zone("hand").length;
      const paid = sheen >= 8 && accept;
      if (sheen >= 8) {
        answerDecision(game, "resolve-optional-effect", accept);
        if (paid) {
          expect(() => answerDecision(game, "resolve-effect-choice", [hero.objectId])).toThrow();
          answerDecision(game, "resolve-effect-choice", [sword.objectId]);
        }
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      expect(object(sword).zone).toBe(paid ? "banishment" : "material-deck");
      expect(p.zone("hand")).toHaveLength(size + Number(paid));
      expect(object(hero).counters.preparation ?? 0).toBe(Number(paid));
    });
for (const sheen of [23, 24])
  for (const use of [true, false])
    it(`looks at an opponent's memory at twenty-four and lets them use the selected card through their next turn, sheen=${sheen}, use=${use}`, () => {
      const { game, p, q, object, foe, reserved } = levelUp(sheen);
      answerDecision(game, "resolve-optional-effect", false);
      passEffectsStack(game);
      advanceToPhase(game, p.id, "end");
      if (sheen < 24) {
        expect(game.state.decision).toBeNull();
        expect(object(reserved).zone).toBe("memory");
        return;
      }
      const choose = (id: string) =>
        answerDecision(game, "announce-triggered-ability", {
          targets: { "target-opponent": [id] },
        });
      expect(() => choose(p.id)).toThrow();
      choose(q.id);
      passEffectsStack(game);
      expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: p.id });
      expect(() => answerDecision(game, "resolve-effect-choice", [foe.objectId])).toThrow();
      answerDecision(game, "resolve-effect-choice", [reserved.objectId]);
      passEffectsStack(game);
      expect(object(reserved).zone).toBe("banishment");
      expect(game.state.eventHistory).toContainEqual(
        expect.objectContaining({
          type: "cards-looked-at",
          playerId: p.id,
          objectIds: expect.arrayContaining([reserved.objectId]),
        }),
      );
      const activate = () =>
        q.activate(reserved, {
          targets: { "target-1": [foe.objectId] },
          reservePayment: q
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, 3)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
        });
      advanceToMain(game, q.id);
      if (use) {
        activate();
        passEffectsStack(game);
        expect(object(reserved).zone).toBe("graveyard");
      } else {
        advanceToMain(game, p.id);
        p.pass();
        const before = game.state;
        expect(activate).toThrow();
        expect(game.state).toEqual(before);
        expect(object(reserved).zone).toBe("banishment");
      }
    });
