import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";

const quietContender: AcContenderCard = {
  id: "zone-contender",
  name: "Quiet contender",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 1,
  defense: 0,
};

const victim: AcClashCard = {
  id: "zone-cause-victim",
  name: "Zone cause victim",
  cardType: "clash",
  colors: ["black"],
  cost: { total: 0 },
  attack: 0,
  defense: 2,
  abilities: [
    {
      kind: "triggered",
      text: "Defeat: draw one",
      trigger: { event: "defeated" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "Sent: gain three health",
      trigger: { event: "sentToOblivion" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 3 }],
    },
    {
      kind: "triggered",
      text: "Leaves play: draw two",
      trigger: { event: "leavesPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 2 }],
    },
  ],
};
function action(id: string, effects: AcActionCard["effects"]): AcActionCard {
  return {
    id,
    name: id,
    cardType: "action",
    subtype: "basic",
    colors: [],
    cost: { total: 0 },
    effects,
  };
}
const target = {
  type: "card",
  controller: "opponent",
  zones: ["clash"],
  cardTypes: ["clash"],
  chosen: true,
} as const;
const send = action("zone-send", [{ type: "sendToOblivion", target }]);
const damage = action("zone-damage", [
  { type: "dealDamage", target, amount: 2, damageType: "non-clash" },
]);
const bounce = action("zone-bounce", [{ type: "returnToHand", target }]);
const discard = action("zone-discard", [{ type: "discard", controller: "opponent", amount: 1 }]);
const diminish = action("zone-diminish", [{ type: "diminish", controller: "opponent", amount: 1 }]);

it.each([send, damage, bounce])(
  "%s distinguishes send, defeat, and return while firing Leaves Play",
  (effectCard) => {
    const game = Spec.fromFixture({
      definitions: [quietContender, victim, effectCard],
      playerOne: { hand: [effectCard] },
      playerTwo: { contender: quietContender, clash: [victim], health: 10 },
    });
    const { playerOne: p1, playerTwo: p2 } = game;
    const handBefore = p2.handCount();
    p1.play(effectCard, p2.at(victim, "clash"));
    p2.passRound();
    game.resolveTriggerOrder();
    expect(p2.health()).toBe(effectCard === send ? 13 : 10);
    expect(p2.handCount() - handBefore).toBe(effectCard === send ? 2 : 3);
    expect(game.state.sentToOblivionThisTurn["player-two"]).toBe(effectCard === send ? 1 : 0);
    expect(game.state.defeatedThisTurn).toHaveLength(effectCard === damage ? 1 : 0);
  },
);

it.each([discard, diminish])(
  "%s neither fires send triggers nor counts as a send",
  (effectCard) => {
    const game = Spec.fromFixture({
      definitions: [quietContender, victim, effectCard],
      playerOne: { hand: [effectCard] },
      playerTwo: { hand: [victim], deck: [victim], health: 10 },
    });
    game.playerOne.play(effectCard);
    game.playerTwo.passRound();
    game.resolveTriggerOrder();
    expect(game.playerTwo.health()).toBe(10);
    expect(game.state.sentToOblivionThisTurn["player-two"]).toBe(0);
    expect(game.state.defeatedThisTurn).toHaveLength(0);
  },
);

it("resolving an Action and replacing a Clashground do not count as sends", () => {
  const ground = getCard("ac-ac1-026");
  if (ground.cardType !== "clashground") throw new Error("Missing Clashground");
  const replacement = {
    ...ground,
    id: "zone-replacement",
    name: "Zone replacement",
    cost: { total: 0 },
    abilities: [],
  };
  const empty = action("zone-empty", []);
  const game = Spec.fromFixture({
    definitions: [replacement, empty],
    playerOne: { hand: [empty, replacement], clashground: [ground] },
  });
  game.playerOne.play(empty);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  game.playerOne.play(replacement);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  expect(game.state.sentToOblivionThisTurn["player-one"]).toBe(0);
});

it.each([false, true])(
  "Necrotic sends survivors after the Clash, but lethal damage remains defeat: lethal=%s",
  (lethal) => {
    const necrotic: AcClashCard = {
      ...victim,
      id: "zone-necrotic",
      name: "Necrotic attacker",
      attack: lethal ? 2 : 1,
      defense: 3,
      abilities: [],
      keywords: ["necrotic"],
    };
    const game = Spec.fromFixture({
      definitions: [quietContender, victim, necrotic],
      playerOne: { clash: [necrotic] },
      playerTwo: { contender: quietContender, clash: [{ card: victim, ready: false }], health: 10 },
    });
    game.playerOne.attack(necrotic, game.playerTwo.at(victim, "clash"));
    game.clashToDamage();
    game.resolveTriggerOrder();
    expect(game.state.clash).toBeNull();
    expect(game.playerTwo.health()).toBe(lethal ? 10 : 13);
    expect(game.playerTwo.handCount()).toBe(lethal ? 3 : 2);
    expect(game.state.sentToOblivionThisTurn["player-two"]).toBe(lethal ? 0 : 1);
  },
);

it("an explicit send redirected to banishment does not fire a Sent to Oblivion effect", () => {
  const doomed: AcClashCard = {
    ...victim,
    id: "zone-doomed",
    name: "Doomed victim",
    abilities: [
      ...(victim.abilities ?? []),
      {
        kind: "static",
        text: "Banish on leaving play",
        banishOnLeave: { target: { type: "self" } },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [send, doomed],
    playerOne: { hand: [send] },
    playerTwo: { clash: [doomed], health: 10 },
  });
  const card = game.playerTwo.at(doomed, "clash");
  game.playerOne.play(send, card);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  expect(game.zone(card)).toBe("banished");
  expect(game.playerTwo.health()).toBe(10);
  expect(game.playerTwo.handCount()).toBe(2);
  expect(game.state.sentToOblivionThisTurn["player-two"]).toBe(0);
});

it("a borrowed card's send trigger belongs to its last controller while it returns to its owner", () => {
  const borrow = action("zone-borrow", [
    {
      type: "tutor",
      controller: "friendly",
      target: {
        type: "card",
        controller: "opponent",
        zones: ["oblivion"],
        cardTypes: ["clash"],
        chosen: true,
      },
      destination: "clash",
      amount: 1,
    },
  ]);
  const sendFriendly = action("zone-send-friendly", [
    { type: "sendToOblivion", target: { ...target, controller: "friendly" } },
  ]);
  const game = Spec.fromFixture({
    definitions: [quietContender, victim, borrow, sendFriendly],
    playerOne: { contender: quietContender, health: 10, hand: [borrow, sendFriendly] },
    playerTwo: { contender: quietContender, health: 10, oblivion: [victim] },
  });
  game.playerOne.play(borrow, game.playerTwo.at(victim, "oblivion"));
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  const borrowed = game.playerOne.at(victim, "clash");
  game.playerOne.play(sendFriendly, borrowed);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  expect(game.zone(borrowed)).toBe("oblivion");
  expect(borrowed.controller).toBe("player-two");
  expect(game.playerOne.health()).toBe(13);
  expect(game.playerTwo.health()).toBe(10);
  expect(game.playerOne.handCount()).toBe(2);
  expect(game.playerTwo.handCount()).toBe(0);
  expect(game.state.sentToOblivionThisTurn["player-one"]).toBe(1);
  expect(game.state.sentToOblivionThisTurn["player-two"]).toBe(0);
});

it("Cadavros' Minion heals for an explicit send", () => {
  const minion = getCard("ac-ac7-048");
  const game = Spec.fromFixture({
    definitions: [send],
    playerOne: { hand: [send] },
    playerTwo: { health: 10, clash: [minion] },
  });
  game.playerOne.play(send, game.playerTwo.at(minion, "clash"));
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  expect(game.playerTwo.health()).toBe(13);
});

it.each([send, damage, discard, diminish])(
  "Clarity replay distinguishes explicit opposing sends from other Oblivion moves: %s",
  (effectCard) => {
    const clarity = getCard("ac-ac6-008");
    const game = Spec.fromFixture({
      definitions: [victim, quietContender, effectCard],
      playerOne: { hand: [effectCard], oblivion: [clarity], resource: [clarity, clarity, clarity] },
      playerTwo: {
        contender: quietContender,
        clash: [victim],
        hand: [victim],
        deck: [victim, victim, victim, victim],
      },
    });
    const { playerOne: p1, playerTwo: p2 } = game;
    p1.play(
      effectCard,
      effectCard === send || effectCard === damage ? p2.at(victim, "clash") : undefined,
    );
    p2.passRound();
    game.resolveTriggerOrder();
    if (effectCard === send) {
      const replayed = p1.playFromOblivion(clarity);
      p2.passRound();
      game.resolveTriggerOrder();
      expect(game.zone(replayed)).toBe("clash");
    } else {
      expect(p1.playFromOblivionFail(clarity)).toContain("condition isn't currently met");
    }
  },
);

it.each([false, true])(
  "last known granted triggers respect suppression when a card leaves: suppressed=%s",
  (suppressed) => {
    const granted = action("zone-grant", [
      {
        type: "grantAbility",
        target,
        duration: "endOfTurn",
        ability: {
          kind: "triggered",
          text: "Sent: gain two",
          trigger: { event: "sentToOblivion" },
          effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
        },
      },
    ]);
    const suppress = action("zone-suppress", [{ type: "suppressAbilities", target }]);
    const game = Spec.fromFixture({
      definitions: [quietContender, victim, granted, suppress, send],
      playerOne: { hand: [granted, suppress, send] },
      playerTwo: { contender: quietContender, health: 10, clash: [victim] },
    });
    const card = game.playerTwo.at(victim, "clash");
    game.playerOne.play(granted, card);
    game.playerTwo.passRound();
    game.resolveTriggerOrder();
    if (suppressed) {
      game.playerOne.play(suppress, card);
      game.playerTwo.passRound();
      game.resolveTriggerOrder();
    }
    game.playerOne.play(send, card);
    game.playerTwo.passRound();
    game.resolveTriggerOrder();
    expect(game.playerTwo.health()).toBe(suppressed ? 10 : 15);
    expect(game.playerTwo.handCount()).toBe(suppressed ? 0 : 2);
  },
);

it("a send observer reads counters and temporary keywords from before the move", () => {
  const watcher: AcClashCard = {
    ...victim,
    id: "zone-watch",
    name: "Send watcher",
    abilities: [
      {
        kind: "triggered",
        text: "Friendly Superspeed Streak card sent: gain two",
        trigger: { event: "sentToOblivion" },
        observer: { controller: "friendly", hasCounter: "streak", keywords: ["superspeed"] },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
      },
    ],
  };
  const prepare = action("zone-prepare", [
    { type: "addCounters", target, counter: "streak", amount: 1 },
    { type: "gainKeyword", target, keyword: "superspeed", duration: "endOfTurn" },
  ]);
  const game = Spec.fromFixture({
    definitions: [quietContender, victim, watcher, prepare, send],
    playerOne: { hand: [prepare, send] },
    playerTwo: { contender: quietContender, health: 10, clash: [victim, watcher] },
  });
  const card = game.playerTwo.at(victim, "clash");
  game.playerOne.play(prepare, card);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  game.playerOne.play(send, card);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  expect(game.playerTwo.health()).toBe(15);
  expect(card.counters).toEqual({});
});

it.each([false, true])(
  "Rizlac's own revive grants banishment on leaving only for that entry: revived=%s",
  (revived) => {
    const rizlac = getCard("ac-ac3-013");
    const returnFriendly = action("zone-rizlac-return", [
      { type: "returnToHand", target: { ...target, controller: "friendly" } },
    ]);
    const game = Spec.fromFixture({
      definitions: [returnFriendly],
      playerOne: {
        hand: [returnFriendly],
        resource: [rizlac, rizlac],
        ...(revived ? { oblivion: [rizlac] } : { clash: [rizlac] }),
      },
    });
    const card = game.playerOne.at(rizlac, revived ? "oblivion" : "clash");
    if (revived) game.playerOne.activate(card, 1);
    expect(game.zone(card)).toBe("clash");
    game.playerOne.play(returnFriendly, card);
    game.playerTwo.passRound();
    game.resolveTriggerOrder();
    expect(game.zone(card)).toBe(revived ? "banished" : "hand");
  },
);
