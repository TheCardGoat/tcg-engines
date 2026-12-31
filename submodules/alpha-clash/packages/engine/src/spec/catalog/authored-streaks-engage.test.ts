import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const engage = getCard("ac-ac1-091");
const body: AcClashCard = {
  id: "engage-first",
  name: "First",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const second: AcClashCard = { ...body, id: "engage-second", name: "Second" };
const third: AcClashCard = { ...body, id: "engage-third", name: "Third" };
const resource: AcActionCard = {
  id: "engage-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const bounce: AcActionCard = {
  ...resource,
  id: "engage-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const negate: AcActionCard = {
  ...bounce,
  id: "engage-negate",
  name: "Negate",
  effects: [{ type: "negate" }],
};
function setup(card = engage) {
  return Spec.fromFixture({
    definitions: [body, second, third, resource, bounce, negate],
    playerOne: { clash: [body, second, third], hand: [card], resource: [resource, resource] },
    playerTwo: { clash: [body], hand: [bounce, negate] },
  });
}
function settle(game: Spec) {
  for (let n = 0; n < 20 && game.state.responseWindow && !game.state.pendingChoices.length; n++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
it.each([0, 1, 2])("Streaks, Engage declares %s distinct friendly targets", (amount) => {
  const game = setup();
  const targets = [game.playerOne.at(body, "clash"), game.playerOne.at(second, "clash")].slice(
    0,
    amount,
  );
  game.playerOne.play(engage, targets[0], undefined, targets.slice(1));
  expect(game.playerOne.at(body, "clash").counters.streak ?? 0).toBe(0);
  settle(game);
  expect(game.playerOne.at(body, "clash").counters.streak ?? 0).toBe(amount > 0 ? 1 : 0);
  expect(game.playerOne.at(second, "clash").counters.streak ?? 0).toBe(amount > 1 ? 1 : 0);
  expect(game.playerOne.at(third, "clash").counters.streak ?? 0).toBe(0);
  expect(game.playerOne.at(engage, "oblivion").zone).toBe("oblivion");
});
it("zero targets are legal even with no friendly Clash cards", () => {
  const game = Spec.fromFixture({
    definitions: [resource],
    playerOne: { hand: [engage], resource: [resource, resource] },
  });
  game.playerOne.play(engage);
  settle(game);
  expect(game.playerOne.at(engage, "oblivion").zone).toBe("oblivion");
});
it("too many, duplicate, opposing, and Contender targets reject atomically", () => {
  const game = setup();
  const one = game.playerOne.at(body, "clash");
  const two = game.playerOne.at(second, "clash");
  const before = structuredClone(game.state);
  for (const targets of [
    [one, one],
    [one, two, game.playerOne.at(third, "clash")],
    [one, game.playerTwo.at(body, "clash")],
    [one, game.playerOne.contender()],
  ]) {
    expect(
      game.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: game.playerOne.hand(engage).instanceId,
        targetId: targets[0].instanceId,
        targetIds: targets.slice(1).map((card) => card.instanceId),
      }),
    ).toBeTruthy();
    expect(game.state).toEqual(before);
  }
});
it("a supplied targetIds list may declare targets without targetId", () => {
  const game = setup();
  game.run({
    type: "playCard",
    playerId: "player-one",
    cardId: game.playerOne.hand(engage).instanceId,
    targetIds: [
      game.playerOne.at(second, "clash").instanceId,
      game.playerOne.at(third, "clash").instanceId,
    ],
  });
  settle(game);
  expect(game.playerOne.at(body, "clash").counters.streak ?? 0).toBe(0);
  expect(game.playerOne.at(second, "clash").counters.streak).toBe(1);
  expect(game.playerOne.at(third, "clash").counters.streak).toBe(1);
});
it("a copied Standby play retains both declared targets", () => {
  const original = setup();
  original.playerOne.play(engage, original.playerOne.at(body, "clash"), undefined, [
    original.playerOne.at(second, "clash"),
  ]);
  const game = Spec.fromState(structuredClone(original.state));
  settle(game);
  expect(game.playerOne.at(body, "clash").counters.streak).toBe(1);
  expect(game.playerOne.at(second, "clash").counters.streak).toBe(1);
  expect(original.playerOne.at(body, "clash").counters.streak ?? 0).toBe(0);
});
it("one target becoming illegal leaves the other target's counter intact", () => {
  const game = setup();
  game.playerOne.play(engage, game.playerOne.at(body, "clash"), undefined, [
    game.playerOne.at(second, "clash"),
  ]);
  game.playerTwo.respond(bounce, game.playerOne.at(body, "clash"));
  settle(game);
  expect(game.playerOne.hand(body).counters.streak ?? 0).toBe(0);
  expect(game.playerOne.at(second, "clash").counters.streak).toBe(1);
  expect(game.playerOne.at(third, "clash").counters.streak ?? 0).toBe(0);
});
it("negating Engage does not place any counters", () => {
  const game = setup();
  game.playerOne.play(engage, game.playerOne.at(body, "clash"), undefined, [
    game.playerOne.at(second, "clash"),
  ]);
  game.playerTwo.respond(negate);
  settle(game);
  expect(game.playerOne.at(body, "clash").counters.streak ?? 0).toBe(0);
  expect(game.playerOne.at(second, "clash").counters.streak ?? 0).toBe(0);
});
it("a valid declaration with insufficient payment leaves state unchanged", () => {
  const game = Spec.fromFixture({
    definitions: [body, resource],
    playerOne: { hand: [engage], clash: [body], resource: [resource] },
  });
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(engage, game.playerOne.at(body, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("target declarations enforce Safeguard", () => {
  const protectedBody: AcClashCard = { ...body, keywords: ["safeguard"] };
  const attackTargets: AcActionCard = {
    ...resource,
    id: "engage-opposing",
    name: "Opposing Targets",
    targetDeclaration: {
      min: 0,
      max: 2,
      target: { type: "card", cardTypes: ["clash"], controller: "opponent", zones: ["clash"] },
    },
    effects: [
      {
        type: "addCounters",
        counter: "streak",
        amount: 1,
        target: {
          type: "selected",
          selector: {
            type: "card",
            cardTypes: ["clash"],
            controller: "opponent",
            zones: ["clash"],
          },
        },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [protectedBody, attackTargets],
    playerOne: { hand: [attackTargets] },
    playerTwo: { clash: [protectedBody] },
  });
  const before = structuredClone(game.state);
  expect(
    game.playerOne.playFail(attackTargets, game.playerTwo.at(protectedBody, "clash")),
  ).toBeTruthy();
  expect(game.state).toEqual(before);
});

it("a target gaining Safeguard in response is skipped without replacing it", () => {
  const protection: AcActionCard = {
    ...bounce,
    id: "engage-protect",
    name: "Protection",
    effects: [
      {
        type: "gainKeyword",
        keyword: "safeguard",
        duration: "endOfTurn",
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
  const selector = {
    type: "card",
    cardTypes: ["clash"],
    controller: "opponent",
    zones: ["clash"],
  } satisfies Extract<import("@tcg/alpha-clash-types").AcTarget, { type: "card" }>;
  const action: AcActionCard = {
    ...resource,
    id: "engage-guarded",
    name: "Guarded Targets",
    targetDeclaration: { min: 0, max: 2, target: selector },
    effects: [
      { type: "addCounters", counter: "streak", amount: 1, target: { type: "selected", selector } },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [body, second, resource, protection, action],
    playerOne: { hand: [action] },
    playerTwo: { clash: [body, second], hand: [protection] },
  });
  game.playerOne.play(action, game.playerTwo.at(body, "clash"), undefined, [
    game.playerTwo.at(second, "clash"),
  ]);
  game.playerTwo.respond(protection, game.playerTwo.at(body, "clash"));
  settle(game);
  expect(game.playerTwo.at(body, "clash").counters.streak ?? 0).toBe(0);
  expect(game.playerTwo.at(second, "clash").counters.streak).toBe(1);
});
const multiTargetSelector = {
  type: "card",
  cardTypes: ["clash"],
  controller: "friendly",
  zones: ["clash"],
} satisfies Extract<import("@tcg/alpha-clash-types").AcTarget, { type: "card" }>;
const multi: AcActionCard = {
  ...resource,
  id: "engage-multi",
  name: "Multi",
  targetDeclaration: { min: 0, max: 2, target: multiTargetSelector },
  effects: [
    {
      type: "addCounters",
      counter: "streak",
      amount: 1,
      target: { type: "selected", selector: multiTargetSelector },
    },
  ],
};
it("Quick Action responses preserve their declared target list", () => {
  const quick: AcActionCard = {
    ...multi,
    id: "engage-quick",
    subtype: "quick",
    counterTags: ["counter-play"],
  };
  const game = Spec.fromFixture({
    definitions: [body, second, resource, quick],
    playerOne: { hand: [resource] },
    playerTwo: { hand: [quick], clash: [body, second] },
  });
  game.playerOne.play(resource);
  game.run({
    type: "respond",
    playerId: "player-two",
    cardId: game.playerTwo.hand(quick).instanceId,
    targetIds: [
      game.playerTwo.at(body, "clash").instanceId,
      game.playerTwo.at(second, "clash").instanceId,
    ],
  });
  settle(game);
  expect(game.playerTwo.at(body, "clash").counters.streak).toBe(1);
  expect(game.playerTwo.at(second, "clash").counters.streak).toBe(1);
});
it("Clash Buffs mark every declared target and reject a later repeated target", () => {
  const buff: AcActionCard = { ...multi, id: "engage-buff", subtype: "clash-buff" };
  const game = Spec.fromFixture({
    definitions: [body, second, third, buff],
    playerOne: { hand: [buff, buff], clash: [body, second, third] },
  });
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  game.playerOne.playAndResolve(buff, game.playerOne.at(body, "clash"), undefined, [
    game.playerOne.at(second, "clash"),
  ]);
  expect(game.playerOne.at(body, "clash").counters.streak).toBe(1);
  expect(game.playerOne.at(second, "clash").counters.streak).toBe(1);
  game.clashToDamage();
  game.playerOne.attack(third, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  const before = structuredClone(game.state);
  expect(
    game.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: game.playerOne.hand(buff).instanceId,
      targetId: game.playerOne.at(third, "clash").instanceId,
      targetIds: [game.playerOne.at(second, "clash").instanceId],
    }),
  ).toBeTruthy();
  expect(game.state).toEqual(before);
});
