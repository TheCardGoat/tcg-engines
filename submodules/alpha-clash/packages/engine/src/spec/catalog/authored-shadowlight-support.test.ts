import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { effectiveKeywords, keywordValue } from "../../state.ts";
import { Spec } from "../../testing/index.ts";
const umbral = getCard("ac-ac4-019"),
  lustrous = getCard("ac-ac4-073"),
  radiant = getCard("ac-ac4-074"),
  recovering = getCard("ac-ac4-075");
const hero: AcContenderCard = {
  id: "shadow-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["black", "white"],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "shadow-body",
  name: "Alpha",
  cardType: "clash",
  colors: [],
  affiliation: "alpha",
  cost: { total: 0 },
  attack: 2,
  defense: 20,
};
const equal: AcClashCard = { ...body, id: "shadow-equal", name: "Equal", attack: 3 };
const strong: AcClashCard = { ...body, id: "shadow-strong", name: "Strong", attack: 4 };
const rogue: AcClashCard = { ...body, id: "shadow-rogue", name: "Rogue", affiliation: "rogue" };
const veteran: AcClashCard = {
  ...body,
  id: "shadow-veteran",
  name: "Veteran",
  keywords: ["recover"],
  keywordValues: { recover: 3 },
};
const newcomer: AcClashCard = { ...body, id: "shadow-new", name: "New" };
const resource: AcActionCard = {
  id: "shadow-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black", "white"],
  cost: { total: 0 },
  effects: [],
};
const wrong: AcActionCard = { ...resource, id: "shadow-red", name: "Red", colors: ["red"] };
const bounce: AcActionCard = {
  ...resource,
  id: "shadow-bounce",
  name: "Bounce",
  effects: [{ type: "returnToHand", target: { type: "card", cardTypes: ["clash"], chosen: true } }],
};
const buff: AcActionCard = {
  ...resource,
  id: "shadow-buff",
  name: "Buff",
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
      attack: 2,
      defense: 0,
      duration: "endOfTurn",
    },
  ],
};
const debuff: AcActionCard = {
  ...buff,
  id: "shadow-debuff",
  name: "Debuff",
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
      attack: -2,
      defense: 0,
      duration: "endOfTurn",
    },
  ],
};
const demand: AcClashCard = {
  ...body,
  id: "shadow-demand",
  name: "Demand",
  abilities: [
    {
      kind: "activated",
      text: "Counter: require self to obstruct.",
      counter: "attack",
      effects: [{ type: "requireObstruction", target: { type: "self" } }],
    },
  ],
};
const all = [
  hero,
  body,
  equal,
  strong,
  rogue,
  veteran,
  newcomer,
  resource,
  wrong,
  bounce,
  buff,
  debuff,
  demand,
];
function answer(game: Spec, optionId: string) {
  const c = game.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
}
function umbralGame(
  open = false,
  activePlayer: "player-one" | "player-two" = "player-one",
  red = false,
) {
  return Spec.fromFixture({
    portalOpen: open,
    activePlayer,
    definitions: all,
    playerOne: {
      contender: hero,
      clash: [umbral],
      resource: [red ? wrong : resource],
      hand: [bounce],
    },
    playerTwo: { contender: hero, hand: [bounce] },
  });
}
it("Umbral Agent pays black to return itself while Portal is closed", () => {
  const game = umbralGame();
  game.playerOne.activate(umbral);
  expect(game.playerOne.zone(umbral)).toBe("hand");
  expect(game.playerOne.at(resource, "resource").ready).toBe(false);
});
it("Umbral Agent open-Portal activation preserves its resource", () => {
  const game = umbralGame(true);
  expect(game.playerOne.activateFail(umbral)).toContain("condition");
  expect(game.playerOne.at(resource, "resource").ready).toBe(true);
  expect(game.playerOne.zone(umbral)).toBe("clash");
});
it("Umbral Agent cannot pay with red", () => {
  const game = umbralGame(false, "player-one", true);
  expect(game.playerOne.activateFail(umbral)).toContain("black");
  expect(game.playerOne.at(wrong, "resource").ready).toBe(true);
});
it("Umbral Agent activation requires its own Primary Phase", () => {
  const game = umbralGame(false, "player-two");
  expect(game.playerOne.activateFail(umbral)).toContain("Primary");
});
it.each(["player-one", "player-two"] as const)(
  "Open Portal protects Umbral against bounce by %s",
  (seat) => {
    const game = umbralGame(true, seat);
    game.asPlayer(seat).playAndResolve(bounce, game.playerOne.at(umbral, "clash"));
    expect(game.playerOne.zone(umbral)).toBe("clash");
  },
);
it("Closed Portal permits opponent to return Umbral", () => {
  const game = umbralGame(false, "player-two");
  game.playerTwo.playAndResolve(bounce, game.playerOne.at(umbral, "clash"));
  expect(game.playerOne.zone(umbral)).toBe("hand");
});
function radiantGame(blocker = body) {
  return Spec.fromFixture({
    definitions: [...all, blocker],
    playerOne: { contender: hero, clash: [radiant], hand: [buff, debuff] },
    playerTwo: { contender: hero, clash: [blocker] },
  });
}
function counterPass(game: Spec) {
  while (game.state.responseWindow) {
    game.asPlayer(game.state.responseWindow.openFor).passRound();
  }
}
it.each([body, equal, strong])(
  "Radiant compares %s attack with initial attack three",
  (blocker) => {
    const game = radiantGame(blocker);
    game.playerOne.attack(radiant, game.playerTwo.contender());
    counterPass(game);
    if (blocker.attack < 3)
      expect(game.playerTwo.obstructFail([blocker])).toContain("can't obstruct");
    else game.playerTwo.obstruct([blocker]);
  },
);
it("Radiant allows a buffed low initial-attack obstructor", () => {
  const game = radiantGame();
  game.playerOne.playAndResolve(buff, game.playerTwo.at(body, "clash"));
  game.playerOne.attack(radiant, game.playerTwo.contender());
  counterPass(game);
  game.playerTwo.obstruct([body]);
});
it("Radiant rejects a debuffed high initial-attack obstructor", () => {
  const game = radiantGame(strong);
  game.playerOne.playAndResolve(debuff, game.playerTwo.at(strong, "clash"));
  game.playerOne.attack(radiant, game.playerTwo.contender());
  counterPass(game);
  expect(game.playerTwo.obstructFail([strong])).toContain("can't obstruct");
});
it("Buffing Radiant does not increase its initial attack obstruction threshold", () => {
  const game = radiantGame(equal);
  game.playerOne.playAndResolve(buff, radiant);
  game.playerOne.attack(radiant, game.playerTwo.contender());
  counterPass(game);
  game.playerTwo.obstruct([equal]);
});
it("Required obstruction also respects Radiant's guard when defender passes", () => {
  const game = radiantGame(demand);
  game.playerOne.attack(radiant, game.playerTwo.contender());
  game.playerTwo.activate(demand);
  while (game.state.standby.length && game.state.responseWindow)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(27);
  expect(game.playerTwo.at(demand, "clash").ready).toBe(true);
});
function lustrousGame() {
  const game = Spec.fromFixture({
    definitions: all,
    playerOne: {
      contender: hero,
      clash: [body],
      hand: [lustrous],
      resource: [resource, resource],
      deck: [resource],
    },
    playerTwo: { contender: hero, clash: [body, rogue], deck: [resource] },
  });
  game.playerOne.playAndResolve(lustrous);
  answer(game, game.playerOne.at(body, "clash").instanceId);
  return game;
}
it("Lustrous Enter prevents Alpha obstruction only on its selected friendly Clash", () => {
  const game = lustrousGame();
  game.playerOne.attack(game.playerOne.at(body, "clash"), game.playerTwo.contender());
  counterPass(game);
  expect(game.playerTwo.obstructFail([game.playerTwo.at(body, "clash")])).toContain(
    "can't obstruct",
  );
  game.playerTwo.obstruct([rogue]);
});
it("Lustrous obstruction restriction expires after its controller's turn", () => {
  const game = lustrousGame();
  game.playerOne.endTurn();
  game.playerTwo.passRound();
  game.playerTwo.endTurn();
  game.playerOne.passRound();
  game.playerOne.attack(game.playerOne.at(body, "clash"), game.playerTwo.contender());
  counterPass(game);
  game.playerTwo.obstruct([game.playerTwo.at(body, "clash")]);
});
function recoverGame() {
  return Spec.fromFixture({
    definitions: all,
    playerOne: {
      contender: hero,
      health: 20,
      clash: [recovering, body, rogue, veteran],
      hand: [newcomer],
      deck: [resource],
    },
    playerTwo: { contender: hero, clash: [body], deck: [resource] },
  });
}
it("Recovering grants Recover only to other current friendly Alpha Clash cards", () => {
  const game = recoverGame();
  game.playerOne.attack(recovering, game.playerTwo.contender());
  game.clashToDamage();
  expect(game.playerOne.health()).toBe(20);
  expect(keywordValue(game.state, game.playerOne.at(body, "clash").instanceId, "recover")).toBe(1);
  expect(keywordValue(game.state, game.playerOne.at(veteran, "clash").instanceId, "recover")).toBe(
    3,
  );
  expect(effectiveKeywords(game.state, game.playerOne.at(rogue, "clash").instanceId)).not.toContain(
    "recover",
  );
  expect(effectiveKeywords(game.state, game.playerTwo.at(body, "clash").instanceId)).not.toContain(
    "recover",
  );
  game.playerOne.playAndResolve(newcomer);
  expect(
    effectiveKeywords(game.state, game.playerOne.at(newcomer, "clash").instanceId),
  ).not.toContain("recover");
  game.playerOne.attack(game.playerOne.at(body, "clash"), game.playerTwo.contender());
  game.clashToDamage();
  expect(game.playerOne.health()).toBe(21);
  game.playerOne.endTurn();
  expect(effectiveKeywords(game.state, game.playerOne.at(body, "clash").instanceId)).not.toContain(
    "recover",
  );
});
