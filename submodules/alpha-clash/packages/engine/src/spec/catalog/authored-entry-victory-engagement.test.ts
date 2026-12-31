import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcAccessoryCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const magnate = getCard("ac-ac3-036"),
  sonoro = getCard("ac-ac3-043"),
  conquest = getCard("ac-ac3-066"),
  zhao = getCard("ac-ac3-071");
const body: AcClashCard = {
  id: "entry-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
  affiliation: "rogue",
};
const second: AcClashCard = { ...body, id: "entry-second", name: "Second" };
const weak: AcClashCard = { ...body, id: "entry-weak", name: "Weak", defense: 1, attack: 0 };
const action: AcActionCard = {
  id: "entry-action",
  name: "Action",
  cardType: "action",
  subtype: "basic",
  colors: ["green", "white"],
  cost: { total: 0 },
  effects: [],
};
const weapon: AcAccessoryCard = {
  id: "entry-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 2 },
  attachCost: { black: 3 },
};
const expensive: AcAccessoryCard = {
  ...weapon,
  id: "entry-expensive",
  name: "Expensive",
  cost: { total: 3 },
};
const summon: AcActionCard = {
  ...action,
  id: "entry-summon",
  name: "Summon",
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["clash"],
        zones: ["oblivion"],
        chosen: true,
      },
      destination: "clash",
    },
  ],
};
const engage: AcActionCard = {
  ...action,
  id: "entry-engage",
  name: "Engage",
  effects: [{ type: "engage", target: { type: "card", cardTypes: ["clash"], chosen: true } }],
};
const exhaust: AcActionCard = {
  ...engage,
  id: "entry-exhaust",
  name: "Exhaust",
  effects: [{ type: "exhaust", target: { type: "card", cardTypes: ["clash"], chosen: true } }],
};
const engageAll: AcActionCard = {
  ...engage,
  id: "entry-all",
  name: "Engage All",
  effects: [
    {
      type: "engage",
      target: { type: "card", controller: "opponent", cardTypes: ["clash"], zones: ["clash"] },
    },
  ],
};
function answer(game: Spec, optionId: string) {
  const choice = game.state.pendingChoices[0];
  expect(choice).toBeDefined();
  game.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
}
function target(game: Spec, id: string) {
  const choice = game.state.pendingChoices[0];
  if (choice?.kind !== "target") throw new Error("Expected target choice");
  expect(choice.candidates).toContain(id);
  game.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId: id });
}
function candidates(game: Spec) {
  const choice = game.state.pendingChoices[0];
  if (choice?.kind !== "target") throw new Error("Expected target choice");
  return choice.candidates;
}
function victory(top: AcActionCard | AcClashCard | AcAccessoryCard) {
  const game = Spec.fromFixture({
    definitions: [action, body, weak, weapon],
    playerOne: { clash: [magnate], deck: [top, action, body] },
    playerTwo: { clash: [{ card: weak, ready: false }] },
  });
  game.playerOne.attack(magnate, game.playerTwo.at(weak, "clash"));
  game.clashToDamage();
  return game;
}
it.each([action, weapon])("Magnate's Victory reveals and draws a non-Clash: $name", (top) => {
  const game = victory(top);
  expect(game.playerOne.hand(top).zone).toBe("hand");
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(
    game.state.moveLog.some(
      (log) => log.type === "effect.reveal" && log.public && log.message.includes(top.name),
    ),
  ).toBe(true);
});
it.each(["yes", "no"])("Magnate's Victory offers bottoming a revealed Clash: %s", (accept) => {
  const game = victory(body);
  const top = game.state.deckOrder[game.playerOne.playerId][0];
  expect(game.playerOne.handCount()).toBe(0);
  answer(game, accept);
  const order = game.state.deckOrder[game.playerOne.playerId];
  expect(accept === "yes" ? order.at(-1) : order[0]).toBe(top);
});
it("Magnate does not reveal when it attacks a Contender without defeating a Clash", () => {
  const game = Spec.fromFixture({
    definitions: [action],
    playerOne: { clash: [magnate], deck: [action] },
  });
  game.playerOne.attack(magnate, game.playerTwo.contender());
  game.clashToDamage();
  expect(game.playerOne.handCount()).toBe(0);
  expect(game.state.moveLog.filter((log) => log.type === "effect.reveal")).toHaveLength(0);
});
it("Magnate handles an empty deck without a choice or draw", () => {
  const game = Spec.fromFixture({
    definitions: [weak],
    playerOne: { clash: [magnate], deck: [] },
    playerTwo: { clash: [{ card: weak, ready: false }] },
  });
  game.playerOne.attack(magnate, game.playerTwo.at(weak, "clash"));
  game.clashToDamage();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.handCount()).toBe(0);
});
function entry() {
  return Spec.fromFixture({
    definitions: [action, summon, body, second],
    playerOne: {
      hand: [summon, summon],
      oblivion: [sonoro, second],
      clash: [{ card: body, ready: false }],
      deck: [action],
    },
  });
}
it("Sonoro entering from Oblivion offers a friendly ready target", () => {
  const game = entry();
  game.playerOne.playAndResolve(summon, game.playerOne.at(sonoro, "oblivion"));
  game.resolveTriggerOrder();
  answer(game, "yes");
  target(game, game.playerOne.at(body, "clash").instanceId);
  expect(game.ready(game.playerOne.at(body, "clash"))).toBe(true);
});
it("Sonoro's optional ready may be declined", () => {
  const game = entry();
  game.playerOne.playAndResolve(summon, game.playerOne.at(sonoro, "oblivion"));
  game.resolveTriggerOrder();
  answer(game, "no");
  expect(game.ready(game.playerOne.at(body, "clash"))).toBe(false);
});
it("An existing Sonoro does not trigger when another card returns from Oblivion", () => {
  const game = entry();
  game.playerOne.playAndResolve(summon, game.playerOne.at(sonoro, "oblivion"));
  game.resolveTriggerOrder();
  answer(game, "no");
  game.playerOne.playAndResolve(summon, game.playerOne.at(second, "oblivion"));
  game.resolveTriggerOrder();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.ready(game.playerOne.at(body, "clash"))).toBe(false);
});
it("Sonoro played from hand has no Oblivion-entry trigger", () => {
  const game = Spec.fromFixture({
    definitions: [action, body],
    playerOne: {
      hand: [sonoro],
      resource: [action, action],
      clash: [{ card: body, ready: false }],
    },
  });
  game.playerOne.playAndResolve(sonoro);
  game.resolveTriggerOrder();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.ready(game.playerOne.at(body, "clash"))).toBe(false);
});
it("A copied Sonoro choice has the same ready result", () => {
  const game = entry();
  game.playerOne.playAndResolve(summon, game.playerOne.at(sonoro, "oblivion"));
  game.resolveTriggerOrder();
  answer(game, "yes");
  const copy = Spec.fromState(structuredClone(game.state));
  const id = game.playerOne.at(body, "clash").instanceId;
  target(game, id);
  target(copy, id);
  expect(copy.state).toEqual(game.state);
});
function engagement(activePlayer?: "player-one" | "player-two") {
  return Spec.fromFixture({
    activePlayer,
    definitions: [action, body, second, engage, engageAll, exhaust],
    playerOne: {
      clash: [conquest, body],
      hand: [engage, engage, engageAll, exhaust],
      deck: [action],
    },
    playerTwo: { clash: [body, second], hand: [engage], deck: [action] },
  });
}
it.each([engage, exhaust])(
  "Conquest buffs friendly Clash cards when your effect engages an opposing Clash: $name",
  (spell) => {
    const game = engagement();
    game.playerOne.playAndResolve(spell, game.playerTwo.at(body, "clash"));
    game.resolveTriggerOrder();
    expect(game.playerOne.atk(conquest)).toBe(4);
    expect(game.playerOne.dfn(body)).toBe(9);
    expect(game.playerTwo.atk(body)).toBe(1);
    game.playerOne.endTurn();
    expect(game.playerOne.atk(conquest)).toBe(3);
    expect(game.playerOne.dfn(body)).toBe(8);
  },
);
it("Conquest triggers once per newly engaged opponent, and not for already engaged cards", () => {
  const game = engagement();
  game.playerOne.playAndResolve(engageAll);
  game.resolveTriggerOrder();
  expect(game.playerOne.atk(conquest)).toBe(5);
  expect(game.playerOne.atk(body)).toBe(3);
  game.playerOne.playAndResolve(engage, game.playerTwo.at(body, "clash"));
  game.resolveTriggerOrder();
  expect(game.playerOne.atk(conquest)).toBe(5);
});
it("Conquest does not trigger from engaging your own Clash by an effect", () => {
  const game = engagement();
  game.playerOne.playAndResolve(engage, game.playerOne.at(body, "clash"));
  game.resolveTriggerOrder();
  expect(game.playerOne.atk(conquest)).toBe(3);
});
it("Conquest does not trigger from an opposing player's effect on their own Clash", () => {
  const game = engagement("player-two");
  game.playerTwo.playAndResolve(engage, game.playerTwo.at(body, "clash"));
  game.resolveTriggerOrder();
  expect(game.playerOne.atk(conquest)).toBe(3);
});
it("Conquest does not trigger from an opponent declaring an attack", () => {
  const game = engagement("player-two");
  game.playerTwo.attack(body, game.playerOne.contender());
  expect(game.playerOne.atk(conquest)).toBe(3);
});
function obstruction(withZhao = true) {
  const game = Spec.fromFixture({
    definitions: [body, second, action, weapon, expensive],
    playerOne: { clash: [body], deck: [action] },
    playerTwo: { clash: [zhao, second], accessory: [weapon, expensive], deck: [action] },
  });
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  expect(game.state.clash?.step).toBe("obstruct");
  game.playerTwo.obstruct(withZhao ? [zhao] : [second]);
  return game;
}
it("Zhao's Obstruct attaches a cost-two Weapon to another Rogue without paying its attach cost", () => {
  const game = obstruction();
  answer(game, "yes");
  expect(candidates(game)).toEqual([game.playerTwo.at(weapon, "accessory").instanceId]);
  target(game, game.playerTwo.at(weapon, "accessory").instanceId);
  expect(candidates(game)).toEqual([game.playerTwo.at(second, "clash").instanceId]);
  target(game, game.playerTwo.at(second, "clash").instanceId);
  expect(game.playerTwo.at(weapon, "clash").attachedTo).toBe(
    game.playerTwo.at(second, "clash").instanceId,
  );
});
it("Zhao's Obstruct attachment can be declined", () => {
  const game = obstruction();
  answer(game, "no");
  expect(game.playerTwo.at(weapon, "accessory").attachedTo).toBeUndefined();
});
it("Zhao does not trigger when only another Clash card obstructs", () => {
  const game = obstruction(false);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("A Sonoro played from Oblivion retains its entry origin through copied Standby", () => {
  if (sonoro.cardType !== "clash") throw new Error("Expected Sonoro Clash");
  const replayable: AcClashCard = {
    ...sonoro,
    id: "entry-replay-sonoro",
    replay: { text: "Fixture permission to replay" },
  };
  const game = Spec.fromFixture({
    definitions: [action, body, replayable],
    playerOne: {
      oblivion: [replayable],
      resource: [action, action],
      clash: [{ card: body, ready: false }],
    },
  });
  game.playerOne.playFromOblivion(replayable);
  const copy = Spec.fromState(structuredClone(game.state));
  for (const current of [game, copy]) {
    current.playerTwo.passRound();
    answer(current, "yes");
    target(current, current.playerOne.at(body, "clash").instanceId);
    expect(current.ready(current.playerOne.at(body, "clash"))).toBe(true);
  }
  expect(copy.state).toEqual(game.state);
});
it("Magnate's revealed-Clash choice survives a copied state", () => {
  const game = victory(body),
    copy = Spec.fromState(structuredClone(game.state));
  answer(game, "yes");
  answer(copy, "yes");
  expect(copy.state).toEqual(game.state);
});
it.each(["engage", "exhaust"] as const)(
  "Conquest does not count a %s cost as a card effect",
  (kind) => {
    const costCard: AcClashCard = {
      ...second,
      id: `entry-cost-${kind}`,
      abilities: [
        {
          kind: "activated",
          text: "Fixture cost",
          cost: {
            kind,
            target: {
              type: "card",
              controller: "opponent",
              cardTypes: ["clash"],
              zones: ["clash"],
            },
          },
          effects: [],
        },
      ],
    };
    const game = Spec.fromFixture({
      definitions: [body, costCard],
      playerOne: { clash: [conquest, costCard] },
      playerTwo: { clash: [body] },
    });
    game.playerOne.activate(costCard, 0);
    expect(game.ready(game.playerTwo.at(body, "clash"))).toBe(false);
    expect(game.playerOne.atk(conquest)).toBe(3);
  },
);
it("Zhao excludes another Clash without the Rogue affiliation", () => {
  const nonRogue: AcClashCard = { ...second, id: "entry-nonrogue", affiliation: "alpha" };
  const game = Spec.fromFixture({
    definitions: [body, nonRogue, weapon],
    playerOne: { clash: [body] },
    playerTwo: { clash: [zhao, nonRogue], accessory: [weapon] },
  });
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  expect(game.state.clash?.step).toBe("obstruct");
  game.playerTwo.obstruct([zhao]);
  answer(game, "yes");
  target(game, game.playerTwo.at(weapon, "accessory").instanceId);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerTwo.at(weapon, "accessory").attachedTo).toBeUndefined();
});
it("Zhao's free attachment still obeys the chosen Weapon's host restriction", () => {
  const restricted: AcAccessoryCard = {
    ...weapon,
    id: "entry-restricted",
    subtype: "weapon",
    attachRestriction: {
      text: "Only Alpha Hunters",
      host: { type: "card", cardTypes: ["clash"], affiliations: ["alpha-hunter"] },
    },
  };
  const game = Spec.fromFixture({
    definitions: [body, second, restricted],
    playerOne: { clash: [body] },
    playerTwo: { clash: [zhao, second], accessory: [restricted] },
  });
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  expect(game.state.clash?.step).toBe("obstruct");
  game.playerTwo.obstruct([zhao]);
  answer(game, "yes");
  target(game, game.playerTwo.at(restricted, "accessory").instanceId);
  target(game, game.playerTwo.at(second, "clash").instanceId);
  expect(game.playerTwo.at(restricted, "accessory").attachedTo).toBeUndefined();
});
