import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
  AcEffect,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const ancient = getCard("ac-ac3-080");
const hero: AcContenderCard = {
  id: "ancient-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "ancient-body",
  name: "Attacker",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 10,
  abilities: [
    {
      kind: "triggered",
      text: "Enter gain two",
      trigger: { event: "enterPlay" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
    },
  ],
};
const host: AcClashCard = { ...body, id: "ancient-host", name: "Host", abilities: [] };
const weapon: Extract<AcAccessoryCard, { subtype: "weapon" }> = {
  id: "ancient-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
};
const second: AcAccessoryCard = { ...weapon, id: "ancient-second", name: "Other Weapon" };
const contenderWeapon: AcAccessoryCard = {
  ...weapon,
  id: "ancient-contender-weapon",
  name: "Contender Weapon",
  subtype: "contender-weapon",
};
const relic: AcAccessoryCard = {
  ...weapon,
  id: "ancient-relic",
  name: "Relic",
  subtype: "relic",
  attachCost: undefined,
};
const target = { type: "card", zones: ["clash", "accessory", "banished"], chosen: true } as const;
function action(id: string, effects: readonly AcEffect[]): AcActionCard {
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
const send = action("send-weapon", [{ type: "sendToOblivion", target }]);
const banish = action("banish-weapon", [{ type: "banish", target }]);
const bounce: AcActionCard = {
  ...action("bounce-weapon", [{ type: "returnToHand", target }]),
  subtype: "quick",
  counterTags: ["counter-play"],
};
const steal = action("steal-weapon", [{ type: "takeControl", target }]);
const retrieve = action("retrieve-banished", [{ type: "returnToHand", target }]);
const reset: AcActionCard = {
  ...bounce,
  id: "reset-weapon",
  effects: [
    ...bounce.effects,
    {
      type: "tutor",
      controller: "opponent",
      target: { type: "card", names: [weapon.name], zones: ["hand"] },
      destination: "accessoryZone",
    },
  ],
};
const cancel: AcActionCard = { ...bounce, id: "cancel-ancient", effects: [{ type: "negate" }] };
function game(w: AcAccessoryCard = weapon, attacker: AcClashCard = body, resources = 2) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      hero,
      body,
      attacker,
      host,
      weapon,
      second,
      contenderWeapon,
      relic,
      send,
      banish,
      bounce,
      reset,
      steal,
      retrieve,
      cancel,
    ],
    playerOne: {
      contender: hero,
      health: 20,
      clash: [attacker, host],
      hand: [send, banish, bounce, reset, steal, retrieve, cancel],
      accessory: [second],
      deck: [send, send],
    },
    playerTwo: {
      contender: hero,
      health: 20,
      clash: [host],
      hand: [ancient],
      resource: Array.from({ length: resources }, () => ancient),
      accessory: [w, second, relic],
      deck: [send, send],
    },
  });
}
function settle(g: Spec) {
  g.resolveOblivionOrder();
  g.resolveTriggerOrder();
  for (let i = 0; i < 32 && g.state.responseWindow && !g.state.pendingChoices.length; i++) {
    g.asPlayer(g.state.responseWindow.openFor).passRound();
    g.resolveOblivionOrder();
    g.resolveTriggerOrder();
  }
  g.resolveTriggerOrder();
}
function begin(g: Spec, w: AcAccessoryCard = weapon, attacker: AcClashCard = body) {
  const card = g.playerOne.at(attacker, "clash");
  g.playerOne.attack(card, g.playerTwo.contender());
  g.playerTwo.respond(ancient, card, [g.playerTwo.at(w, "accessory")]);
  return card;
}
for (const removal of [send, banish, retrieve])
  it(`${removal.name}: Ancient Power returns its attacker ready and fires Enter`, () => {
    const g = game();
    const card = begin(g);
    const w = g.playerTwo.at(weapon, "accessory");
    settle(g);
    expect(g.zone(card)).toBe("banished");
    expect(g.state.clash).toBeNull();
    expect(g.state.pendingZoneReturns).toHaveLength(1);
    expect(g.playerTwo.handCount()).toBe(0);
    const version = card.objectVersion;
    g.playerOne.play(removal, w);
    settle(g);
    expect(g.zone(card)).toBe("clash");
    expect(card.ready).toBe(true);
    expect(card.objectVersion).toBeGreaterThan(version!);
    expect(g.playerOne.health()).toBe(22);
    expect(g.state.pendingZoneReturns).toHaveLength(0);
    expect(
      g.state.moveLog.filter((e) => e.type === "effect.returnFromTemporaryBanish"),
    ).toHaveLength(1);
  });
