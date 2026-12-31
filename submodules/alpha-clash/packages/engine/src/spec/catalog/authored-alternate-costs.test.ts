import { expect, it } from "vite-plus/test";
import { getCard, allCards } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { effectiveKeywords } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
import { drainChoices, VANILLA_CLASH } from "./helpers.ts";

const bone = allCards().find((card) => card.cardType === "clash" && card.name.includes("T-Bone"));
if (!bone) throw new Error("Missing T-Bone");
const streak = getCard("ac-st2-003");
const whiteShadow = getCard("ac-ac1-052");

it.each(["ac-ac1-082", "ac-ac1-083"])(
  "%s: named alternate cost works in either selection order without resources",
  (id) => {
    const blink = getCard(id);
    const game = Spec.fromFixture({ playerOne: { hand: [blink], clash: [bone, streak] } });
    const { playerOne: p1, playerTwo: p2 } = game;
    const a = p1.at(bone, "clash");
    const b = p1.at(streak, "clash");
    const source = p1.play(blink, undefined, undefined, undefined, [b, a]);
    expect(game.zone(a)).toBe("oblivion");
    expect(game.zone(b)).toBe("oblivion");
    // 403.3: both cards enter together, so their owner chooses the pile order.
    const arrival = game.state.pendingChoices[0];
    if (arrival?.kind !== "ordering" || arrival.purpose !== "oblivion")
      throw new Error("Missing simultaneous payment order");
    const orderedIds =
      id === "ac-ac1-082" ? [a.instanceId, b.instanceId] : [b.instanceId, a.instanceId];
    game.run({ type: "resolveChoice", playerId: "player-one", choiceId: arrival.id, orderedIds });
    expect(game.state.oblivionOrder["player-one"].slice(0, 2)).toEqual(orderedIds);

    p2.passRound();
    expect(game.zone(source)).toBe("clash");
    expect(effectiveKeywords(game.state, source.instanceId)).toContain("superspeed");
    const healthBefore = p2.health();
    p1.attack(source, p2.contender());
    game.clashToDamage();
    expect(p2.health()).toBeLessThan(healthBefore);
  },
);

it.each(["duplicate", "wrong name", "opponent", "wrong zone", "missing ID"])(
  "Blink rejects %s payment without moving any cards",
  (kind) => {
    const blink = getCard("ac-ac1-082");
    const game = Spec.fromFixture({
      playerOne: { hand: [blink, streak], clash: [bone, streak, VANILLA_CLASH] },
      playerTwo: { clash: [streak] },
    });
    const p1 = game.playerOne;
    const a = p1.at(bone, "clash").instanceId;
    const b =
      kind === "duplicate"
        ? a
        : kind === "wrong name"
          ? p1.at(VANILLA_CLASH, "clash").instanceId
          : kind === "opponent"
            ? game.playerTwo.at(streak, "clash").instanceId
            : kind === "wrong zone"
              ? p1.hand(streak).instanceId
              : "not-a-card";
    const before = structuredClone(game.state);
    expect(
      game.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: p1.hand(blink).instanceId,
        alternateCostCardIds: [a, b],
      }),
    ).toContain("alternate cost requirement");
    expect(game.state).toEqual(before);
  },
);

it("Shadowlight returns one white Shadowlight to hand instead of paying resources", () => {
  const rising = getCard("ac-ac2-014");
  const game = Spec.fromFixture({ playerOne: { hand: [rising], clash: [whiteShadow] } });
  const { playerOne: p1, playerTwo: p2 } = game;
  const payment = p1.at(whiteShadow, "clash");
  const source = p1.play(rising, undefined, undefined, undefined, [payment]);
  expect(game.zone(payment)).toBe("hand");
  p2.passRound();
  expect(game.zone(source)).toBe("clash");
});

it.each(["ac-ac2-014", "ac-st2-003"])(
  "Shadowlight rejects payment with wrong color or name: %s",
  (id) => {
    const rising = getCard("ac-ac2-014");
    const wrong = getCard(id);
    const game = Spec.fromFixture({ playerOne: { hand: [rising], clash: [wrong] } });
    const before = structuredClone(game.state);
    expect(
      game.playerOne.playFail(rising, undefined, undefined, undefined, [
        game.playerOne.at(wrong, "clash"),
      ]),
    ).toContain("alternate cost requirement");
    expect(game.state).toEqual(before);
  },
);

const defeatWitness: AcClashCard = {
  ...VANILLA_CLASH,
  id: "test-defeat-cost-witness",
  name: "T-Bone payment witness",
  abilities: [
    {
      kind: "triggered",
      text: "Defeat: draw one",
      trigger: { event: "defeated" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
it("sending alternate payments does not trigger Defeat", () => {
  const blink = getCard("ac-ac1-082");
  const game = Spec.fromFixture({
    definitions: [defeatWitness],
    playerOne: { hand: [blink], clash: [defeatWitness, streak] },
  });
  const p1 = game.playerOne;
  p1.play(blink, undefined, undefined, undefined, [
    p1.at(defeatWitness, "clash"),
    p1.at(streak, "clash"),
  ]);
  game.resolveOblivionOrder();
  game.playerTwo.passRound();
  expect(p1.handCount()).toBe(0);
});

const addStreak: AcActionCard = {
  id: "test-add-streak",
  name: "Add Streak Counter",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "addCounters",
      counter: "streak",
      amount: 1,
      target: {
        type: "card",
        cardTypes: ["clash"],
        controller: "friendly",
        zones: ["clash"],
        chosen: true,
      },
    },
  ],
};
it.each(["ac-ac1-082", "ac-ac1-083"])(
  "%s: counter tiers depend only on this card and stack at 1, 3, 5, and 10",
  (id) => {
    const blink = getCard(id);
    const game = Spec.fromFixture({
      definitions: [addStreak],
      playerOne: { hand: Array.from({ length: 11 }, () => addStreak), clash: [blink, streak] },
    });
    const { playerOne: p1, playerTwo: p2 } = game;
    const source = p1.at(blink, "clash");
    const mate = p1.at(streak, "clash");
    p1.play(addStreak, mate);
    p2.passRound();
    expect(p1.atk(source)).toBe(3);
    expect(p1.dfn(source)).toBe(2);
    for (let n = 1; n <= 10; n++) {
      p1.play(addStreak, source);
      p2.passRound();
      drainChoices(game, "no");
      expect(p1.atk(source)).toBe(3 + 1 + (n >= 5 ? 2 : 0) + (n >= 10 ? 5 : 0));
      expect(p1.dfn(source)).toBe(2 + 1 + (n >= 5 ? 2 : 0) + (n >= 10 ? 5 : 0));
      expect(effectiveKeywords(game.state, source.instanceId).includes("breakthrough")).toBe(
        n >= 3,
      );
    }
  },
);
