import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const shot = getCard("ac-ac4-122"),
  iconic = getCard("ac-ac4-162");
const hero: AcContenderCard = {
  id: "kill-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["red"],
  health: 30,
  attack: 1,
  defense: 0,
};
const resource: AcActionCard = {
  id: "kill-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "kill-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 10,
};
const weapon: AcAccessoryCard = {
  id: "kill-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: ["red"],
  cost: { total: 0 },
  attachCost: {},
  abilities: [],
};
const contenderWeapon: AcAccessoryCard = {
  ...weapon,
  id: "kill-contender-weapon",
  name: "Contender Weapon",
  subtype: "contender-weapon",
};
const relic: AcAccessoryCard = {
  id: "kill-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: ["red"],
  cost: { total: 0 },
  abilities: [],
};
const other: AcClashCard = { ...body, id: "kill-other", name: "Other" };
const quick: AcActionCard = {
  ...resource,
  id: "kill-quick",
  subtype: "quick",
  counterTags: ["counter-play"],
};
const negate: AcActionCard = { ...quick, id: "kill-negate", effects: [{ type: "negate" }] };
const bounce: AcActionCard = {
  ...quick,
  id: "kill-bounce",
  effects: [
    { type: "returnToHand", target: { type: "card", zones: ["clash", "accessory"], chosen: true } },
  ],
};
const lethal: AcActionCard = {
  ...quick,
  id: "kill-lethal",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", zones: ["clash"], chosen: true },
      amount: 20,
      damageType: "non-clash",
    },
  ],
};
const add: AcActionCard = {
  ...quick,
  id: "kill-add",
  effects: [
    {
      type: "createTokens",
      controller: "opponent",
      amount: 1,
      token: {
        name: "Weapon Token",
        cardType: "accessory",
        subtype: "weapon",
        colors: ["red"],
        attachCost: {},
      },
    },
  ],
};
function fixture(card = shot, host = body, weapons = 3, face = hero, resources = [resource]) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      hero,
      face,
      body,
      host,
      other,
      resource,
      weapon,
      contenderWeapon,
      relic,
      negate,
      bounce,
      lethal,
      add,
      ...resources,
    ],
    playerOne: {
      contender: face,
      hand: [card, weapon],
      resource: [...resources, weapon],
      accessory: [...Array.from({ length: weapons }, () => weapon), relic],
      clash: [body],
      deck: [weapon, resource],
    },
    playerTwo: {
      contender: hero,
      hand: [negate, bounce, lethal, add],
      clash: [host, other],
      accessory: [weapon],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function attack(g: Spec, host = body) {
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.obstruct([g.playerTwo.at(host, "clash")]);
  settle(g);
}
it.each([shot, iconic])("$name deals Weapon-count damage and draws only on defeat", (card) => {
  const host: AcClashCard = { ...body, id: "kill-fragile", defense: 3 };
  const g = fixture(card, host);
  attack(g, host);
  const target = g.playerTwo.at(host, "clash");
  g.playerOne.play(card, target);
  settle(g);
  expect(g.zone(target)).toBe("oblivion");
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.state.drawnThisTurn["player-one"]).toBe(1);
  expect(g.playerOne.at(card, "oblivion")).toBeDefined();
});
it.each([0, 1, 3])("%s Weapons deal that much damage without a defeat draw", (count) => {
  const g = fixture(shot, body, count);
  attack(g);
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.play(shot, target);
  settle(g);
  expect(g.state.cards[target.instanceId].phaseDamage).toBe(count);
  expect(g.state.cards[target.instanceId].clashDamage).toBe(0);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
});
it("attached Weapons are counted once alongside unattached Weapons", () => {
  const g = fixture();
  g.playerOne.attach(g.playerOne.at(weapon, "accessory"), g.playerOne.at(body, "clash"));
  settle(g);
  attack(g);
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.play(shot, target);
  settle(g);
  expect(g.state.cards[target.instanceId].phaseDamage).toBe(3);
});
it("an attached Contender Weapon counts as a Weapon", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, body, weapon, contenderWeapon, resource],
    playerOne: {
      contender: hero,
      hand: [shot],
      resource: [resource],
      clash: [body],
      accessory: [weapon, contenderWeapon],
    },
    playerTwo: { clash: [body] },
  });
  g.playerOne.attach(contenderWeapon, g.playerOne.contender());
  settle(g);
  attack(g);
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.play(shot, target);
  settle(g);
  expect(g.state.cards[target.instanceId].phaseDamage).toBe(2);
});
it("a Weapon token entering before resolution increases X", () => {
  const g = fixture(shot, body, 1);
  attack(g);
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.play(shot, target);
  g.playerTwo.respond(add);
  settle(g);
  expect(g.state.cards[target.instanceId].phaseDamage).toBe(2);
});
it("a Weapon removed before resolution decreases X", () => {
  const g = fixture();
  attack(g);
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.play(shot, target);
  g.playerTwo.respond(bounce, g.playerOne.at(weapon, "accessory"));
  settle(g);
  expect(g.state.cards[target.instanceId].phaseDamage).toBe(2);
});
it("fully prevented damage grants no draw", () => {
  const host: AcClashCard = {
    ...body,
    id: "kill-protected",
    defense: 1,
    abilities: [
      {
        kind: "static",
        text: "Prevent non-clash damage",
        preventDamage: { target: { type: "self" }, damageType: "non-clash" },
      },
    ],
  };
  const g = fixture(shot, host);
  attack(g, host);
  const target = g.playerTwo.at(host, "clash");
  g.playerOne.play(shot, target);
  settle(g);
  expect(g.zone(target)).toBe("clash");
  expect(g.state.cards[target.instanceId].phaseDamage).toBe(0);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
});
it("a later clash defeat does not grant the draw", () => {
  const host: AcClashCard = { ...body, id: "kill-later", defense: 5 };
  const g = fixture(shot, host);
  attack(g, host);
  const target = g.playerTwo.at(host, "clash");
  g.playerOne.play(shot, target);
  settle(g);
  expect(g.zone(target)).toBe("clash");
  g.clashToDamage();
  expect(g.zone(target)).toBe("oblivion");
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
});
it("a target defeated by a response grants no Kill Shot draw", () => {
  const g = fixture();
  attack(g);
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.play(shot, target);
  g.playerTwo.respond(lethal, target);
  settle(g);
  expect(g.zone(target)).toBe("oblivion");
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
});
it("negation causes no damage or draw", () => {
  const g = fixture();
  attack(g);
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.play(shot, target);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.state.cards[target.instanceId].phaseDamage).toBe(0);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
});
it("a target returned to hand stays there without damage or draw", () => {
  const g = fixture();
  attack(g);
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.play(shot, target);
  g.playerTwo.respond(bounce, target);
  settle(g);
  expect(g.zone(target)).toBe("hand");
  expect(g.state.cards[target.instanceId].phaseDamage).toBe(0);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
});
it.each(["friendly", "noncombat", "Contender", "missing"])(
  "rejects a %s target before payment",
  (kind) => {
    const g = fixture();
    attack(g);
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.at(shot, "hand").instanceId,
        targetId:
          kind === "friendly"
            ? g.playerOne.at(body, "clash").instanceId
            : kind === "noncombat"
              ? g.playerTwo.at(other, "clash").instanceId
              : kind === "Contender"
                ? g.playerTwo.contender().instanceId
                : undefined,
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("requires a red Contender", () => {
  const face: AcContenderCard = { ...hero, id: "kill-blue", colors: ["blue"] };
  const g = fixture(shot, body, 3, face);
  attack(g);
  const before = structuredClone(g.state);
  g.playerOne.playFail(shot, g.playerTwo.at(body, "clash"));
  expect(g.state).toEqual(before);
});
it("accepts a multicolor Contender with red", () => {
  const face: AcContenderCard = { ...hero, id: "kill-multi", colors: ["red", "blue"] };
  const g = fixture(shot, body, 3, face);
  attack(g);
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.play(shot, target);
  settle(g);
  expect(g.state.cards[target.instanceId].phaseDamage).toBe(3);
});
it("requires one red resource", () => {
  const blue: AcActionCard = { ...resource, id: "kill-blue-resource", colors: ["blue"] };
  const blueWeapon: AcAccessoryCard = { ...weapon, id: "kill-blue-weapon", colors: ["blue"] };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, body, blue, blueWeapon],
    playerOne: { contender: hero, hand: [shot], resource: [blue, blueWeapon], clash: [body] },
    playerTwo: { clash: [body] },
  });
  attack(g);
  const before = structuredClone(g.state);
  g.playerOne.playFail(shot, g.playerTwo.at(body, "clash"));
  expect(g.state).toEqual(before);
});
it("a saved response preserves the target and recalculates Weapon count", () => {
  const g = fixture();
  attack(g);
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.play(shot, target);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.state.cards[target.instanceId].phaseDamage).toBe(3);
  expect(g.state.cards[target.instanceId].phaseDamage).toBe(0);
});
it("the defending second player can defeat an attacking Clash and draw", () => {
  const host: AcClashCard = { ...body, id: "kill-attacking", defense: 2 };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, host, body, weapon, resource],
    playerOne: { contender: hero, clash: [host] },
    playerTwo: {
      contender: hero,
      hand: [iconic],
      resource: [resource],
      accessory: [weapon, weapon],
      clash: [body],
      deck: [resource],
    },
  });
  const target = g.playerOne.at(host, "clash");
  g.playerOne.attack(target, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.obstruct([body]);
  settle(g);
  g.playerOne.passRound();
  g.playerTwo.play(iconic, target);
  settle(g);
  expect(g.zone(target)).toBe("oblivion");
  expect(g.state.clash).toBeNull();
  expect(g.playerTwo.handCount()).toBe(1);
  expect(g.state.drawnThisTurn["player-two"]).toBe(1);
});
it("partial prevention that leaves nonlethal damage grants no draw", () => {
  const host: AcClashCard = { ...body, id: "kill-partial", defense: 2 };
  const shield: AcActionCard = {
    ...resource,
    id: "kill-shield",
    effects: [
      {
        type: "preventNextDamage",
        target: { type: "card", zones: ["clash"], chosen: true },
        amount: 2,
        damageType: "non-clash",
        duration: "endOfTurn",
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, host, body, shield, resource, weapon],
    playerOne: {
      contender: hero,
      hand: [shot, shield],
      resource: [resource],
      clash: [body],
      accessory: [weapon, weapon, weapon],
    },
    playerTwo: { clash: [host] },
  });
  const target = g.playerTwo.at(host, "clash");
  g.playerOne.play(shield, target);
  settle(g);
  attack(g, host);
  g.playerOne.play(shot, target);
  settle(g);
  expect(g.zone(target)).toBe("clash");
  expect(g.state.cards[target.instanceId].phaseDamage).toBe(1);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
});
it("non-Clash damage already on the target contributes to a lethal defeat", () => {
  const host: AcClashCard = { ...body, id: "kill-damaged", defense: 4 };
  const hurt: AcActionCard = {
    ...quick,
    id: "kill-hurt",
    effects: [
      {
        type: "dealDamage",
        target: { type: "card", zones: ["clash"], chosen: true },
        amount: 2,
        damageType: "non-clash",
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, host, body, resource, weapon, hurt],
    playerOne: {
      contender: hero,
      hand: [shot],
      resource: [resource],
      clash: [body],
      accessory: [weapon, weapon],
    },
    playerTwo: { clash: [host], hand: [hurt] },
  });
  attack(g, host);
  const target = g.playerTwo.at(host, "clash");
  g.playerOne.play(shot, target);
  g.playerTwo.respond(hurt, target);
  settle(g);
  expect(g.zone(target)).toBe("oblivion");
  expect(g.state.drawnThisTurn["player-one"]).toBe(1);
});
it("a face-down Weapon functions as a Trap and is not counted", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, body, resource, weapon],
    playerOne: {
      contender: hero,
      hand: [shot],
      resource: [resource],
      clash: [body],
      accessory: [weapon, { card: weapon, faceDown: true, setOnTurn: 1 }],
    },
    playerTwo: { clash: [body] },
  });
  attack(g);
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.play(shot, target);
  settle(g);
  expect(g.state.cards[target.instanceId].phaseDamage).toBe(1);
});
