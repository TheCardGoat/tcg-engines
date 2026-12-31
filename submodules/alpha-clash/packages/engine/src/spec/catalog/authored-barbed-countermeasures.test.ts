import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { drainChoices } from "./helpers.ts";
import { Spec } from "../../testing/index.ts";
const barbed = getCard("ac-ac3-130");
const hero: AcContenderCard = {
  id: "barbed-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const action: AcActionCard = {
  id: "barbed-action",
  name: "Action",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const answered: AcAccessoryCard = {
  id: "barbed-answered",
  name: "Answered Trap",
  cardType: "accessory",
  subtype: "trap",
  colors: [],
  cost: { total: 0 },
  counterTags: ["counter-play"],
  effects: [],
};
const extra: AcAccessoryCard = { ...answered, id: "barbed-extra", name: "Extra Trap" };
const ambush: AcClashCard = {
  id: "barbed-ambush",
  name: "Ambush",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 5,
  keywords: ["ambush"],
  counterTags: ["counter-play"],
};
const relic: AcAccessoryCard = {
  id: "barbed-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const negate: AcActionCard = {
  ...action,
  id: "barbed-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
const bounce: AcActionCard = {
  ...negate,
  id: "barbed-bounce",
  name: "Bounce",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["accessory"], chosen: true } }],
};
function game(count = 2, resources = 1, turn = 1, defense = 0, reply = negate) {
  const defender: AcContenderCard = { ...hero, id: "barbed-defender", defense };
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, defender, action, answered, extra, ambush, relic, negate, bounce, reply],
    playerOne: {
      contender: hero,
      health: 20,
      hand: [action, extra],
      resource: Array.from({ length: resources }, () => action),
      accessory: [
        { card: barbed, faceDown: true, setOnTurn: turn },
        { card: extra, faceDown: true, setOnTurn: 1 },
      ],
    },
    playerTwo: {
      contender: defender,
      health: 20,
      hand: [extra, reply, bounce],
      resource: [action],
      accessory: [
        { card: answered, faceDown: true, setOnTurn: 1 },
        ...Array.from({ length: count }, () => ({ card: extra, faceDown: true, setOnTurn: 1 })),
        { card: ambush, faceDown: true, setOnTurn: 1 },
        relic,
      ],
    },
  });
}
function begin(g: Spec) {
  g.playerOne.play(action);
  g.playerTwo.respond(answered);
}
function respond(g: Spec, targetId = "player-two") {
  g.run({
    type: "respond",
    playerId: "player-one",
    cardId: g.playerOne.at(barbed, "accessory").instanceId,
    targetId,
  });
}
function settle(g: Spec) {
  while (
    g.state.phase.name !== "complete" &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it("counts the activated Trap, two set Traps, and a face-down Ambush at resolution", () => {
  const g = game();
  begin(g);
  respond(g);
  settle(g);
  expect(g.playerTwo.health()).toBe(16);
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerOne.at(barbed, "oblivion").zone).toBe("oblivion");
});
it("can target its own player and includes Barbed Countermeasures itself", () => {
  const g = game();
  begin(g);
  respond(g, "player-one");
  settle(g);
  expect(g.playerOne.health()).toBe(18);
  expect(g.playerTwo.health()).toBe(20);
});
it.each([undefined, "unknown"])("requires a valid declared player target %s", (targetId) => {
  const g = game();
  begin(g);
  const error = g.fail({
    type: "respond",
    playerId: "player-one",
    cardId: g.playerOne.at(barbed, "accessory").instanceId,
    targetId,
  });
  expect(error).not.toBe("");
  expect(g.playerOne.at(action, "resource").ready).toBe(true);
  expect(g.playerOne.at(barbed, "accessory").faceDown).toBe(true);
});
it("does not accept a Contender ID instead of a player ID", () => {
  const g = game();
  begin(g);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-one",
      cardId: g.playerOne.at(barbed, "accessory").instanceId,
      targetId: g.playerTwo.contender().instanceId,
    }),
  ).not.toBe("");
});
it("rejects extra player declarations before payment", () => {
  const g = game();
  begin(g);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-one",
      cardId: g.playerOne.at(barbed, "accessory").instanceId,
      targetId: "player-two",
      targetIds: ["player-one"],
    }),
  ).not.toBe("");
  expect(g.playerOne.at(action, "resource").ready).toBe(true);
});
it.each([
  [0, 1],
  [1, 3],
])("rejects missing resources or a new Trap (%i,%i)", (count, turn) => {
  const g = game(2, count, turn);
  begin(g);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-one",
      cardId: g.playerOne.at(barbed, "accessory").instanceId,
      targetId: "player-two",
    }),
  ).not.toBe("");
});
it("cannot answer Counter-Play before an opponent activates a Trap", () => {
  const g = game();
  g.playerOne.play(action);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-one",
      cardId: g.playerOne.at(barbed, "accessory").instanceId,
      targetId: "player-two",
    }),
  ).not.toBe("");
});
it("negation prevents all damage", () => {
  const g = game();
  begin(g);
  respond(g);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerTwo.health()).toBe(20);
});
it("reads the Trap count after a response removes a Trap", () => {
  const g = game();
  begin(g);
  respond(g);
  g.playerTwo.respond(bounce, g.playerTwo.at(extra, "accessory"));
  settle(g);
  expect(g.playerTwo.health()).toBe(17);
});
it("hand Traps and face-up Relics are not counted", () => {
  const g = game(0);
  begin(g);
  respond(g);
  settle(g);
  expect(g.playerTwo.health()).toBe(18);
});
it("Contender defense reduces the non-Clash damage", () => {
  const g = game(2, 1, 1, 2);
  begin(g);
  respond(g);
  settle(g);
  expect(g.playerTwo.health()).toBe(18);
});
it("protection from targeting a Contender does not block a player target", () => {
  const protectedHero: AcContenderCard = {
    ...hero,
    id: "barbed-protected",
    abilities: [
      {
        kind: "static",
        text: "This Contender cannot be targeted by opponents",
        targetGuard: { opponentsOnly: true, target: { type: "self" } },
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, protectedHero, action, answered],
    playerOne: {
      contender: hero,
      hand: [action],
      resource: [action],
      accessory: [{ card: barbed, faceDown: true, setOnTurn: 1 }],
    },
    playerTwo: {
      contender: protectedHero,
      health: 20,
      accessory: [{ card: answered, faceDown: true, setOnTurn: 1 }],
    },
  });
  begin(g);
  respond(g);
  settle(g);
  expect(g.playerTwo.health()).toBe(19);
});
it("saved Standby retains the player target and live Trap count", () => {
  const g = game();
  begin(g);
  respond(g);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.playerTwo.health()).toBe(16);
});
it("damage can defeat the selected Contender", () => {
  const fragile = { ...hero, id: "barbed-fragile", health: 1 };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, fragile, action, answered],
    playerOne: {
      contender: hero,
      hand: [action],
      resource: [action],
      accessory: [{ card: barbed, faceDown: true, setOnTurn: 1 }],
    },
    playerTwo: {
      contender: fragile,
      accessory: [{ card: answered, faceDown: true, setOnTurn: 1 }],
    },
  });
  begin(g);
  respond(g);
  settle(g);
  expect(g.state.phase).toMatchObject({ name: "complete", winner: "player-one" });
});