it("requires both declared targets before costs", () => {
  const g = game();
  const card = g.playerOne.at(body, "clash");
  g.playerOne.attack(card, g.playerTwo.contender());
  expect(g.playerTwo.respondFail(ancient, card)).toContain("Declare every target");
  expect(g.playerTwo.handCount()).toBe(1);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
    ),
  ).toHaveLength(2);
});
for (const invalid of [relic, second])
  it(`rejects ${invalid === relic ? "a Relic" : "an opposing Weapon"} as the second target`, () => {
    const g = game();
    const card = g.playerOne.at(body, "clash");
    g.playerOne.attack(card, g.playerTwo.contender());
    const selected =
      invalid === relic ? g.playerTwo.at(relic, "accessory") : g.playerOne.at(second, "accessory");
    expect(g.playerTwo.respondFail(ancient, card, [selected])).toContain("target");
    expect(g.playerTwo.handCount()).toBe(1);
  });
it("rejects a non-attacking Clash target", () => {
  const g = game();
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  expect(
    g.playerTwo.respondFail(ancient, g.playerOne.at(host, "clash"), [
      g.playerTwo.at(weapon, "accessory"),
    ]),
  ).toContain("target");
});
it("requires two white resources", () => {
  const g = game(weapon, body, 1);
  const card = g.playerOne.at(body, "clash");
  g.playerOne.attack(card, g.playerTwo.contender());
  expect(g.playerTwo.respondFail(ancient, card, [g.playerTwo.at(weapon, "accessory")])).toContain(
    "resource",
  );
  expect(g.playerTwo.handCount()).toBe(1);
});
for (const removal of [bounce, reset])
  it(`${removal.name} before resolution makes the old Weapon target illegal`, () => {
    const g = game();
    const card = begin(g);
    g.playerOne.respond(removal, g.playerTwo.at(weapon, "accessory"));
    settle(g);
    expect(g.zone(card)).toBe("clash");
    expect(g.state.pendingZoneReturns).toHaveLength(0);
  });
