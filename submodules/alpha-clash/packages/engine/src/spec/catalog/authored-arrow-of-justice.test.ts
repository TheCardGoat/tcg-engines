import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const trap = getCard("ac-ac5-051");
const green: AcActionCard = {
  id: "justice-green",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const hero: AcContenderCard = {
  id: "justice-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["green"],
  health: 30,
  attack: 0,
  defense: 1,
};
const body: AcClashCard = {
  id: "justice-body",
  name: "Body",
  cardType: "clash",
  colors: ["green"],
  cost: { total: 0 },
  attack: 3,
  defense: 10,
};
const relic: AcAccessoryCard = {
  id: "justice-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: ["green"],
  cost: { total: 0 },
};
const safe: AcAccessoryCard = {
  ...relic,
  id: "justice-safe",
  name: "Safe",
  keywords: ["safeguard"],
};
const weapon: AcAccessoryCard = {
  ...relic,
  id: "justice-weapon",
  name: "Weapon",
  subtype: "weapon",
  attachCost: {},
};
const contenderWeapon: AcAccessoryCard = {
  ...weapon,
  id: "justice-contender-weapon",
  name: "Contender Weapon",
  subtype: "contender-weapon",
};
const loss: AcActionCard = {
  ...green,
  id: "justice-loss",
  effects: [{ type: "loseHealth", controller: "opponent", amount: 2 }],
};
const gain: AcActionCard = {
  ...green,
  id: "justice-gain",
  effects: [{ type: "gainHealth", controller: "opponent", amount: 2 }],
};
const damage: AcActionCard = {
  ...green,
  id: "justice-damage",
  effects: [
    {
      type: "dealDamage",
      target: { type: "contender", controller: "opponent" },
      amount: 3,
      damageType: "non-clash",
    },
  ],
};
const small: AcActionCard = {
  ...damage,
  id: "justice-small",
  effects: [
    {
      type: "dealDamage",
      target: { type: "contender", controller: "opponent" },
      amount: 1,
      damageType: "non-clash",
    },
  ],
};
const costLoss: AcActionCard = {
  ...green,
  id: "justice-cost-loss",
  effects: [{ type: "loseHealth", controller: "friendly", amount: 1 }],
};
const healthPayment: AcActionCard = {
  ...green,
  id: "justice-health-payment",
  subtype: "quick",
  counterTags: ["counter-attack"],
  cost: { total: 1, pips: { green: 1 } },
  healthCostReduction: { max: 1, color: "green" },
};
const bounce: AcActionCard = {
  ...green,
  id: "justice-bounce",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["accessory"], zones: ["accessory"], chosen: true },
    },
  ],
};
const lateLoss: AcActionCard = { ...bounce, id: "justice-late-loss", effects: loss.effects };
const negate: AcActionCard = { ...bounce, id: "justice-negate", effects: [{ type: "negate" }] };
function fixture(health = 30, resources = 2, equipped = false) {
  const g = Spec.fromFixture({
    turnNumber: 3,
    activePlayer: equipped ? "player-two" : "player-one",
    definitions: [
      green,
      hero,
      body,
      relic,
      safe,
      weapon,
      contenderWeapon,
      loss,
      gain,
      damage,
      small,
      costLoss,
      bounce,
      lateLoss,
      negate,
      healthPayment,
    ],
    playerOne: {
      contender: hero,
      clash: [body, body],
      accessory: [relic, safe, weapon, contenderWeapon],
      hand: [loss, loss, gain, damage, small, costLoss, bounce, lateLoss, negate, healthPayment],
      deck: [green, green],
    },
    playerTwo: {
      contender: hero,
      health,
      hand: [healthPayment],
      clash: [body],
      accessory: [relic, weapon, contenderWeapon, { card: trap, faceDown: true, setOnTurn: 1 }],
      resource: Array.from({ length: resources }, () => green),
      deck: [green, green],
    },
  });
  if (equipped) {
    g.playerTwo.attach(weapon, g.playerTwo.at(body, "clash"));
    settle(g);
    g.playerTwo.attach(contenderWeapon, g.playerTwo.contender());
    settle(g);
    g.playerTwo.endTurn();
    settle(g);
    g.playerOne.turn("skip");
  }
  return g;
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function lose(g: Spec, definition = loss) {
  g.playerOne.play(g.playerOne.instances(definition).find((c) => c.zone === "hand")!);
  settle(g);
}
function attack(g: Spec, index = 0) {
  g.playerOne.attack(
    g.playerOne.instances(body).filter((c) => c.zone === "clash")[index]!,
    g.playerTwo.contender(),
  );
}
function send(g: Spec, target = g.playerOne.at(relic, "accessory")) {
  g.playerTwo.respond(trap, target);
  settle(g);
  return target;
}
it("sends the declared opposing Accessory after actual health loss", () => {
  const g = fixture();
  lose(g);
  attack(g);
  const target = send(g);
  expect(g.zone(target)).toBe("oblivion");
  expect(g.state.healthLostThisTurn["player-two"]).toBe(2);
});
it("does not send when no health was lost, but allows activation and requires a target", () => {
  const g = fixture();
  attack(g);
  const target = send(g);
  expect(g.zone(target)).toBe("accessory");
  expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
});
it("starting below maximum health is not health lost this turn", () => {
  const g = fixture(20);
  attack(g);
  expect(g.zone(send(g))).toBe("accessory");
});
it("regaining the lost health does not clear the history", () => {
  const g = fixture();
  lose(g);
  lose(g, gain);
  expect(g.playerTwo.health()).toBe(30);
  attack(g);
  expect(g.zone(send(g))).toBe("oblivion");
});
it("only the caster's Contender health loss enables the instruction", () => {
  const g = fixture();
  lose(g, costLoss);
  attack(g);
  expect(g.zone(send(g))).toBe("accessory");
});
it("damage that passes Contender defense records the actual health loss", () => {
  const g = fixture();
  lose(g, damage);
  expect(g.state.healthLostThisTurn["player-two"]).toBe(2);
  attack(g);
  expect(g.zone(send(g))).toBe("oblivion");
});
it("damage absorbed by defense does not count as health lost", () => {
  const g = fixture();
  lose(g, small);
  expect(g.state.healthLostThisTurn["player-two"]).toBe(0);
  attack(g);
  expect(g.zone(send(g))).toBe("accessory");
});
it("loss from an earlier Clash in this turn enables it", () => {
  const g = fixture();
  attack(g);
  g.clashToDamage();
  expect(g.state.healthLostThisTurn["player-two"]).toBe(2);
  attack(g, 1);
  expect(g.zone(send(g))).toBe("oblivion");
});
it("checks the loss condition at resolution after a Quick response", () => {
  const g = fixture();
  attack(g);
  const target = g.playerOne.at(relic, "accessory");
  g.playerTwo.respond(trap, target);
  g.playerOne.respond(lateLoss);
  settle(g);
  expect(g.zone(target)).toBe("oblivion");
});
it("can send a friendly Accessory", () => {
  const g = fixture();
  lose(g);
  attack(g);
  const target = g.playerTwo.at(relic, "accessory");
  send(g, target);
  expect(g.zone(target)).toBe("oblivion");
});
for (const definition of [weapon, contenderWeapon])
  it(`sends attached ${definition.name} without sending its host`, () => {
    const g = fixture(30, 2, true);
    lose(g);
    attack(g);
    const target = g.playerTwo.instances(definition)[0]!;
    send(g, target);
    expect(g.zone(target)).toBe("oblivion");
    expect(g.playerTwo.at(body, "clash")).toBeDefined();
    expect(g.playerTwo.health()).toBe(28);
  });
it("cannot target an opposing Accessory with Safeguard", () => {
  const g = fixture();
  lose(g);
  attack(g);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(trap, g.playerOne.at(safe, "accessory"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("rejects an invalid card type and insufficient payment before mutation", () => {
  const g = fixture();
  attack(g);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(trap, g.playerOne.instances(body)[0]!)).toBeTruthy();
  expect(g.state).toEqual(before);
  const h = fixture(30, 0);
  attack(h);
  const snapshot = structuredClone(h.state);
  expect(h.playerTwo.respondFail(trap, h.playerOne.at(relic, "accessory"))).toBeTruthy();
  expect(h.state).toEqual(snapshot);
});
it("a target returned to hand during a response is not sent", () => {
  const g = fixture();
  lose(g);
  attack(g);
  const target = g.playerOne.at(relic, "accessory");
  g.playerTwo.respond(trap, target);
  g.playerOne.respond(bounce, target);
  settle(g);
  expect(g.zone(target)).toBe("hand");
});
it("negation prevents the send", () => {
  const g = fixture();
  lose(g);
  attack(g);
  const target = g.playerOne.at(relic, "accessory");
  g.playerTwo.respond(trap, target);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.zone(target)).toBe("accessory");
});
it("keeps loss history through save and clears it for the next turn", () => {
  const g = fixture();
  lose(g);
  const resumed = Spec.fromState(structuredClone(g.state));
  expect(resumed.state.healthLostThisTurn["player-two"]).toBe(2);
  resumed.playerOne.endTurn();
  settle(resumed);
  expect(resumed.state.healthLostThisTurn["player-two"]).toBe(0);
});

it("paying health also records loss for the current turn", () => {
  const g = fixture();
  attack(g);
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(healthPayment, "hand").instanceId,
    healthReduction: 1,
  });
  settle(g);
  expect(g.state.healthLostThisTurn["player-two"]).toBe(1);
  g.clashToDamage();
  attack(g, 1);
  expect(g.zone(send(g))).toBe("oblivion");
});
