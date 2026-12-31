import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcAccessoryCard,
  AcCardDefinition,
} from "@tcg/alpha-clash-types";
import { projectState } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const fire = getCard("ac-ac4-031");
const resource: AcActionCard = {
  id: "fire-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const white: AcActionCard = { ...resource, id: "fire-white", colors: ["white"] };
const clash: AcClashCard = {
  id: "fire-clash",
  name: "Captured Clash",
  cardType: "clash",
  colors: ["blue"],
  cost: { total: 2, pips: { blue: 2 } },
  attack: 3,
  defense: 5,
  abilities: [
    {
      kind: "triggered",
      text: "Draw on Enter",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
const other: AcClashCard = { ...clash, id: "fire-other", name: "Other", abilities: [] };
const action: AcActionCard = {
  ...resource,
  id: "fire-action",
  name: "Captured Action",
  colors: ["blue"],
  cost: { total: 2, pips: { blue: 2 } },
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
};
const quick: AcActionCard = {
  ...action,
  id: "fire-quick",
  name: "Captured Quick",
  subtype: "quick",
  counterTags: ["counter-play"],
};
const buff: AcActionCard = {
  ...action,
  id: "fire-buff",
  name: "Captured Buff",
  subtype: "clash-buff",
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", controller: "friendly", zones: ["clash"], chosen: true },
      attack: 2,
      defense: 0,
      duration: "endOfClash",
    },
  ],
};
const relic: AcAccessoryCard = {
  id: "fire-relic",
  name: "Captured Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: ["blue"],
  cost: { total: 2, pips: { blue: 2 } },
};
const bounce: AcActionCard = {
  ...resource,
  id: "fire-bounce",
  effects: [
    { type: "returnToHand", target: { type: "card", zones: ["clash", "accessory"], chosen: true } },
  ],
};
const send: AcActionCard = {
  ...bounce,
  id: "fire-send",
  effects: [{ type: "sendToOblivion", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const negate: AcActionCard = {
  ...resource,
  id: "fire-negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
function fixture(
  card: AcCardDefinition = clash,
  hand: readonly (AcActionCard | AcClashCard)[] = [resource],
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      resource,
      white,
      clash,
      other,
      action,
      quick,
      buff,
      relic,
      bounce,
      send,
      negate,
      card,
    ],
    playerOne: {
      hand: [fire, bounce, send],
      resource: [resource, resource, white, white, white, white],
      clash: [other],
      deck: [resource, resource, resource],
    },
    playerTwo: { hand, oblivion: [card, other], deck: [resource, resource, resource] },
  });
}
function settle(g: Spec) {
  for (let i = 0; i < 30 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function choose(g: Spec, optionId: string) {
  const c = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
  settle(g);
}
function select(g: Spec, name: string) {
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Missing selection");
  const o = c.options.find((o) => o.label === name);
  if (!o) throw new Error(`Missing ${name}`);
  choose(g, o.id);
}
function cast(g: Spec, id: string) {
  g.run({ type: "playCard", playerId: "player-one", cardId: id });
}
function castFail(g: Spec, id: string) {
  return g.fail({ type: "playCard", playerId: "player-one", cardId: id });
}
function grant(g: Spec, name = clash.name) {
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(fire, "hand").instanceId,
    targetId: "player-two",
  });
  settle(g);
  select(g, name);
}
it("discards the opponent's card, then grants permission to play the selected Oblivion card", () => {
  const g = fixture();
  grant(g);
  expect(g.playerTwo.handCount()).toBe(0);
  expect(g.state.playPermissions).toHaveLength(1);
  expect(g.playerTwo.at(clash, "oblivion").controller).toBe("player-two");
});
it("an opponent with no hand remains a legal target", () => {
  const g = fixture(clash, []);
  grant(g);
  expect(g.state.playPermissions).toHaveLength(1);
});
it("may decline the play permission", () => {
  const g = fixture();
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(fire, "hand").instanceId,
    targetId: "player-two",
  });
  settle(g);
  select(g, "Done");
  expect(g.state.playPermissions).toHaveLength(0);
});
it("opponent chooses which card to discard and that card can be selected", () => {
  const g = fixture(clash, [action, resource]);
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(fire, "hand").instanceId,
    targetId: "player-two",
  });
  settle(g);
  expect(g.state.pendingChoices[0].playerId).toBe("player-two");
  choose(g, g.playerTwo.at(action, "hand").instanceId);
  select(g, action.name);
  expect(g.state.playPermissions[0].cardId).toBe(g.playerTwo.at(action, "oblivion").instanceId);
});
it("plays the captured Clash with white resources under the caster's control and fires Enter", () => {
  const g = fixture();
  grant(g);
  const id = g.playerTwo.at(clash, "oblivion").instanceId;
  const hand = g.playerOne.handCount();
  cast(g, id);
  settle(g);
  expect(g.state.cards[id].controller).toBe("player-one");
  expect(g.state.cards[id].owner).toBe("player-two");
  expect(g.state.cards[id].zone).toBe("clash");
  expect(g.playerOne.handCount()).toBe(hand + 1);
  expect(g.state.playPermissions).toHaveLength(0);
  g.playerOne.play(bounce, g.state.cards[id]);
  settle(g);
  expect(g.state.cards[id].zone).toBe("banished");
  expect(g.state.cards[id].controller).toBe("player-two");
});
it("a captured Action resolves for its caster then leaves play to its owner's Banished Zone", () => {
  const g = fixture(action);
  grant(g, action.name);
  const id = g.playerTwo.at(action, "oblivion").instanceId;
  const before = g.playerOne.handCount();
  cast(g, id);
  settle(g);
  expect(g.playerOne.handCount()).toBe(before + 1);
  expect(g.state.cards[id].zone).toBe("banished");
  expect(g.state.cards[id].owner).toBe("player-two");
});
it("the permission expires when the turn ends", () => {
  const g = fixture();
  grant(g);
  g.playerOne.endTurn();
  g.playerTwo.pass();
  g.playerTwo.endTurn();
  g.playerOne.pass();
  castFail(g, g.playerTwo.at(clash, "oblivion").instanceId);
  expect(g.state.playPermissions).toHaveLength(0);
});
it("another Oblivion card cannot use the permission", () => {
  const g = fixture();
  grant(g);
  castFail(g, g.playerTwo.at(other, "oblivion").instanceId);
  expect(g.state.playPermissions).toHaveLength(1);
});
it("a failed declaration does not transfer control or consume permission", () => {
  const expensive: AcClashCard = {
    ...clash,
    id: "fire-expensive",
    name: "Expensive",
    cost: { total: 9, pips: { blue: 9 } },
  };
  const g = fixture(expensive);
  grant(g, expensive.name);
  const id = g.playerTwo.at(expensive, "oblivion").instanceId;
  castFail(g, id);
  expect(g.state.cards[id].controller).toBe("player-two");
  expect(g.state.playPermissions).toHaveLength(1);
});
it("a saved permission survives through play and banishment", () => {
  const g = fixture();
  grant(g);
  const h = Spec.fromState(structuredClone(g.state));
  const id = h.playerTwo.at(clash, "oblivion").instanceId;
  cast(h, id);
  settle(h);
  const saved = Spec.fromState(structuredClone(h.state));
  saved.playerOne.play(send, saved.state.cards[id]);
  settle(saved);
  expect(saved.state.cards[id].zone).toBe("banished");
});
it("a negated captured Clash goes to its owner's Oblivion and cannot reuse the permission", () => {
  const h = Spec.fromFixture({
    turnNumber: 3,
    definitions: [clash, resource, white, negate],
    playerOne: { hand: [fire], resource: [resource, resource, white, white], deck: [resource] },
    playerTwo: { hand: [resource, negate], oblivion: [clash], deck: [resource] },
  });
  h.run({
    type: "playCard",
    playerId: "player-one",
    cardId: h.playerOne.at(fire, "hand").instanceId,
    targetId: "player-two",
  });
  settle(h);
  choose(h, h.playerTwo.at(resource, "hand").instanceId);
  select(h, clash.name);
  const id = h.playerTwo.at(clash, "oblivion").instanceId;
  cast(h, id);
  h.playerTwo.respond(negate);
  settle(h);
  expect(h.state.cards[id].zone).toBe("oblivion");
  expect(h.state.playPermissions).toHaveLength(0);
});
it.each(["player-one", undefined])("requires an opponent target, rejecting %s", (targetId) => {
  const g = fixture();
  g.fail({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(fire, "hand").instanceId,
    targetId,
  });
});
it("the selected Quick Action obeys response timing", () => {
  const g = fixture(quick);
  grant(g, quick.name);
  const id = g.playerTwo.at(quick, "oblivion").instanceId;
  expect(castFail(g, id)).toContain("response");
  expect(g.state.playPermissions).toHaveLength(1);
});
it("the selected Quick Action can answer a legal opponent play", () => {
  const response: AcActionCard = {
    ...resource,
    id: "fire-counter",
    subtype: "quick",
    counterTags: ["counter-attack"],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [resource, white, quick, response, other],
    playerOne: {
      hand: [fire],
      resource: [resource, resource, white, white],
      clash: [other],
      deck: [resource, resource],
    },
    playerTwo: { hand: [resource, response], oblivion: [quick], deck: [resource] },
  });
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(fire, "hand").instanceId,
    targetId: "player-two",
  });
  settle(g);
  choose(g, g.playerTwo.at(resource, "hand").instanceId);
  select(g, quick.name);
  g.playerOne.attack(other, g.playerTwo.contender());
  g.playerTwo.respond(response);
  const id = g.playerTwo.at(quick, "oblivion").instanceId;
  g.run({ type: "respond", playerId: "player-one", cardId: id });
  settle(g);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.state.playPermissions).toHaveLength(0);
  expect(g.state.cards[id].zone).toBe("banished");
});
it("the banishment replacement survives the turn when the card was played", () => {
  const g = fixture();
  grant(g);
  const id = g.playerTwo.at(clash, "oblivion").instanceId;
  cast(g, id);
  settle(g);
  g.playerOne.endTurn();
  g.playerTwo.pass();
  g.playerTwo.endTurn();
  g.playerOne.pass();
  g.playerOne.play(bounce, g.state.cards[id]);
  settle(g);
  expect(g.state.cards[id].zone).toBe("banished");
});
it("a captured Relic enters under the caster's control and is banished when returned", () => {
  const g = fixture(relic);
  grant(g, relic.name);
  const id = g.playerTwo.at(relic, "oblivion").instanceId;
  cast(g, id);
  settle(g);
  expect(g.state.cards[id].zone).toBe("accessory");
  expect(g.state.cards[id].controller).toBe("player-one");
  g.playerOne.play(bounce, g.state.cards[id]);
  settle(g);
  expect(g.state.cards[id].zone).toBe("banished");
});
it("a captured Clash Buff plays only at its normal buff step", () => {
  const g = fixture(buff);
  grant(g, buff.name);
  const id = g.playerTwo.at(buff, "oblivion").instanceId;
  expect(castFail(g, id)).toContain("Clash");
  g.playerOne.attack(other, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.pass();
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: id,
    targetId: g.playerOne.at(other, "clash").instanceId,
  });
  settle(g);
  expect(g.playerOne.atk(g.playerOne.at(other, "clash"))).toBe(5);
  expect(g.state.playPermissions).toHaveLength(0);
  expect(g.state.cards[id].zone).toBe("banished");
});
it("the original owner cannot spend the other player's permission", () => {
  const g = fixture();
  grant(g);
  const id = g.playerTwo.at(clash, "oblivion").instanceId;
  g.fail({ type: "playCard", playerId: "player-two", cardId: id });
  expect(g.state.cards[id].controller).toBe("player-two");
  expect(g.state.playPermissions).toHaveLength(1);
});
it("a card that leaves Oblivion and is discarded again cannot reuse the old permission", () => {
  const move: AcActionCard = {
    ...resource,
    id: "fire-move",
    effects: [
      { type: "returnToHand", target: { type: "card", zones: ["oblivion"], chosen: true } },
      { type: "discard", controller: "opponent", amount: 1 },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [clash, move, resource, white],
    playerOne: {
      hand: [fire, move],
      resource: [resource, resource, white, white],
      deck: [resource],
    },
    playerTwo: { oblivion: [clash], deck: [resource] },
  });
  grant(g);
  const id = g.playerTwo.at(clash, "oblivion").instanceId;
  g.playerOne.play(move, g.state.cards[id]);
  settle(g);
  expect(g.state.cards[id].zone).toBe("oblivion");
  castFail(g, id);
  expect(g.state.cards[id].controller).toBe("player-two");
});
it.each(["blue", "red"] as const)(
  "a %s cost reduction applies before any-color payment",
  (color) => {
    const discount: AcClashCard = {
      ...other,
      id: `fire-discount-${color}`,
      abilities: [
        {
          kind: "static",
          text: "Costs one colored resource less",
          playCostReduction: {
            target: { type: "card", controller: "friendly", cardTypes: ["clash"] },
            amount: 1,
            color,
          },
        },
      ],
    };
    const g = Spec.fromFixture({
      turnNumber: 3,
      definitions: [clash, discount, resource, white],
      playerOne: {
        hand: [fire],
        clash: [discount],
        resource: [resource, resource, white, white],
        deck: [resource, resource],
      },
      playerTwo: { oblivion: [clash], deck: [resource] },
    });
    grant(g);
    const before = Object.values(g.state.cards).filter(
      (c) => c.controller === "player-one" && c.zone === "resource" && c.ready,
    ).length;
    cast(g, g.playerTwo.at(clash, "oblivion").instanceId);
    settle(g);
    const after = Object.values(g.state.cards).filter(
      (c) => c.controller === "player-one" && c.zone === "resource" && c.ready,
    ).length;
    expect(before - after).toBe(color === "blue" ? 1 : 2);
  },
);
it("an inherited mandatory play condition is evaluated for the prospective controller", () => {
  const gated: AcClashCard = {
    ...clash,
    id: "fire-gated",
    name: "Gated",
    playCondition: { text: "Requires open Portal", condition: { type: "portal", open: true } },
  };
  const g = fixture(gated);
  grant(g, gated.name);
  const id = g.playerTwo.at(gated, "oblivion").instanceId;
  expect(castFail(g, id)).toContain("Portal");
  expect(g.state.cards[id].controller).toBe("player-two");
});
it("an X cost must be declared and paid", () => {
  const x: AcActionCard = {
    ...action,
    id: "fire-x",
    name: "X",
    cost: { total: 0, x: true, pips: { blue: 1 } },
  };
  const g = fixture(x);
  grant(g, x.name);
  const id = g.playerTwo.at(x, "oblivion").instanceId;
  expect(castFail(g, id)).toContain("X");
  g.run({ type: "playCard", playerId: "player-one", cardId: id, xValue: 3 });
  settle(g);
  expect(g.state.playPermissions).toHaveLength(0);
});
it("cannot substitute a printed alternative non-resource cost", () => {
  const alternative: AcClashCard = {
    ...clash,
    id: "fire-alternative",
    name: "Alternative",
    alternateCost: {
      text: "Send a Clash",
      payments: [
        {
          target: { type: "card", controller: "friendly", zones: ["clash"] },
          amount: 1,
          destination: "oblivion",
        },
      ],
    },
  };
  const g = fixture(alternative);
  grant(g, alternative.name);
  g.fail({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerTwo.at(alternative, "oblivion").instanceId,
    alternateCostCardIds: [g.playerOne.at(other, "clash").instanceId],
  });
  expect(g.playerOne.at(other, "clash")).toBeDefined();
  expect(g.state.playPermissions).toHaveLength(1);
});
it("a friendly play condition uses the prospective caster's Contender", () => {
  const gated: AcClashCard = {
    ...clash,
    id: "fire-friendly-gate",
    name: "Friendly Gate",
    playCondition: {
      text: "Your Contender must have thirty health",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "gte", value: 30 },
      },
    },
  };
  const g = fixture(gated);
  grant(g, gated.name);
  const id = g.playerTwo.at(gated, "oblivion").instanceId;
  cast(g, id);
  settle(g);
  expect(g.state.cards[id].controller).toBe("player-one");
  expect(g.state.cards[id].zone).toBe("clash");
});
it("the second player can play the first player's selected card", () => {
  const g = Spec.fromFixture({
    turnNumber: 4,
    activePlayer: "player-two",
    definitions: [clash, resource, white],
    playerTwo: {
      hand: [fire],
      resource: [resource, resource, white, white],
      deck: [resource, resource],
    },
    playerOne: { oblivion: [clash], deck: [resource] },
  });
  g.run({
    type: "playCard",
    playerId: "player-two",
    cardId: g.playerTwo.at(fire, "hand").instanceId,
    targetId: "player-one",
  });
  settle(g);
  select(g, clash.name);
  const id = g.playerOne.at(clash, "oblivion").instanceId;
  g.run({ type: "playCard", playerId: "player-two", cardId: id });
  settle(g);
  expect(g.state.cards[id].controller).toBe("player-two");
  expect(g.state.cards[id].owner).toBe("player-one");
  expect(g.playerTwo.handCount()).toBe(1);
});
it("a saved captured Clash in Standby retains the leave-play replacement", () => {
  const g = fixture();
  grant(g);
  const id = g.playerTwo.at(clash, "oblivion").instanceId;
  cast(g, id);
  const h = Spec.fromState(structuredClone(g.state));
  settle(h);
  h.playerOne.play(bounce, h.state.cards[id]);
  settle(h);
  expect(h.state.cards[id].zone).toBe("banished");
});
it("playing a card from permission fires the normal played-card observers", () => {
  const watcher: AcClashCard = {
    ...other,
    id: "fire-watcher",
    abilities: [
      {
        kind: "triggered",
        text: "When you play a Clash, draw one",
        trigger: { event: "cardPlayed", cardType: "clash" },
        observer: { controller: "friendly", cardTypes: ["clash"] },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [clash, watcher, resource, white],
    playerOne: {
      hand: [fire],
      clash: [watcher],
      resource: [resource, resource, white, white],
      deck: [resource, resource, resource],
    },
    playerTwo: { oblivion: [clash], deck: [resource] },
  });
  grant(g);
  cast(g, g.playerTwo.at(clash, "oblivion").instanceId);
  settle(g);
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.state.cardsPlayedThisTurn["player-one"].clash).toBe(1);
});
it("a captured Clashground enters and its later replacement goes to the owner's Banished Zone", () => {
  const ground: AcCardDefinition = {
    id: "fire-ground",
    name: "Captured Ground",
    cardType: "clashground",
    colors: ["blue"],
    cost: { total: 2, pips: { blue: 2 } },
  };
  const replacement: AcCardDefinition = {
    ...ground,
    id: "fire-replacement",
    name: "Replacement",
    cost: { total: 0 },
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [ground, replacement, resource, white],
    playerOne: {
      hand: [fire, replacement],
      resource: [resource, resource, white, white],
      deck: [resource],
    },
    playerTwo: { oblivion: [ground], deck: [resource] },
  });
  grant(g, ground.name);
  const id = g.playerTwo.at(ground, "oblivion").instanceId;
  cast(g, id);
  settle(g);
  expect(g.state.cards[id].controller).toBe("player-one");
  expect(g.state.cards[id].zone).toBe("clashground");
  g.playerOne.play(replacement);
  settle(g);
  expect(g.state.cards[id].zone).toBe("banished");
  expect(g.state.cards[id].owner).toBe("player-two");
});
it("permission does not allow setting a Trap from the opponent's Oblivion", () => {
  const trap: AcAccessoryCard = {
    id: "fire-trap",
    name: "Trap",
    cardType: "accessory",
    subtype: "trap",
    colors: ["blue"],
    cost: { total: 2, pips: { blue: 2 } },
    counterTags: ["counter-play"],
    effects: [],
  };
  const g = fixture(trap);
  grant(g, trap.name);
  const id = g.playerTwo.at(trap, "oblivion").instanceId;
  expect(castFail(g, id)).toContain("set");
  g.fail({ type: "setCard", playerId: "player-one", cardId: id });
  expect(g.state.cards[id].controller).toBe("player-two");
  expect(g.state.playPermissions).toHaveLength(1);
});