it("an activated Ambush still counts as a Trap until it enters the Clash Zone", () => {
  const g = game();
  g.playerOne.play(action);
  g.playerTwo.respond(ambush);
  respond(g);
  settle(g);
  expect(g.playerTwo.health()).toBe(16);
  expect(g.playerTwo.at(ambush, "clash").zone).toBe("clash");
});
it("a response that sets another Trap increases the live damage count", () => {
  const set: AcActionCard = {
    ...negate,
    id: "barbed-set",
    effects: [
      {
        type: "setFaceDown",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["accessory"],
          zones: ["hand"],
          subtypes: ["trap"],
        },
      },
    ],
  };
  const g = game(2, 1, 1, 0, set);
  begin(g);
  respond(g);
  g.playerTwo.respond(set);
  settle(g);
  expect(g.playerTwo.health()).toBe(15);
});
it("zero Traps at resolution causes no damage", () => {
  const remove: AcActionCard = {
    ...negate,
    id: "barbed-remove-all",
    effects: [
      {
        type: "returnToHand",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["accessory"],
          subtypes: ["trap"],
          zones: ["accessory"],
        },
      },
    ],
  };
  const g = game(2, 1, 1, 0, remove);
  begin(g);
  respond(g);
  g.playerTwo.respond(remove);
  settle(g);
  expect(g.playerTwo.health()).toBe(20);
});
it.each(["ac-ac6-120", "ac-ac6-119"])(
  "%s does not activate its Accessory-zone entry when a Clash card hits a Contender",
  (id) => {
    const shadow = getCard(id);
    const blue: AcActionCard = { ...action, id: "barbed-blue", colors: ["blue"] };
    const attacker: AcClashCard = { ...ambush, id: "barbed-attacker", keywords: [], attack: 2 };
    const g = Spec.fromFixture({
      turnNumber: 3,
      definitions: [hero, blue, attacker],
      playerOne: {
        contender: hero,
        clash: [attacker],
        resource: [blue, blue, blue, blue],
        accessory: [{ card: shadow, faceDown: true, setOnTurn: 1 }],
      },
      playerTwo: { contender: hero },
    });
    g.playerOne.attack(g.playerOne.at(attacker, "clash"), g.playerTwo.contender());
    g.clashToDamage();
    settle(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.at(shadow, "accessory").faceDown).toBe(true);
  },
);
it.each(["ac-ac6-120", "ac-ac6-119"])(
  "%s does not repeat its Accessory-zone entry ability when already in the Clash Zone",
  (id) => {
    const shadow = getCard(id);
    const blue: AcActionCard = { ...action, id: "barbed-blue", colors: ["blue"] };
    const attacker: AcContenderCard = { ...hero, id: "barbed-attacking-hero", attack: 2 };
    const g = Spec.fromFixture({
      turnNumber: 3,
      definitions: [hero, attacker, blue],
      playerOne: { contender: attacker, clash: [shadow], resource: [blue, blue, blue, blue] },
      playerTwo: { contender: hero },
    });
    g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
    g.clashToDamage();
    settle(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.at(shadow, "clash").zone).toBe("clash");
  },
);

