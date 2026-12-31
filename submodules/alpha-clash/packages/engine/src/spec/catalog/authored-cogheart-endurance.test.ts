import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { effectiveAttack, effectiveDefense } from "../../state.ts";
import { Spec } from "../../testing/index.ts";
const cog = getCard("ac-ac6-032");
const hero: AcContenderCard = {
  id: "cog-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["red"],
  health: 30,
  attack: 3,
  defense: 5,
};
const black: AcActionCard = {
  id: "cog-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "cog-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 8,
};
const second: AcClashCard = { ...body, id: "cog-second", name: "Second" };
const weapon: AcAccessoryCard = {
  id: "cog-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
};
const cw: AcAccessoryCard = {
  ...weapon,
  id: "cog-cw",
  name: "Contender Weapon",
  subtype: "contender-weapon",
};
const detach: AcActionCard = {
  ...black,
  id: "cog-detach",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [
    { type: "detach", target: { type: "card", zones: ["accessory", "clash"], chosen: true } },
  ],
};
const laterDetach: AcActionCard = {
  ...detach,
  id: "cog-later-detach",
  counterTags: ["counter-play"],
};
const bounce: AcActionCard = {
  ...black,
  id: "cog-bounce",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const negate: AcActionCard = { ...detach, id: "cog-negate", effects: [{ type: "negate" }] };
const attach: AcActionCard = {
  ...detach,
  id: "cog-attach",
  effects: [
    {
      type: "attach",
      weapon: {
        type: "card",
        exactNames: ["Weapon"],
        zones: ["accessory"],
        controller: "friendly",
      },
      host: { type: "attacking" },
    },
  ],
};
const diminish: AcActionCard = {
  ...black,
  id: "cog-diminish",
  effects: [{ type: "diminish", controller: "friendly", amount: 1 }],
};
const quickDiminish: AcActionCard = {
  ...diminish,
  id: "cog-quick-diminish",
  subtype: "quick",
  counterTags: ["counter-play"],
};
const noop: AcActionCard = {
  ...black,
  id: "cog-noop",
  subtype: "quick",
  counterTags: ["counter-attack"],
};
const draw: AcActionCard = {
  ...black,
  id: "cog-draw",
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
};
const send: AcActionCard = {
  ...black,
  id: "cog-send",
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        zones: ["hand"],
        controller: "friendly",
        exactNames: ["Cogheart Endurance"],
      },
    },
  ],
};
const relic: AcAccessoryCard = {
  id: "cog-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const definitions = [
  hero,
  black,
  body,
  second,
  weapon,
  cw,
  detach,
  laterDetach,
  bounce,
  negate,
  attach,
  diminish,
  quickDiminish,
  noop,
  draw,
  send,
  relic,
];
function settle(g: Spec) {
  while (
    g.state.phase.name !== "complete" &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function battle(armed = false, contender = false, resourceCount = 1, setOnTurn = 2) {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions,
    playerOne: {
      contender: hero,
      clash: [body],
      accessory: [weapon, cw],
      hand: [detach, laterDetach, negate, attach],
      deck: [black, black],
    },
    playerTwo: {
      contender: hero,
      accessory: [{ card: cog, faceDown: true, setOnTurn }],
      hand: [noop],
      resource: Array.from({ length: resourceCount }, () => black),
      deck: [black, black],
    },
  });
  if (armed)
    g.playerOne.attach(
      contender ? cw : weapon,
      contender ? g.playerOne.contender() : g.playerOne.at(body, "clash"),
    );
  g.playerOne.attack(
    contender ? g.playerOne.contender() : g.playerOne.at(body, "clash"),
    g.playerTwo.contender(),
  );
  return g;
}
function activate(g: Spec) {
  g.playerTwo.respond(cog);
}
function defense(g: Spec) {
  return effectiveDefense(g.state, g.playerTwo.contender().instanceId);
}
function discover(opposing = false, targetBody: AcClashCard = body) {
  const g = Spec.fromFixture({
    activePlayer: opposing ? "player-two" : "player-one",
    turnNumber: 3,
    definitions: [...definitions, targetBody],
    playerOne: {
      contender: hero,
      clash: [body, second],
      accessory: [weapon, cw, relic],
      hand: [diminish, quickDiminish, draw, send, bounce],
      deck: opposing ? [black, cog, black] : [cog, black, black],
    },
    playerTwo: {
      contender: hero,
      clash: [targetBody],
      accessory: [weapon, cw],
      hand: [noop],
      deck: [black, black],
    },
  });
  if (opposing) {
    g.playerTwo.attach(weapon, g.playerTwo.at(targetBody, "clash"));
    g.playerTwo.endTurn();
    settle(g);
    g.playerOne.turn("skip");
  } else {
    g.playerOne.attach(weapon, g.playerOne.at(body, "clash"));
    g.playerOne.attach(cw, g.playerOne.contender());
  }
  return g;
}
function choose(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Missing target choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
  settle(g);
}
function trigger(g: Spec) {
  g.playerOne.play(diminish);
  settle(g);
}
function attack(g: Spec, target = body) {
  g.playerOne.attack(g.playerOne.at(target, "clash"), g.playerTwo.contender());
  settle(g);
  g.clashToDamage();
  settle(g);
}
it("uses the printed black Counter - Attack Trap and mandatory Discover", () => {
  expect(cog).toMatchObject({
    cardType: "accessory",
    subtype: "trap",
    cost: { total: 1, pips: { black: 1 } },
    counterTags: ["counter-attack"],
  });
  expect(cog.text).toContain("Discover");
  expect(cog.text).toContain("next clash this turn");
});
it.each([false, true])(
  "an armed Clash/Contender attacker gives +0/+2: Contender=%s",
  (contender) => {
    const g = battle(true, contender);
    activate(g);
    settle(g);
    expect(defense(g)).toBe(7);
    expect(g.playerTwo.at(cog, "oblivion")).toBeDefined();
    g.clashToDamage();
    settle(g);
    expect(defense(g)).toBe(5);
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);
it("may activate against an unarmed attacker but gives no defense", () => {
  const g = battle();
  activate(g);
  settle(g);
  expect(defense(g)).toBe(5);
  expect(g.playerTwo.at(cog, "oblivion")).toBeDefined();
});
it("checks the attacker's Weapon after a response detaches it", () => {
  const g = battle(true);
  activate(g);
  g.playerOne.respond(detach, g.playerOne.at(weapon, "clash"));
  settle(g);
  expect(defense(g)).toBe(5);
});
it("checks a Weapon attached by a response before the Trap resolves", () => {
  const g = battle();
  activate(g);
  g.playerOne.respond(attach);
  settle(g);
  expect(g.playerOne.at(weapon, "clash").attachedTo).toBe(g.playerOne.at(body, "clash").instanceId);
  expect(defense(g)).toBe(7);
});
it("the resolved defense stays fixed after the Weapon is later detached", () => {
  const g = battle(true);
  activate(g);
  g.playerOne.passRound();
  expect(defense(g)).toBe(7);
  g.playerTwo.respond(noop);
  g.playerOne.respond(laterDetach, g.playerOne.at(weapon, "clash"));
  settle(g);
  expect(g.playerOne.at(weapon, "accessory").attachedTo).toBeUndefined();
  expect(defense(g)).toBe(7);
  g.clashToDamage();
  settle(g);
  expect(defense(g)).toBe(5);
});

it("negating the Trap prevents the defense gain", () => {
  const g = battle(true);
  activate(g);
  g.playerOne.respond(negate);
  settle(g);
  expect(defense(g)).toBe(5);
});
it("saved activation retains the armed condition and payment", () => {
  const g = battle(true);
  activate(g);
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(defense(saved)).toBe(7);
  expect(saved.playerTwo.at(black, "resource").ready).toBe(false);
});
it("requires its black payment", () => {
  const g = battle(true, false, 0);
  expect(g.playerTwo.respondFail(cog)).toBeTruthy();
});
it("cannot activate on the turn it was set", () => {
  const g = battle(true, false, 1, 3);
  expect(g.playerTwo.respondFail(cog)).toBeTruthy();
});
it("Discover chooses an armed friendly Clash and expires after the next Clash", () => {
  const g = discover();
  trigger(g);
  const choice = g.state.pendingChoices[0];
  expect(choice.kind).toBe("target");
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: "no",
    }),
  ).toBeTruthy();
  const id = g.playerOne.at(body, "clash").instanceId;
  choose(g, id);
  expect(effectiveAttack(g.state, id)).toBe(3);
  attack(g, second);
  expect(effectiveAttack(g.state, id)).toBe(2);
});
it("Discover can buff an armed friendly Contender", () => {
  const g = discover();
  trigger(g);
  const id = g.playerOne.contender().instanceId;
  choose(g, id);
  expect(effectiveAttack(g.state, id)).toBe(4);
});
it("Discover can buff an armed opposing Clash", () => {
  const g = discover(true);
  trigger(g);
  const id = g.playerTwo.at(body, "clash").instanceId;
  choose(g, id);
  expect(effectiveAttack(g.state, id)).toBe(3);
});
it("Discover cannot choose an unarmed card, unattached Weapon, or Relic", () => {
  const g = discover();
  trigger(g);
  const c = g.state.pendingChoices[0];
  for (const id of [
    g.playerOne.at(second, "clash").instanceId,
    g.playerTwo.contender().instanceId,
    g.playerOne.at(relic, "accessory").instanceId,
    g.playerTwo.at(cw, "accessory").instanceId,
  ])
    expect(
      g.fail({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id }),
    ).toBeTruthy();
  choose(g, g.playerOne.at(body, "clash").instanceId);
});
it("Discover excludes opposing Safeguard but remains mandatory for legal candidates", () => {
  const safe: AcClashCard = { ...body, id: "cog-safe", keywords: ["safeguard"] };
  const g = discover(true, safe);
  trigger(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.at(safe, "clash")).toBeDefined();
});
it("Discover during a clash skips that clash and expires after the next one", () => {
  const g = discover();
  g.playerOne.attack(g.playerOne.at(second, "clash"), g.playerTwo.contender());
  g.playerTwo.respond(noop);
  g.playerOne.respond(quickDiminish);
  settle(g);
  const id = g.playerOne.at(body, "clash").instanceId;
  choose(g, id);
  expect(effectiveAttack(g.state, id)).toBe(3);
  g.clashToDamage();
  settle(g);
  expect(effectiveAttack(g.state, id)).toBe(3);
  attack(g);
  expect(effectiveAttack(g.state, id)).toBe(2);
});
it("Discover expires at turn end if no next clash occurs", () => {
  const g = discover();
  trigger(g);
  const id = g.playerOne.at(body, "clash").instanceId;
  choose(g, id);
  g.playerOne.endTurn();
  settle(g);
  expect(effectiveAttack(g.state, id)).toBe(2);
});
it("Discover saves the target choice and rejects the wrong actor", () => {
  const g = discover();
  trigger(g);
  const saved = Spec.fromState(structuredClone(g.state)),
    c = saved.state.pendingChoices[0],
    id = saved.playerOne.at(body, "clash").instanceId;
  expect(
    saved.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: id }),
  ).toBeTruthy();
  choose(saved, id);
  expect(effectiveAttack(saved.state, id)).toBe(3);
});
it("drawing this Trap does not Discover", () => {
  const g = discover();
  g.playerOne.play(draw);
  settle(g);
  expect(g.playerOne.at(cog, "hand")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("sending this Trap from hand does not Discover", () => {
  const g = discover();
  g.playerOne.play(draw);
  settle(g);
  g.playerOne.play(send);
  settle(g);
  expect(g.playerOne.at(cog, "oblivion")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});

it("the Discover bonus stays fixed after detaching the Weapon", () => {
  const g = discover();
  trigger(g);
  const id = g.playerOne.at(body, "clash").instanceId;
  choose(g, id);
  g.playerOne.detach(weapon);
  expect(effectiveAttack(g.state, id)).toBe(3);
  attack(g, second);
  expect(effectiveAttack(g.state, id)).toBe(2);
});
it("the Discover bonus does not follow a card that leaves and re-enters play", () => {
  const g = discover();
  trigger(g);
  const id = g.playerOne.at(body, "clash").instanceId;
  choose(g, id);
  const version = g.state.cards[id].objectVersion;
  g.playerOne.play(bounce, g.playerOne.at(body, "clash"));
  settle(g);
  g.playerOne.play(body);
  settle(g);
  expect(g.state.cards[id].zone).toBe("clash");
  expect(g.state.cards[id].objectVersion).not.toBe(version);
  expect(effectiveAttack(g.state, id)).toBe(2);
});
