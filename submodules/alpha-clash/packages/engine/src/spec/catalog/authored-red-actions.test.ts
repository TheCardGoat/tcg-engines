import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcCardDefinition,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const solar = getCard("ac-ac1-111");
const deflect = getCard("ac-ac1-115");
const affliction = getCard("ac-ac1-116");
const piercing = getCard("ac-ac1-117");
const explosion = getCard("ac-ac1-120");
const hero: AcContenderCard = {
  id: "red-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["red"],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "red-body",
  name: "Attacker",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 9,
};
const other: AcClashCard = { ...body, id: "red-other", name: "Other" };
const resource: AcActionCard = {
  id: "red-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const buff: AcActionCard = {
  ...resource,
  id: "red-buff",
  name: "Buff",
  subtype: "quick",
  counterTags: ["counter-play", "counter-trap"],
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "friendly",
        chosen: true,
      },
      attack: 2,
      duration: "endOfTurn",
    },
  ],
};
const negate: AcActionCard = {
  ...buff,
  id: "red-negate",
  name: "Negate",
  effects: [{ type: "negate" }],
};
function settle(game: Spec) {
  for (let n = 0; n < 20 && game.state.responseWindow && !game.state.pendingChoices.length; n++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
function counter(card: AcCardDefinition, clash = body) {
  return Spec.fromFixture({
    definitions: [hero, resource, clash, other, buff, negate],
    playerOne: { contender: hero, health: 20, clash: [clash, other], hand: [buff, negate] },
    playerTwo: {
      contender: hero,
      health: 20,
      clash: [other],
      hand: card.cardType === "action" ? [card] : [],
      accessory: card.cardType === "accessory" ? [{ card, faceDown: true, setOnTurn: 1 }] : [],
      resource: [resource, resource, resource],
    },
  });
}
function attack(game: Spec, clash = body) {
  game.playerOne.attack(clash, game.playerTwo.contender());
}
it("Solar Flare sends its target without a Defeat and ends the clash", () => {
  const game = counter(solar);
  attack(game);
  game.playerTwo.respond(solar, game.playerOne.at(body, "clash"));
  settle(game);
  expect(game.playerOne.at(body, "oblivion").zone).toBe("oblivion");
  expect(game.state.sentToOblivionThisTurn["player-one"]).toBe(1);
  expect(game.state.defeatedThisTurn).toHaveLength(0);
  expect(game.state.clash).toBeNull();
  expect(game.playerTwo.health()).toBe(20);
});
it("Solar Flare rechecks current attack after a later buff response", () => {
  const game = counter(solar);
  attack(game);
  game.playerTwo.respond(solar, game.playerOne.at(body, "clash"));
  game.playerOne.respond(buff, game.playerOne.at(body, "clash"));
  settle(game);
  expect(game.playerOne.atk(body)).toBe(4);
  expect(game.playerOne.at(body, "clash").zone).toBe("clash");
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(16);
});
it("Solar Flare rejects attack three and accepts negative current attack", () => {
  for (const attackValue of [3, -1]) {
    const clash = { ...body, attack: attackValue };
    const game = counter(solar, clash);
    attack(game, clash);
    if (attackValue === 3) {
      const before = structuredClone(game.state);
      expect(game.playerTwo.respondFail(solar, game.playerOne.at(clash, "clash"))).toBeTruthy();
      expect(game.state).toEqual(before);
    } else {
      game.playerTwo.respond(solar, game.playerOne.at(clash, "clash"));
      settle(game);
      expect(game.playerOne.at(clash, "oblivion").zone).toBe("oblivion");
    }
  }
});
it("Solar Flare respects a send guard", () => {
  const clash: AcClashCard = {
    ...body,
    abilities: [
      {
        kind: "static",
        text: "Cannot be sent.",
        moveGuard: { target: { type: "source" }, destinations: ["oblivion"] },
      },
    ],
  };
  const game = counter(solar, clash);
  attack(game, clash);
  game.playerTwo.respond(solar, game.playerOne.at(clash, "clash"));
  settle(game);
  expect(game.playerOne.at(clash, "clash").zone).toBe("clash");
  expect(game.state.sentToOblivionThisTurn["player-one"]).toBe(0);
});
it.each([solar, piercing])(
  "$name rejects non-attacking Clash and attacking Contender targets atomically",
  (card) => {
    const game = counter(card);
    attack(game);
    const before = structuredClone(game.state);
    expect(game.playerTwo.respondFail(card, game.playerOne.at(other, "clash"))).toBeTruthy();
    expect(game.state).toEqual(before);
    const contender = counter(card);
    contender.playerOne.attack(contender.playerOne.contender(), contender.playerTwo.contender());
    expect(contender.playerTwo.respondFail(card, contender.playerOne.contender())).toBeTruthy();
  },
);
it("Piercing Strike deals non-clash damage that can defeat an attacker", () => {
  const clash = { ...body, defense: 2 };
  const game = counter(piercing, clash);
  attack(game, clash);
  game.playerTwo.respond(piercing, game.playerOne.at(clash, "clash"));
  settle(game);
  expect(game.playerOne.at(clash, "oblivion").zone).toBe("oblivion");
  expect(game.state.defeatedThisTurn).toHaveLength(1);
  expect(game.state.sentToOblivionThisTurn["player-one"]).toBe(0);
  expect(game.state.clash).toBeNull();
});
it("Piercing Strike damages only the selected attacker", () => {
  const game = counter(piercing);
  attack(game);
  game.playerTwo.respond(piercing, game.playerOne.at(body, "clash"));
  settle(game);
  expect(game.playerOne.at(body, "clash").phaseDamage).toBe(2);
  expect(game.playerOne.at(other, "clash").phaseDamage).toBe(0);
  game.clashToDamage();
  expect(game.playerOne.at(body, "clash").phaseDamage).toBe(0);
});
it.each(["player-one", "player-two"] as const)(
  "Deflect can select %s Contender and prevents both sides' clash damage",
  (player) => {
    const game = counter(deflect);
    attack(game);
    game.playerTwo.respond(deflect, game.asPlayer(player).contender());
    settle(game);
    expect(game.asPlayer(player).health()).toBe(18);
    game.playerTwo.obstruct([other]);
    game.clashToDamage();
    expect(game.playerOne.at(body, "clash").zone).toBe("clash");
    expect(game.playerTwo.at(other, "clash").zone).toBe("clash");
    expect(game.playerOne.health()).toBe(player === "player-one" ? 18 : 20);
    expect(game.playerTwo.health()).toBe(player === "player-two" ? 18 : 20);
  },
);
it("Deflect rejects a Clash target without paying", () => {
  const game = counter(deflect);
  attack(game);
  const before = structuredClone(game.state);
  expect(game.playerTwo.respondFail(deflect, game.playerOne.at(body, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("negating Deflect prevents its damage and its prevention", () => {
  const game = counter(deflect);
  attack(game);
  game.playerTwo.respond(deflect, game.playerOne.contender());
  game.playerOne.respond(negate);
  settle(game);
  game.clashToDamage();
  expect(game.playerOne.health()).toBe(20);
  expect(game.playerTwo.health()).toBe(18);
});
function basic() {
  return Spec.fromFixture({
    definitions: [hero, resource, body, other],
    playerOne: {
      contender: hero,
      health: 20,
      clash: [body],
      hand: [affliction],
      resource: [resource],
    },
    playerTwo: { contender: hero, clash: [other] },
  });
}
it("Affliction buffs a friendly Clash then damages its Contender and expires", () => {
  const game = basic();
  game.playerOne.play(affliction, game.playerOne.at(body, "clash"));
  settle(game);
  expect(game.playerOne.atk(body)).toBe(3);
  expect(game.playerOne.dfn(body)).toBe(10);
  expect(game.playerOne.health()).toBe(19);
  game.playerOne.endTurn();
  expect(game.playerOne.atk(body)).toBe(2);
  expect(game.playerOne.dfn(body)).toBe(9);
});
it("Affliction buffs its Contender before the self-damage checks defense", () => {
  const game = basic();
  game.playerOne.play(affliction, game.playerOne.contender());
  settle(game);
  expect(game.playerOne.atk(game.playerOne.contender())).toBe(1);
  expect(game.playerOne.health()).toBe(20);
});
it("Affliction rejects opposing targets atomically", () => {
  const game = basic();
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(affliction, game.playerTwo.at(other, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
});
function clashBuff(contender = hero) {
  const game = Spec.fromFixture({
    definitions: [contender, body, other, resource],
    playerOne: { contender, hand: [explosion], clash: [body], deck: [resource] },
    playerTwo: { contender: hero, clash: [other] },
  });
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  return game;
}
function answer(game: Spec, value: string) {
  const choice = game.state.pendingChoices[0];
  if (!choice) throw new Error("Missing draw choice");
  game.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: value,
  });
  settle(game);
}
it("Energy Explosion needs red color but no faction symbol and copies its optional draw", () => {
  const game = clashBuff({ ...hero, symbols: [] });
  game.playerOne.playAndResolve(explosion, game.playerOne.at(body, "clash"));
  expect(game.playerOne.atk(body)).toBe(4);
  expect(game.playerOne.dfn(body)).toBe(11);
  const copy = Spec.fromState(structuredClone(game.state));
  answer(copy, "yes");
  expect(copy.playerOne.handCount()).toBe(1);
  answer(game, "no");
  expect(game.playerOne.handCount()).toBe(0);
  game.clashToDamage();
  game.playerOne.endTurn();
  expect(game.playerOne.atk(body)).toBe(2);
});
it("Energy Explosion can buff a friendly Contender", () => {
  const game = clashBuff();
  game.playerOne.playAndResolve(explosion, game.playerOne.contender());
  expect(game.playerOne.atk(game.playerOne.contender())).toBe(2);
  answer(game, "no");
  game.clashToDamage();
});
it("Energy Explosion rejects wrong color and opposing targets atomically", () => {
  const wrong = clashBuff({ ...hero, colors: ["blue"] });
  const before = structuredClone(wrong.state);
  expect(wrong.playerOne.playFail(explosion, wrong.playerOne.at(body, "clash"))).toBeTruthy();
  expect(wrong.state).toEqual(before);
  const game = clashBuff();
  const state = structuredClone(game.state);
  expect(game.playerOne.playFail(explosion, game.playerTwo.at(other, "clash"))).toBeTruthy();
  expect(game.state).toEqual(state);
});
it("Deflect's prevention does not carry into the next clash", () => {
  const game = counter(deflect);
  attack(game);
  game.playerTwo.respond(deflect, game.playerOne.contender());
  settle(game);
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(20);
  game.playerOne.attack(other, game.playerTwo.contender());
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(18);
});
it("Piercing Strike respects non-clash damage protection", () => {
  const clash: AcClashCard = {
    ...body,
    defense: 2,
    abilities: [
      {
        kind: "static",
        text: "Cannot be dealt non-clash damage.",
        preventDamage: { target: { type: "source" }, damageType: "non-clash" },
      },
    ],
  };
  const game = counter(piercing, clash);
  attack(game, clash);
  game.playerTwo.respond(piercing, game.playerOne.at(clash, "clash"));
  settle(game);
  expect(game.playerOne.at(clash, "clash").phaseDamage).toBe(0);
  expect(game.state.defeatedThisTurn).toHaveLength(0);
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(18);
});