it.each(["ac-ac6-120", "ac-ac6-119"])(
  "%s enters under its effect controller after a set copy changes control",
  (id) => {
    const shadow = getCard(id);
    const blue: AcActionCard = { ...action, id: "barbed-blue", colors: ["blue"] };
    const attacker: AcContenderCard = { ...hero, id: "barbed-attacking-hero", attack: 2 };
    const control: AcActionCard = {
      ...action,
      id: "barbed-control",
      effects: [
        { type: "takeControl", target: { type: "card", zones: ["accessory"], chosen: true } },
      ],
    };
    const g = Spec.fromFixture({
      turnNumber: 3,
      definitions: [hero, attacker, blue, control],
      playerOne: { contender: attacker, hand: [control], resource: [blue, blue, blue, blue] },
      playerTwo: { contender: hero, accessory: [{ card: shadow, faceDown: true, setOnTurn: 1 }] },
    });
    const ref = g.playerTwo.at(shadow, "accessory");
    g.playerOne.playAndResolve(control, ref);
    expect(ref.controller).toBe("player-one");
    g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
    g.clashToDamage();
    for (
      let step = 0;
      step < 24 && (g.state.pendingChoices.length || g.state.responseWindow);
      step++
    ) {
      drainChoices(g, "yes");
      if (g.state.responseWindow && !g.state.pendingChoices.length)
        g.asPlayer(g.state.responseWindow.openFor).passRound();
    }
    expect(g.zone(ref)).toBe("clash");
    expect(ref.controller).toBe("player-one");
    expect(ref.owner).toBe("player-two");
    expect(g.state.clashEnteredThisTurn).toEqual({ "player-one": 1, "player-two": 0 });
  },
);

it("a face-down Trap that changes control is counted for its new controller", () => {
  const control: AcActionCard = {
    ...negate,
    id: "barbed-response-control",
    effects: [
      {
        type: "takeControl",
        target: {
          type: "card",
          controller: "opponent",
          cardTypes: ["accessory"],
          subtypes: ["trap"],
          zones: ["accessory"],
          chosen: true,
        },
      },
    ],
  };
  const g = game(2, 1, 1, 0, control);
  begin(g);
  respond(g);
  const selected = g.playerOne.at(extra, "accessory");
  g.playerTwo.respond(control, selected);
  settle(g);
  expect(selected.controller).toBe("player-two");
  expect(selected.owner).toBe("player-one");
  expect(selected.faceDown).toBe(true);
  expect(g.playerTwo.health()).toBe(15);
});
