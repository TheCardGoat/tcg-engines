import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import { effectiveKeywords } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
import { drainChoices, resolveTargetChoice } from "./helpers.ts";

it("Moxie's Light Power Armor: rejects an Alpha host before payment, then attaches to an Alpha Hunter", () => {
  const armor = getCard("ac-ac1-017");
  const hunter = getCard("ac-ac1-007");
  const alpha = getCard("ac-ac1-028");
  const game = Spec.fromFixture({
    playerOne: { accessory: [armor], clash: [hunter, alpha], resource: [armor, armor] },
  });
  const p1 = game.playerOne;
  expect(p1.attachFail(armor, alpha)).toContain("only be attached");
  for (const resource of game
    .instances(armor, p1.playerId)
    .filter((card) => card.zone === "resource"))
    expect(p1.ready(resource)).toBe(true);
  p1.attach(armor, hunter);
  expect(effectiveKeywords(game.state, p1.at(hunter, "clash").instanceId)).toContain("flight");
});

it("The Wastelands: named Pestilence cards on either side get +0/+1", () => {
  const wastes = getCard("ac-ac2-027");
  const pestilence = getCard("ac-ac3-041");
  const other = getCard("ac-ac1-028");
  if (pestilence.cardType !== "clash" || other.cardType !== "clash")
    throw new Error("Missing Clash cards");
  const game = Spec.fromFixture({
    playerOne: { clashground: [wastes], clash: [pestilence, other] },
    playerTwo: { clash: [pestilence] },
  });
  expect(game.playerOne.dfn(pestilence)).toBe(pestilence.defense + 1);
  expect(game.playerTwo.dfn(pestilence)).toBe(pestilence.defense + 1);
  expect(game.playerOne.dfn(other)).toBe(other.defense);
});

it.each([2, 3])(
  "Sticky Fingers puts %i Collection Counters on a Relic; Vanni's Grocery heals only at three",
  (count) => {
    const fingers = getCard("ac-ac2-093");
    const relic = getCard("ac-ac2-088");
    const grocery = getCard("ac-ac4-091");
    const host = getCard("ac-ac1-032");
    const game = Spec.fromFixture({
      playerOne: {
        health: 20,
        accessory: [fingers, relic],
        clash: [host],
        resource: [fingers, grocery, grocery, grocery, grocery],
        hand: [grocery],
      },
      playerTwo: { contender: getCard("ac-ac1-096") },
    });
    const { playerOne: p1, playerTwo: p2 } = game;
    const sweep = { game, p1, p2 };
    const relicCard = p1.at(relic, "accessory");
    p1.attach(fingers, host);
    for (let i = 0; i < count; i += 1) {
      p1.attack(host, p2.contender());
      drainChoices(game, "yes");
      resolveTargetChoice(sweep, relicCard);
      p2.passRound();
      game.clashToDamage();
      if (i + 1 < count) {
        p1.endTurn();
        p2.turn("skip");
        p2.endTurn();
        p1.turn("skip");
      }
    }
    expect(relicCard.counters.collection).toBe(count);
    p1.play(grocery);
    p2.passRound();
    if (count === 3) resolveTargetChoice(sweep, p1.contender());
    else expect(game.state.pendingChoices).toHaveLength(0);
    expect(p1.health()).toBe(count === 3 ? 23 : 20);
  },
);