it("negating Ancient Power does not banish its attacker or create a return", () => {
  const g = game();
  const card = begin(g);
  g.playerOne.respond(cancel);
  settle(g);
  expect(g.zone(card)).toBe("clash");
  expect(g.state.pendingZoneReturns).toHaveLength(0);
});
it("removing another Weapon does not return the banished attacker", () => {
  const g = game();
  const card = begin(g);
  settle(g);
  g.playerOne.play(send, g.playerTwo.at(second, "accessory"));
  settle(g);
  expect(g.zone(card)).toBe("banished");
  expect(g.state.pendingZoneReturns).toHaveLength(1);
});
it("the return survives saved state and the selected Weapon changing controller", () => {
  const g = game();
  const card = begin(g);
  const w = g.playerTwo.at(weapon, "accessory");
  settle(g);
  g.playerOne.play(steal, w);
  settle(g);
  expect(g.zone(card)).toBe("banished");
  const saved = Spec.fromState(structuredClone(g.state));
  saved.playerOne.play(send, saved.state.cards[w.instanceId]);
  settle(saved);
  expect(saved.state.cards[card.instanceId]).toMatchObject({
    zone: "clash",
    ready: true,
    controller: "player-one",
  });
  expect(saved.playerOne.health()).toBe(22);
});
it("a banished object moved away cannot be returned by the old effect", () => {
  const g = game();
  const card = begin(g);
  settle(g);
  g.playerOne.play(retrieve, card);
  settle(g);
  expect(g.zone(card)).toBe("hand");
  expect(g.state.pendingZoneReturns).toHaveLength(0);
  g.playerOne.play(send, g.playerTwo.at(weapon, "accessory"));
  settle(g);
  expect(g.zone(card)).toBe("hand");
});
it("Contender Weapons are legal Weapon targets", () => {
  const g = game(contenderWeapon);
  const card = begin(g, contenderWeapon);
  settle(g);
  g.playerOne.play(send, g.playerTwo.at(contenderWeapon, "accessory"));
  settle(g);
  expect(g.zone(card)).toBe("clash");
  expect(card.ready).toBe(true);
});
it("returns a Clash with Awe Factor and applies its new Enter debuff", () => {
  const awe: AcClashCard = {
    ...body,
    id: "ancient-awe",
    keywords: ["awe-factor"],
    keywordValues: { "awe-factor": 2 },
  };
  const g = game(weapon, awe);
  const card = begin(g, weapon, awe);
  settle(g);
  const enemy = g.playerTwo.at(host, "clash");
  expect(g.playerTwo.atk(enemy)).toBe(2);
  g.playerOne.play(send, g.playerTwo.at(weapon, "accessory"));
  settle(g);
  expect(g.zone(card)).toBe("clash");
  expect(g.playerTwo.atk(enemy)).toBe(0);
  expect(g.playerOne.health()).toBe(22);
});
it("a banished attacking token ceases and is never returned", () => {
  const create = action("ancient-create-token", [
    {
      type: "createTokens",
      amount: 1,
      token: {
        name: "Attacking Token",
        cardType: "clash",
        affiliation: "harbinger",
        attack: 2,
        defense: 10,
      },
    },
  ]);
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, weapon, send, create],
    playerOne: { contender: hero, hand: [create, send] },
    playerTwo: {
      contender: hero,
      hand: [ancient],
      accessory: [weapon],
      resource: [ancient, ancient],
    },
  });
  g.playerOne.play(create);
  settle(g);
  const card = Object.values(g.state.cards).find((c) => c.isToken);
  if (!card) throw new Error("Token missing");
  g.playerOne.attack(card, g.playerTwo.contender());
  g.playerTwo.respond(ancient, card, [g.playerTwo.at(weapon, "accessory")]);
  settle(g);
  expect(g.state.cards[card.instanceId]).toBeUndefined();
  expect(g.state.pendingZoneReturns).toHaveLength(0);
  g.playerOne.play(send, g.playerTwo.at(weapon, "accessory"));
  settle(g);
  expect(g.state.cards[card.instanceId]).toBeUndefined();
});
function attachedGame() {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 3,
    definitions: [hero, body, host, weapon, send, steal],
    playerOne: { contender: hero, clash: [body], hand: [send, steal], deck: [send, send] },
    playerTwo: {
      contender: hero,
      clash: [host],
      hand: [ancient],
      accessory: [weapon],
      resource: [ancient, ancient],
      deck: [send, send],
    },
  });
  const w = g.playerTwo.at(weapon, "accessory");
  g.playerTwo.attach(w, g.playerTwo.at(host, "clash"));
  settle(g);
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  const card = g.playerOne.at(body, "clash");
  g.playerOne.attack(card, g.playerTwo.contender());
  g.playerTwo.respond(ancient, card, [w]);
  settle(g);
  return { g, w, card };
}
it("detaching a selected Weapon does not end the banish; removing it later does", () => {
  const { g, w, card } = attachedGame();
  g.playerOne.play(steal, w);
  settle(g);
  g.playerOne.detach(w);
  settle(g);
  expect(w.zone).toBe("accessory");
  expect(g.zone(card)).toBe("banished");
  g.playerOne.play(send, w);
  settle(g);
  expect(g.zone(card)).toBe("clash");
  expect(card.ready).toBe(true);
});
it("the selected Weapon's host leaving play detaches it without ending the banish", () => {
  const { g, w, card } = attachedGame();
  g.playerOne.play(send, g.playerTwo.at(host, "clash"));
  settle(g);
  expect(w.zone).toBe("accessory");
  expect(g.zone(card)).toBe("banished");
  expect(g.state.pendingZoneReturns).toHaveLength(1);
});
it("a Weapon's simultaneous send returns the attacker after all sent cards have moved", () => {
  const sweep = action("ancient-simultaneous-send", [
    {
      type: "sendToOblivion",
      target: { type: "card", zones: ["accessory"], cardTypes: ["accessory"] },
    },
  ]);
  const watching: AcClashCard = {
    ...body,
    id: "ancient-simultaneous-attacker",
    abilities: [
      {
        kind: "triggered",
        text: "On return if no Weapon",
        trigger: { event: "enterPlay" },
        condition: {
          type: "cardCount",
          target: { type: "card", zones: ["accessory"], cardTypes: ["accessory"] },
          comparison: { operator: "eq", value: 0 },
        },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 7 }],
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, watching, weapon, second, sweep],
    playerOne: { contender: hero, health: 20, clash: [watching], hand: [sweep] },
    playerTwo: {
      contender: hero,
      hand: [ancient],
      resource: [ancient, ancient],
      accessory: [weapon, second],
    },
  });
  const card = g.playerOne.at(watching, "clash");
  g.playerOne.attack(card, g.playerTwo.contender());
  g.playerTwo.respond(ancient, card, [g.playerTwo.at(weapon, "accessory")]);
  settle(g);
  g.playerOne.play(sweep);
  settle(g);
  expect(g.zone(card)).toBe("clash");
  expect(g.playerOne.health()).toBe(27);
});
it("an Exclusive duplicate prevents the old banished card from returning", () => {
  const exclusive: AcClashCard = { ...body, id: "ancient-exclusive", keywords: ["exclusive"] };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, exclusive, weapon, send],
    playerOne: { contender: hero, health: 20, clash: [exclusive], hand: [exclusive, send] },
    playerTwo: {
      contender: hero,
      hand: [ancient],
      resource: [ancient, ancient],
      accessory: [weapon],
    },
  });
  const card = g.playerOne.at(exclusive, "clash");
  g.playerOne.attack(card, g.playerTwo.contender());
  g.playerTwo.respond(ancient, card, [g.playerTwo.at(weapon, "accessory")]);
  settle(g);
  g.playerOne.play(exclusive);
  settle(g);
  expect(g.playerOne.health()).toBe(22);
  g.playerOne.play(send, g.playerTwo.at(weapon, "accessory"));
  settle(g);
  expect(g.zone(card)).toBe("banished");
  expect(g.playerOne.health()).toBe(22);
  expect(g.state.pendingZoneReturns).toHaveLength(0);
});
it("a borrowed attacker returns under its owner's control", () => {
  const g = game();
  const card = g.playerTwo.at(host, "clash");
  g.playerOne.play(steal, card);
  settle(g);
  g.playerOne.attack(card, g.playerTwo.contender());
  g.playerTwo.respond(ancient, card, [g.playerTwo.at(weapon, "accessory")]);
  settle(g);
  g.playerOne.play(send, g.playerTwo.at(weapon, "accessory"));
  settle(g);
  expect(card).toMatchObject({
    zone: "clash",
    owner: "player-two",
    controller: "player-two",
    ready: true,
  });
});
it("the temporary banish persists into later turns", () => {
  const g = game();
  const card = begin(g);
  settle(g);
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  expect(g.zone(card)).toBe("banished");
  expect(g.state.pendingZoneReturns).toHaveLength(1);
  g.playerTwo.play(send, g.playerTwo.at(weapon, "accessory"));
  settle(g);
  expect(g.zone(card)).toBe("clash");
  expect(card.ready).toBe(true);
  expect(g.state.activePlayer).toBe("player-two");
});
it("a selected Weapon token leaving play returns the attacker before the token ceases", () => {
  const create = action("ancient-create-weapon-token", [
    {
      type: "createTokens",
      amount: 1,
      token: { name: "Chosen Weapon Token", cardType: "accessory", subtype: "weapon" },
    },
  ]);
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 3,
    definitions: [hero, body, create, send],
    playerOne: { contender: hero, clash: [body], hand: [send], deck: [send, send] },
    playerTwo: {
      contender: hero,
      hand: [create, ancient],
      resource: [ancient, ancient],
      deck: [send, send],
    },
  });
  g.playerTwo.play(create);
  settle(g);
  const token = Object.values(g.state.cards).find((c) => c.isToken);
  if (!token) throw new Error("Token missing");
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  const card = g.playerOne.at(body, "clash");
  g.playerOne.attack(card, g.playerTwo.contender());
  g.playerTwo.respond(ancient, card, [token]);
  settle(g);
  g.playerOne.play(send, token);
  settle(g);
  expect(g.zone(card)).toBe("clash");
  expect(card.ready).toBe(true);
  expect(g.state.cards[token.instanceId]).toBeUndefined();
  expect(g.state.pendingZoneReturns).toHaveLength(0);
});
it("banishing a later object of the same physical card does not restore the old return", () => {
  const g = game();
  const card = begin(g);
  settle(g);
  g.playerOne.play(retrieve, card);
  settle(g);
  g.playerOne.play(body);
  settle(g);
  g.playerOne.play(banish, card);
  settle(g);
  expect(g.zone(card)).toBe("banished");
  expect(g.state.pendingZoneReturns).toHaveLength(0);
  g.playerOne.play(send, g.playerTwo.at(weapon, "accessory"));
  settle(g);
  expect(g.zone(card)).toBe("banished");
});
it("a banish guard prevents the initial move and creates no return", () => {
  const guarded: AcClashCard = {
    ...body,
    id: "ancient-guarded",
    abilities: [
      {
        kind: "static",
        text: "Cannot be banished",
        moveGuard: { target: { type: "self" }, destinations: ["banished"] },
      },
    ],
  };
  const g = game(weapon, guarded);
  const card = begin(g, weapon, guarded);
  settle(g);
  expect(g.zone(card)).toBe("clash");
  expect(g.state.pendingZoneReturns).toHaveLength(0);
  expect(g.playerTwo.handCount()).toBe(0);
});
it("returning Awe Factor waits until the current effect finishes before its debuff resolves", () => {
  const awe: AcClashCard = {
    ...body,
    id: "ancient-queued-awe",
    keywords: ["awe-factor"],
    keywordValues: { "awe-factor": 2 },
  };
  const follow = action("ancient-return-then-check", [
    { type: "sendToOblivion", target },
    {
      type: "conditional",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "opponent",
          cardTypes: ["clash"],
          zones: ["clash"],
          attackAtLeast: 2,
        },
        comparison: { operator: "gte", value: 1 },
      },
      then: [{ type: "gainHealth", controller: "friendly", amount: 7 }],
    },
  ]);
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, awe, host, weapon, follow],
    playerOne: { contender: hero, health: 20, clash: [awe], hand: [follow] },
    playerTwo: {
      contender: hero,
      clash: [host],
      hand: [ancient],
      resource: [ancient, ancient],
      accessory: [weapon],
    },
  });
  const card = g.playerOne.at(awe, "clash");
  g.playerOne.attack(card, g.playerTwo.contender());
  g.playerTwo.respond(ancient, card, [g.playerTwo.at(weapon, "accessory")]);
  settle(g);
  g.playerOne.play(follow, g.playerTwo.at(weapon, "accessory"));
  settle(g);
  expect(g.playerOne.health()).toBe(29);
  expect(g.playerTwo.atk(g.playerTwo.at(host, "clash"))).toBe(0);
});
