import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { squirrelPayment } from "../../../testing/squirrel-payment.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { beseechTheWinds } from "../../DOA/actions/beseech-the-winds.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { astraSight } from "../actions/astra-sight.ts";
import { cometfall } from "../actions/cometfall.ts";
import { theElysianAstrolabe } from "./the-elysian-astrolabe.ts";

/** @covers 4nmxqsm4o9-a2 */
describe("The Elysian Astrolabe — final twelve-card materialization", () => {
  for (const startingSize of [11, 12]) {
    it(`${startingSize === 12 ? "allows" : "forbids"} materializing the final card from a starting deck of ${startingSize}`, () => {
      const champion = createClassBonusTestChampion(
        theElysianAstrolabe,
        true,
        "activation-discount",
      );
      const game = GrandArchiveTestEngine.startFixture({
        phase: "materialize",
        playerOne: {
          champion,
          zones: {
            "material-deck": [theElysianAstrolabe],
            graveyard: Array.from({ length: startingSize - 2 }, () => theElysianAstrolabe),
            memory: [woodlandSquirrels, woodlandSquirrels],
          },
        },
        playerTwo: { champion },
      });
      const player = game.player("player-one");
      if (startingSize === 12) {
        player.materialize(theElysianAstrolabe);
        expect(player.cards(theElysianAstrolabe, { zone: "effects-stack" })).toHaveLength(1);
      } else {
        const before = game.state;
        expect(() => player.materialize(theElysianAstrolabe)).toThrow();
        expect(game.state).toEqual(before);
      }
    });
  }
});

/** @covers 4nmxqsm4o9-a3 */
describe("The Elysian Astrolabe — free Starcalling", () => {
  it("replaces one Starcalling cost with zero and Glimpses five afterward", () => {
    const champion = createClassBonusTestChampion(theElysianAstrolabe, true, "activation-discount");
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: {
          field: [theElysianAstrolabe],
          hand: [astraSight],
          "main-deck": Array.from({ length: 7 }, () => cometfall),
        },
      },
      playerTwo: { champion },
    });
    const player = game.player("player-one");
    player.activateAbility(theElysianAstrolabe, "4nmxqsm4o9-a3");
    passEffectsStack(game);
    player.activate(astraSight);
    passEffectsStack(game);
    const firstGlimpse = game.state.decision;
    if (firstGlimpse?.kind !== "resolve-glimpse") throw new Error("Expected Glimpse");
    const calledId = firstGlimpse.cardIds[0]!;
    answerDecision(game, "resolve-glimpse", {
      kind: "starcall",
      cardId: calledId,
      bottom: firstGlimpse.cardIds.filter((id) => id !== calledId),
      costOptionIndex: 1,
    });
    expect(game.state.objects[calledId]!.activationStates.has("starcalled")).toBe(true);
    expect(game.state.stack.map((item) => item.kind)).toEqual([
      "card-activation",
      "triggered-ability",
    ]);
    expect(game.state.stack.at(-1)?.sourceId).toBe(player.card(theElysianAstrolabe).objectId);
    passEffectsStack(game);
    expect(game.state.objects[calledId]?.zone).toBe("effects-stack");
    const bonusGlimpse = game.state.decision;
    if (bonusGlimpse?.kind !== "resolve-glimpse") throw new Error("Expected Glimpse 5");
    expect(bonusGlimpse.cardIds).toHaveLength(5);
    const restored = resumeScenario(game);
    answerDecision(restored.game, "resolve-glimpse", {
      kind: "reorder",
      top: [...bonusGlimpse.cardIds].reverse(),
      bottom: [],
    });
    expect(restored.game.state.stack.map((item) => item.kind)).toEqual(["card-activation"]);
    passEffectsStack(restored.game);
    expect(restored.game.state.objects[calledId]?.zone).toBe("graveyard");
    expect(restored.game.state.stack).toHaveLength(0);
  });
});

it("keeps the normal paid Starcalling option without the bonus trigger", () => {
  const { game, p, object, pay } = cardScenario(theElysianAstrolabe, {
    reserve: 2,
    zones: { field: [theElysianAstrolabe], hand: [astraSight], "main-deck": copies(8, cometfall) },
  });
  p.activateAbility(theElysianAstrolabe, "4nmxqsm4o9-a3");
  passEffectsStack(game);
  const top = p.zone("main-deck")[0]!,
    draw = p.zone("main-deck")[1]!;
  p.activate(astraSight);
  passEffectsStack(game);
  const call = (n: number) =>
    answerDecision(game, "resolve-glimpse", {
      kind: "starcall",
      cardId: top.objectId,
      bottom: [],
      costOptionIndex: 0,
      reservePayment: pay(n),
    });
  expect(() => call(1)).toThrow();
  call(2);
  expect(object(draw).zone).toBe("hand");
  expect(game.state.stack.map((item) => item.kind)).toEqual(["card-activation"]);
  expect(p.zone("memory")).toHaveLength(2);
  passEffectsStack(game);
  expect(object(top).zone).toBe("graveyard");
  expect(game.state.decision).toBeNull();
});

for (const starting of [11, 12])
  for (const alternative of [false, true]) {
    it(`Beseech the Winds checks the last-card restriction before selection (start=${starting}, other=${alternative})`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(theElysianAstrolabe, true, "activation-discount"),
      );
      const material = [theElysianAstrolabe, ...(alternative ? [trainingSword] : [])];
      let game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion,
          zones: {
            "material-deck": material,
            graveyard: Array.from(
              { length: starting - 1 - material.length },
              () => theElysianAstrolabe,
            ),
            hand: [beseechTheWinds, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
          },
        },
        playerTwo: { champion },
      });
      let p = game.player("player-one");
      const astrolabe = p.card(theElysianAstrolabe, { zone: "material-deck" });
      p.activate(beseechTheWinds, { reservePayment: squirrelPayment(game, p.id, 3) });
      passEffectsStack(game);
      game = restoreImbuedEntry(game);
      p = game.player("player-one");
      if (alternative) {
        const before = game.state;
        expect(() => answerDecision(game, "resolve-effect-choice", [astrolabe.objectId])).toThrow();
        expect(game.state).toEqual(before);
        answerDecision(game, "resolve-effect-choice", [p.card(trainingSword).objectId]);
        answerDecision(game, "announce-effect-materialization", {});
        passEffectsStack(game);
        expect(p.cards(trainingSword, { zone: "field" })).toHaveLength(1);
      } else if (starting === 12) {
        answerDecision(game, "resolve-effect-choice", [astrolabe.objectId]);
        answerDecision(game, "announce-effect-materialization", {});
        passEffectsStack(game);
      }
      expect(game.state.stack).toHaveLength(0);
      expect(game.state.decision).toBeNull();
      const allowed = starting === 12 && !alternative;
      expect(game.state.objects[astrolabe.objectId]!.zone).toBe(
        allowed ? "field" : "material-deck",
      );
      expect(p.zone("memory")).toHaveLength(allowed ? 1 : 3);
    });
  }