it("the engine projection exposes a live permission to its player", () => {
  const g = fixture();
  grant(g);
  expect(projectState(g.state, "player-one").playPermissions).toHaveLength(1);
  expect(projectState(g.state, "player-two").playPermissions).toHaveLength(0);
  expect(projectState(g.state, "spectator").playPermissions).toHaveLength(0);
  cast(g, g.playerTwo.at(clash, "oblivion").instanceId);
  expect(projectState(g.state, "player-one").playPermissions).toHaveLength(0);
});
it("a negated captured Action leaves play to its owner's Banished Zone", () => {
  const g = fixture(action, [resource, negate]);
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(fire, "hand").instanceId,
    targetId: "player-two",
  });
  settle(g);
  choose(g, g.playerTwo.at(resource, "hand").instanceId);
  select(g, action.name);
  const id = g.playerTwo.at(action, "oblivion").instanceId;
  const before = g.playerOne.handCount();
  cast(g, id);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.handCount()).toBe(before);
  expect(g.state.cards[id].zone).toBe("banished");
  expect(g.state.cards[id].owner).toBe("player-two");
  expect(g.state.playPermissions).toHaveLength(0);
});
it("a captured Action retains its banish replacement across a saved effect choice", () => {
  const delayed: AcActionCard = {
    ...action,
    id: "fire-delayed-action",
    name: "Delayed Action",
    effects: [
      {
        type: "optional",
        prompt: "Draw?",
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const g = fixture(delayed);
  grant(g, delayed.name);
  const id = g.playerTwo.at(delayed, "oblivion").instanceId;
  cast(g, id);
  settle(g);
  expect(g.state.cards[id].zone).toBe("standby");
  const saved = Spec.fromState(structuredClone(g.state));
  choose(saved, "yes");
  settle(saved);
  expect(saved.state.cards[id].zone).toBe("banished");
  expect(saved.state.cards[id].owner).toBe("player-two");
  expect(g.state.cards[id].zone).toBe("standby");
});
it("a normal Action leaves Standby for Oblivion without a banish replacement", () => {
  const g = Spec.fromFixture({
    definitions: [action, white, resource],
    playerOne: { hand: [action], resource: [action, action], deck: [resource] },
  });
  g.playerOne.play(action);
  settle(g);
  expect(g.playerOne.at(action, "oblivion")).toBeDefined();
  expect(g.playerOne.handCount()).toBe(1);
});
it("Action departure fires a leaves-play observer under its effect controller", () => {
  const watcher: AcClashCard = {
    ...other,
    id: "fire-action-leave-watcher",
    name: "Action Leave Watcher",
    abilities: [
      {
        kind: "triggered",
        text: "Draw when a friendly Action leaves play",
        trigger: { event: "leavesPlay" },
        observer: { controller: "friendly", cardTypes: ["action"] },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [action, white, resource, watcher],
    playerOne: {
      hand: [action],
      resource: [action, action],
      clash: [watcher],
      deck: [resource, resource, resource],
    },
  });
  g.playerOne.play(action);
  settle(g);
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.playerOne.at(action, "oblivion")).toBeDefined();
});
