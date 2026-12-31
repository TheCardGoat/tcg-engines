import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const surprise = getCard("ac-ac1-013");
const assistance = getCard("ac-ac1-014");
const missile = getCard("ac-ac1-020");
const support = getCard("ac-ac1-021");
const black: AcActionCard = {
  id: "missing-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const hero: AcContenderCard = {
  id: "missing-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["black"],
  health: 30,
  attack: 0,
  defense: 0,
};
const rival = { ...hero, id: "missing-rival", name: "Rival", colors: ["white"] as const };
const attacker: AcClashCard = {
  id: "missing-attacker",
  name: "Attacker",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 4,
  defense: 9,
};
const other: AcClashCard = { ...attacker, id: "missing-other", name: "Other" };
const weapon: AcAccessoryCard = {
  id: "missing-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
};
const cw: AcAccessoryCard = {
  ...weapon,
  id: "missing-cw",
  name: "Contender Weapon",
  subtype: "contender-weapon",
};
const relic: AcAccessoryCard = {
  id: "missing-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
function resolve(game: Spec) {
  for (let n = 0; n < 5 && game.state.standby.length; n++)
    game.asPlayer(game.state.responseWindow?.openFor ?? game.state.activePlayer).passRound();
}
function answer(game: Spec, optionId: string) {
  const c = game.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
}
function counter(card = surprise, resources = 3, weapons: readonly AcAccessoryCard[] = []) {
  return Spec.fromFixture({
    definitions: [black, hero, rival, attacker, other, weapon, cw, relic],
    playerOne: { contender: hero, clash: [attacker, other] },
    playerTwo: {
      contender: rival,
      hand: card === surprise ? [surprise] : [],
      accessory:
        card === missile ? [{ card: missile, faceDown: true, setOnTurn: 1 }, ...weapons] : weapons,
      resource: Array.from({ length: resources }, () => black),
    },
  });
}
it("Surprise lets the attacker deal damage, then sends it after the clash", () => {
  const game = counter();
  game.playerOne.attack(attacker, game.playerTwo.contender());
  game.playerTwo.respond(surprise, game.playerOne.at(attacker, "clash"));
  resolve(game);
  expect(game.playerOne.at(attacker, "clash")).toBeDefined();
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(26);
  expect(game.playerOne.at(attacker, "oblivion")).toBeDefined();
  expect(game.state.sentToOblivionThisTurn["player-one"]).toBe(1);
  expect(game.state.defeatedThisTurn).toHaveLength(0);
});
it("Surprise rejects a non-attacking Clash without spending resources", () => {
  const game = counter();
  game.playerOne.attack(attacker, game.playerTwo.contender());
  const before = structuredClone(game.state);
  expect(game.playerTwo.respondFail(surprise, game.playerOne.at(other, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("Surprise cannot target an attacking Contender", () => {
  const game = counter();
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  expect(game.playerTwo.respondFail(surprise, game.playerOne.contender())).toBeTruthy();
});
it("A copied match retains Surprise's after-clash send", () => {
  const game = counter();
  game.playerOne.attack(attacker, game.playerTwo.contender());
  game.playerTwo.respond(surprise, game.playerOne.at(attacker, "clash"));
  resolve(game);
  const copy = Spec.fromState(structuredClone(game.state));
  copy.clashToDamage();
  expect(copy.playerOne.at(attacker, "oblivion")).toBeDefined();
  expect(game.playerOne.at(attacker, "clash")).toBeDefined();
});
it("Missile Barrage pays one black with two Weapons and reduces the attacker", () => {
  const game = counter(missile, 1, [weapon, cw]);
  game.playerOne.attack(attacker, game.playerTwo.contender());
  game.playerTwo.respond(missile, game.playerOne.at(attacker, "clash"));
  resolve(game);
  expect(game.playerOne.atk(attacker)).toBe(2);
  expect(game.playerOne.dfn(attacker)).toBe(7);
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(28);
});
it("One Weapon cannot enable Missile Barrage's two-pip discount", () => {
  const game = counter(missile, 2, [weapon]);
  game.playerOne.attack(attacker, game.playerTwo.contender());
  const before = structuredClone(game.state);
  expect(game.playerTwo.respondFail(missile, game.playerOne.at(attacker, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("Relics do not count as Weapons for Missile Barrage", () => {
  const game = counter(missile, 1, [relic, relic]);
  game.playerOne.attack(attacker, game.playerTwo.contender());
  expect(game.playerTwo.respondFail(missile, game.playerOne.at(attacker, "clash"))).toBeTruthy();
});
it("Missile Barrage rejects a non-attacking target", () => {
  const game = counter(missile, 3);
  game.playerOne.attack(attacker, game.playerTwo.contender());
  expect(game.playerTwo.respondFail(missile, game.playerOne.at(other, "clash"))).toBeTruthy();
});
it.each([weapon, cw])("Webber's Assistance returns a $name from its owner's Oblivion", (card) => {
  const game = Spec.fromFixture({
    definitions: [black, card],
    playerOne: { hand: [assistance], oblivion: [card], resource: [black] },
  });
  const id = game.playerOne.at(card, "oblivion").instanceId;
  game.playerOne.play(assistance, game.playerOne.at(card, "oblivion"));
  resolve(game);
  expect(game.playerOne.at(card, "hand")).toBeDefined();
  expect(game.state.oblivionOrder["player-one"]).not.toContain(id);
});
it("Webber's Assistance rejects an opposing Weapon or a Relic", () => {
  const game = Spec.fromFixture({
    definitions: [black, weapon, relic],
    playerOne: { hand: [assistance], oblivion: [relic], resource: [black] },
    playerTwo: { oblivion: [weapon] },
  });
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(assistance, game.playerTwo.at(weapon, "oblivion"))).toBeTruthy();
  expect(game.playerOne.playFail(assistance, game.playerOne.at(relic, "oblivion"))).toBeTruthy();
  expect(game.state).toEqual(before);
});
function buff(contender = hero) {
  const game = Spec.fromFixture({
    definitions: [black, contender, rival, attacker],
    playerOne: { contender, hand: [support], clash: [attacker], deck: [black, black] },
    playerTwo: { contender: rival },
  });
  game.playerOne.attack(attacker, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  return game;
}
it("Incoming Support grants +2/+2 and lets its black controller draw", () => {
  const game = buff();
  game.playerOne.play(support, game.playerOne.at(attacker, "clash"));
  resolve(game);
  expect(game.playerOne.atk(attacker)).toBe(6);
  expect(game.playerOne.dfn(attacker)).toBe(11);
  answer(game, "yes");
  expect(game.playerOne.handCount()).toBe(1);
});
it("Incoming Support can buff a friendly Contender and decline its draw", () => {
  const game = buff();
  game.playerOne.play(support, game.playerOne.contender());
  resolve(game);
  expect(game.playerOne.atk(game.playerOne.contender())).toBe(2);
  answer(game, "no");
  expect(game.playerOne.handCount()).toBe(0);
});
it("Incoming Support refuses a non-black Contender before using the buff slot", () => {
  const game = buff({ ...hero, colors: ["white"] });
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(support, game.playerOne.at(attacker, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("Incoming Support refuses an opposing target", () => {
  const game = buff();
  expect(game.playerOne.playFail(support, game.playerTwo.contender())).toBeTruthy();
});
it("Surprise's delayed send respects a move guard at clash end", () => {
  const guarded: AcClashCard = {
    ...attacker,
    abilities: [
      {
        kind: "static",
        text: "Cannot be sent",
        moveGuard: { target: { type: "source" }, destinations: ["oblivion"] },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [black, hero, rival, guarded],
    playerOne: { contender: hero, clash: [guarded] },
    playerTwo: { contender: rival, hand: [surprise], resource: [black, black, black] },
  });
  game.playerOne.attack(guarded, game.playerTwo.contender());
  game.playerTwo.respond(surprise, game.playerOne.at(guarded, "clash"));
  resolve(game);
  game.clashToDamage();
  expect(game.playerOne.at(guarded, "clash").sendAfterClash).toBeUndefined();
  expect(game.state.sentToOblivionThisTurn["player-one"]).toBe(0);
});
it("Leaving play clears a delayed send instead of carrying it onto a new object", () => {
  const bouncing: AcClashCard = {
    ...attacker,
    abilities: [
      {
        kind: "triggered",
        text: "After clash damage, return this card",
        trigger: { event: "dealtClashDamageToContender" },
        effects: [{ type: "returnToHand", target: { type: "source" } }],
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [black, hero, rival, bouncing],
    playerOne: { contender: hero, clash: [bouncing] },
    playerTwo: { contender: rival, hand: [surprise], resource: [black, black, black] },
  });
  game.playerOne.attack(bouncing, game.playerTwo.contender());
  game.playerTwo.respond(surprise, game.playerOne.at(bouncing, "clash"));
  resolve(game);
  game.clashToDamage();
  expect(game.playerOne.at(bouncing, "hand").sendAfterClash).toBeUndefined();
  expect(game.state.clash).toBeNull();
});
it("Missile Barrage's Weapon count includes attached Weapons", () => {
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [black, hero, rival, attacker, other, weapon, cw],
    playerOne: { contender: hero, clash: [attacker] },
    playerTwo: {
      contender: rival,
      clash: [other],
      accessory: [weapon, cw, { card: missile, faceDown: true, setOnTurn: 1 }],
      resource: [black],
    },
  });
  game.playerTwo.attach(weapon, game.playerTwo.at(other, "clash"));
  game.playerTwo.attach(cw, game.playerTwo.contender());
  game.playerTwo.endTurn();
  game.playerOne.passRound();
  game.playerOne.attack(attacker, game.playerTwo.contender());
  game.playerTwo.respond(missile, game.playerOne.at(attacker, "clash"));
  resolve(game);
  expect(game.playerOne.atk(attacker)).toBe(2);
});
it("Webber's Assistance requires a declared legal target", () => {
  const game = Spec.fromFixture({
    definitions: [black, weapon],
    playerOne: { hand: [assistance], oblivion: [weapon], resource: [black] },
  });
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(assistance)).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("Incoming Support's bonus expires at the end of the turn", () => {
  const game = buff();
  game.playerOne.play(support, game.playerOne.at(attacker, "clash"));
  resolve(game);
  answer(game, "no");
  game.clashToDamage();
  game.playerOne.endTurn();
  expect(game.playerOne.atk(attacker)).toBe(4);
  expect(game.playerOne.dfn(attacker)).toBe(9);
});
it("Surprise sends in Primary after a clash-only move guard expires", () => {
  const guarded: AcClashCard = {
    ...attacker,
    abilities: [
      {
        kind: "static",
        text: "While attacking, cannot be sent",
        condition: { type: "isAttacker" },
        moveGuard: { target: { type: "source" }, destinations: ["oblivion"] },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [black, hero, rival, guarded],
    playerOne: { contender: hero, clash: [guarded] },
    playerTwo: { contender: rival, hand: [surprise], resource: [black, black, black] },
  });
  game.playerOne.attack(guarded, game.playerTwo.contender());
  game.playerTwo.respond(surprise, game.playerOne.at(guarded, "clash"));
  resolve(game);
  game.clashToDamage();
  expect(game.state.phase.name).toBe("primary");
  expect(game.playerOne.at(guarded, "oblivion")).toBeDefined();
});
