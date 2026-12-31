import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const touch = getCard("ac-ac5-030");
const resource: AcActionCard = {
  id: "touch-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const hero: AcContenderCard = {
  id: "touch-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["black"],
  health: 30,
  attack: 0,
  defense: 0,
};
const unit: AcClashCard = {
  id: "touch-unit",
  name: "Unit",
  cardType: "clash",
  colors: ["black"],
  cost: { total: 2 },
  attack: 1,
  defense: 8,
};
const costly: AcClashCard = { ...unit, id: "touch-costly", cost: { total: 3 } };
const exclusive: AcClashCard = {
  ...unit,
  id: "touch-exclusive",
  name: "Exclusive",
  keywords: ["exclusive"],
};
const weapon: AcAccessoryCard = {
  id: "touch-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: ["black"],
  cost: { total: 0 },
  attachCost: {},
};
const target = { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true } as const;
const grant: AcActionCard = {
  ...resource,
  id: "touch-grant",
  effects: [
    {
      type: "grantPlayFromOblivion",
      target: {
        type: "card",
        controller: "friendly",
        zones: ["oblivion"],
        cardTypes: ["action"],
        chosen: true,
      },
    },
  ],
};
const steal: AcActionCard = {
  ...resource,
  id: "touch-steal",
  effects: [{ type: "takeControl", target }],
};
const bounce: AcActionCard = {
  ...resource,
  id: "touch-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "returnToHand", target }],
};
const negate: AcActionCard = { ...bounce, id: "touch-negate", effects: [{ type: "negate" }] };
const copy: AcActionCard = {
  ...bounce,
  id: "touch-copy",
  effects: [
    {
      type: "copyAction",
      target: {
        type: "card",
        cardTypes: ["action"],
        zones: ["standby"],
        controller: "opponent",
        chosen: true,
      },
    },
  ],
};
const kill: AcActionCard = { ...resource, id: "touch-kill", effects: [{ type: "defeat", target }] };
const attach: AcActionCard = {
  ...resource,
  id: "touch-attach",
  effects: [
    {
      type: "attach",
      weapon: {
        type: "card",
        cardTypes: ["accessory"],
        subtypes: ["weapon"],
        zones: ["accessory"],
        chosen: true,
      },
      host: target,
    },
  ],
};
function fixture(fromOblivion = false, resources = 6) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      resource,
      hero,
      unit,
      costly,
      exclusive,
      weapon,
      grant,
      steal,
      bounce,
      negate,
      copy,
      kill,
      attach,
    ],
    playerOne: {
      contender: hero,
      health: 20,
      hand: [grant, steal, kill, attach, ...(!fromOblivion ? [touch, touch] : [])],
      oblivion: fromOblivion ? [touch] : [],
      clash: [unit, exclusive],
      resource: Array.from({ length: resources }, () => resource),
      deck: [resource, resource],
    },
    playerTwo: {
      contender: hero,
      health: 20,
      hand: [bounce, negate, copy],
      clash: [{ card: unit, ready: false, phaseDamage: 1 }, costly, exclusive],
      accessory: [weapon],
      deck: [resource, resource],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function permission(g: Spec) {
  g.playerOne.play(grant, g.playerOne.at(touch, "oblivion"));
  settle(g);
}
function start(
  g: Spec,
  from = false,
  victim = g.playerTwo.at(unit, "clash"),
  contender = g.playerTwo.contender(),
) {
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(touch, from ? "oblivion" : "hand").instanceId,
    targetId: victim.instanceId,
    targetIds: [contender.instanceId],
  });
}
function finish(g: Spec) {
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.turn("skip");
}

it("takes control until turn end without readying or changing ownership", () => {
  const g = fixture();
  const victim = g.playerTwo.at(unit, "clash");
  const original = structuredClone(victim);
  start(g);
  settle(g);
  expect(g.state.cards[victim.instanceId]).toMatchObject({
    controller: "player-one",
    owner: "player-two",
    ready: false,
    phaseDamage: 1,
    enteredPlayOnTurn: original.enteredPlayOnTurn,
  });
  expect(g.state.cards[victim.instanceId].objectVersion ?? 0).toBe(original.objectVersion ?? 0);
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerTwo.health()).toBe(20);
  finish(g);
  expect(g.state.cards[victim.instanceId].controller).toBe("player-two");
  expect(g.state.cards[victim.instanceId].controllerBeforeEndOfTurn).toBeUndefined();
});
it("an Oblivion play loses the declared Contender's health and gains the caster's", () => {
  const g = fixture(true);
  permission(g);
  start(g, true);
  settle(g);
  expect(g.playerOne.health()).toBe(21);
  expect(g.playerTwo.health()).toBe(19);
  expect(g.playerOne.instances(unit).filter((c) => c.zone === "clash")).toHaveLength(2);
});
it("the caster's own Contender is also a legal target", () => {
  const g = fixture(true);
  permission(g);
  start(g, true, g.playerTwo.at(unit, "clash"), g.playerOne.contender());
  settle(g);
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerTwo.health()).toBe(20);
});
it("missing the required second declaration fails before payment", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(touch, g.playerTwo.at(unit, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("a Clash card is not a legal Contender target", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(touch, "hand").instanceId,
      targetId: g.playerTwo.at(unit, "clash").instanceId,
      targetIds: [g.playerOne.at(unit, "clash").instanceId],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("initial cost three is not legal", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(touch, "hand").instanceId,
      targetId: g.playerTwo.at(costly, "clash").instanceId,
      targetIds: [g.playerTwo.contender().instanceId],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("unpaid black resources fail before control changes", () => {
  const g = fixture(false, 1);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(touch, "hand").instanceId,
      targetId: g.playerTwo.at(unit, "clash").instanceId,
      targetIds: [g.playerTwo.contender().instanceId],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("a removed first target does not stop the separate Oblivion health effect", () => {
  const g = fixture(true);
  permission(g);
  start(g, true);
  g.playerTwo.respond(bounce, g.playerTwo.at(unit, "clash"));
  settle(g);
  expect(g.playerTwo.at(unit, "hand")).toBeDefined();
  expect(g.playerOne.health()).toBe(21);
  expect(g.playerTwo.health()).toBe(19);
});
it("negation prevents control and both health changes", () => {
  const g = fixture(true);
  permission(g);
  start(g, true);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerTwo.at(unit, "clash")).toBeDefined();
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerTwo.health()).toBe(20);
});
it("attachments remain on their host with their original controller", () => {
  const g = fixture();
  const victim = g.playerTwo.at(unit, "clash");
  const w = g.playerTwo.at(weapon, "accessory");
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(attach, "hand").instanceId,
    targetId: w.instanceId,
    targetIds: [victim.instanceId],
  });
  settle(g);
  start(g);
  settle(g);
  expect(g.state.cards[w.instanceId]).toMatchObject({
    controller: "player-two",
    attachedTo: victim.instanceId,
    zone: "clash",
  });
  finish(g);
  expect(g.state.cards[w.instanceId].attachedTo).toBe(victim.instanceId);
});
it("leaving play clears the temporary control return", () => {
  const g = fixture();
  const victim = g.playerTwo.at(unit, "clash");
  start(g);
  settle(g);
  g.playerOne.play(kill, g.state.cards[victim.instanceId]);
  settle(g);
  expect(g.state.cards[victim.instanceId]).toMatchObject({
    zone: "oblivion",
    controller: "player-two",
    controllerBeforeEndOfTurn: undefined,
  });
  finish(g);
  expect(g.state.cards[victim.instanceId].zone).toBe("oblivion");
});
it("later permanent control supersedes the temporary return", () => {
  const g = fixture();
  const victim = g.playerTwo.at(unit, "clash");
  start(g);
  settle(g);
  g.playerOne.play(steal, g.state.cards[victim.instanceId]);
  settle(g);
  finish(g);
  expect(g.state.cards[victim.instanceId].controller).toBe("player-one");
});
it("overlapping temporary control retains the original baseline", () => {
  const g = fixture();
  const victim = g.playerTwo.at(unit, "clash");
  start(g);
  settle(g);
  start(g, false, g.state.cards[victim.instanceId]);
  settle(g);
  finish(g);
  expect(g.state.cards[victim.instanceId].controller).toBe("player-two");
});
it("temporary control returns to its previous controller rather than its owner", () => {
  const g = fixture();
  const victim = g.playerTwo.at(unit, "clash");
  g.playerOne.play(steal, victim);
  settle(g);
  start(g, false, g.state.cards[victim.instanceId]);
  settle(g);
  finish(g);
  expect(g.state.cards[victim.instanceId]).toMatchObject({
    controller: "player-one",
    owner: "player-two",
  });
});
it("an Exclusive conflict prevents taking control but not the independent health line", () => {
  const g = fixture(true);
  permission(g);
  start(g, true, g.playerTwo.at(exclusive, "clash"));
  settle(g);
  expect(g.playerTwo.at(exclusive, "clash")).toBeDefined();
  expect(g.playerOne.health()).toBe(21);
  expect(g.playerTwo.health()).toBe(19);
});
it("saved Standby retains the Oblivion play origin", () => {
  const g = fixture(true);
  permission(g);
  start(g, true);
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.playerOne.health()).toBe(21);
  expect(saved.playerTwo.health()).toBe(19);
  finish(saved);
  expect(saved.playerTwo.at(unit, "clash")).toBeDefined();
});

it("an Action copy was not played from Oblivion", () => {
  const g = fixture(true);
  permission(g);
  start(g, true, g.playerTwo.at(unit, "clash"), g.playerOne.contender());
  g.playerTwo.respond(copy, g.playerOne.at(touch, "standby"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.standby).toHaveLength(0);
  expect(g.playerOne.at(touch, "oblivion")).toBeDefined();
  expect(g.playerOne.instances(unit).filter((c) => c.zone === "clash")).toHaveLength(2);
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerTwo.health()).toBe(20);
});
