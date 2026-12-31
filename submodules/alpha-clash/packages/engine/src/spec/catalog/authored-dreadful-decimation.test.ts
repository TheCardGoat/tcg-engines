import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const trap = getCard("ac-ac3-046");
const hero: AcContenderCard = {
  id: "dreadful-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "dreadful-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 8,
  defense: 7,
};
const harbinger: AcClashCard = {
  ...body,
  id: "dreadful-harbinger",
  name: "Harbinger",
  affiliation: "harbinger",
};
const rogue: AcClashCard = { ...body, id: "dreadful-rogue", name: "Rogue", affiliation: "rogue" };
const green: AcActionCard = {
  id: "dreadful-green",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const white: AcActionCard = { ...green, id: "dreadful-white", name: "White", colors: ["white"] };
const cancel: AcActionCard = {
  ...green,
  id: "dreadful-cancel",
  name: "Cancel",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
const bounce: AcActionCard = {
  ...cancel,
  id: "dreadful-bounce",
  name: "Bounce",
  effects: [
    { type: "returnToHand", target: { type: "card", zones: ["clash", "accessory"], chosen: true } },
  ],
};
const reenter: AcActionCard = {
  ...bounce,
  id: "dreadful-reenter",
  name: "Reenter",
  effects: [
    ...bounce.effects,
    {
      type: "tutor",
      controller: "friendly",
      target: { type: "card", cardTypes: ["clash"], zones: ["hand"] },
      destination: "clash",
      amount: 1,
    },
  ],
};
function game(harbingers = 0, greens = 4, whites = 2, target = body, setOnTurn = 1) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, body, harbinger, rogue, green, white, cancel, bounce, reenter, target],
    playerOne: {
      contender: hero,
      clash: [target],
      hand: [green, cancel, bounce, reenter],
      deck: [green, green],
    },
    playerTwo: {
      contender: hero,
      clash: [body],
      accessory: [{ card: trap, faceDown: true, setOnTurn }],
      oblivion: Array.from({ length: harbingers }, () => harbinger),
      resource: [
        ...Array.from({ length: greens }, () => green),
        ...Array.from({ length: whites }, () => white),
      ],
      deck: [green, green],
    },
  });
}
function settle(g: Spec) {
  for (
    let i = 0;
    i < 40 &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length &&
    g.state.phase.name !== "complete";
    i++
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function attack(g: Spec, target = body) {
  const card = g.playerOne.at(target, "clash");
  g.playerOne.attack(card, g.playerTwo.contender());
  return card;
}
function activate(g: Spec, target = body) {
  const card = attack(g, target);
  g.playerTwo.respond(trap, card);
  settle(g);
  return card;
}
function answer(g: Spec, optionId = "yes") {
  const choice = g.state.pendingChoices[0];
  if (!choice) throw new Error("Expected Portal choice");
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
  settle(g);
}
function finishClash(g: Spec) {
  for (let n = 0; n < 24 && g.state.clash; n++) {
    const c = g.state.clash;
    const actor =
      g.state.responseWindow?.openFor ??
      (c.step === "attackerBuff" || (c.step === "beforeDamage" && !c.attackerPassedBeforeDamage)
        ? "player-one"
        : "player-two");
    g.asPlayer(actor).passRound();
  }
  expect(g.state.clash).toBeNull();
}
it.each([0, 1, 2, 3, 4, 5, 8])(
  "counts %i Harbingers in friendly Oblivion and caps the colored discount",
  (count) => {
    const remaining = 4 - Math.min(count, 4);
    const g = game(count, remaining, 2);
    const card = activate(g);
    expect(g.playerOne.atk(card)).toBe(2);
    expect(g.playerOne.dfn(card)).toBe(1);
    expect(g.zone(card)).toBe("clash");
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerTwo.at(trap, "oblivion").zone).toBe("oblivion");
    expect(
      Object.values(g.state.cards).filter(
        (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
      ),
    ).toHaveLength(0);
  },
);
it.each([
  [0, 3, 3],
  [1, 2, 3],
  [4, 0, 1],
  [8, 0, 1],
])(
  "rejects missing colored or total resources (%i,%i,%i) before revealing the Trap",
  (count, greens, whites) => {
    const g = game(count, greens, whites);
    const card = attack(g);
    const before = structuredClone(g.state);
    expect(g.playerTwo.respondFail(trap, card)).not.toBe("");
    expect(g.state).toEqual(before);
  },
);
it("discount ignores opposing Oblivion, friendly non-Harbingers, and other zones", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, body, harbinger, rogue, green, white],
    playerOne: { contender: hero, clash: [body], oblivion: [harbinger, harbinger] },
    playerTwo: {
      contender: hero,
      clash: [harbinger],
      hand: [harbinger],
      oblivion: [rogue, rogue],
      resource: [green, green, green, white, white, white],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
    },
  });
  const card = attack(g);
  expect(g.playerTwo.respondFail(trap, card)).not.toBe("");
});
it.each([1, 6])("defeats an attacker with %i defense and offers Portal activation", (defense) => {
  const target: AcClashCard = { ...body, id: `dreadful-lethal-${defense}`, defense };
  const g = game(4, 0, 2, target);
  const card = activate(g, target);
  expect(g.zone(card)).toBe("oblivion");
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  expect(g.state.portalOpen).toBe(false);
  answer(g);
  expect(g.state.portalOpen).toBe(true);
});
it("declining the optional activation leaves the Portal unchanged", () => {
  const target: AcClashCard = { ...body, id: "dreadful-decline", defense: 6 };
  const g = game(4, 0, 2, target);
  activate(g, target);
  answer(g, "no");
  expect(g.state.portalOpen).toBe(false);
});
it("activating an open Portal closes it", () => {
  const target: AcClashCard = { ...body, id: "dreadful-open", defense: 6 };
  const g = game(4, 0, 4, target);
  g.playerOne.endTurn();
  g.playerTwo.pass();
  g.playerTwo.activatePortal();
  g.playerTwo.endTurn();
  g.playerOne.pass();
  activate(g, target);
  answer(g);
  expect(g.state.portalOpen).toBe(false);
});
it("preserves the optional activation through a saved-state copy", () => {
  const target: AcClashCard = { ...body, id: "dreadful-save", defense: 6 };
  const g = game(4, 0, 2, target);
  const card = activate(g, target);
  const saved = Spec.fromState(structuredClone(g.state));
  answer(saved);
  expect(saved.state.portalOpen).toBe(true);
  expect(saved.state.cards[card.instanceId].zone).toBe("oblivion");
  expect(g.state.portalOpen).toBe(false);
});
it("Fortitude prevents the opposing stat reduction and its follow-up", () => {
  const target: AcClashCard = {
    ...body,
    id: "dreadful-fortitude",
    defense: 6,
    keywords: ["fortitude"],
  };
  const g = game(4, 0, 2, target);
  const card = activate(g, target);
  expect(g.playerOne.atk(card)).toBe(8);
  expect(g.playerOne.dfn(card)).toBe(6);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Undisputed keeps the attacker in play and prevents the defeat follow-up", () => {
  const target: AcClashCard = {
    ...body,
    id: "dreadful-undisputed",
    defense: 6,
    keywords: ["undisputed"],
  };
  const g = game(4, 0, 2, target);
  const card = activate(g, target);
  expect(g.zone(card)).toBe("clash");
  expect(g.playerOne.dfn(card)).toBe(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Safeguard rejects the opposing target before paying", () => {
  const target: AcClashCard = { ...body, id: "dreadful-safeguard", keywords: ["safeguard"] };
  const g = game(4, 0, 2, target);
  const card = attack(g, target);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(trap, card)).not.toBe("");
  expect(g.state).toEqual(before);
});
it("rejects a Contender target", () => {
  const g = game(4, 0, 2);
  attack(g);
  expect(g.playerTwo.respondFail(trap, g.playerOne.contender())).not.toBe("");
});
it("rejects a non-attacking Clash target", () => {
  const g = game(4, 0, 2);
  attack(g);
  expect(g.playerTwo.respondFail(trap, g.playerTwo.at(body, "clash"))).not.toBe("");
});
it("rejects a missing target", () => {
  const g = game(4, 0, 2);
  attack(g);
  expect(g.playerTwo.respondFail(trap)).not.toBe("");
});
it("cannot activate in a card-play window", () => {
  const g = game(4, 0, 2);
  g.playerOne.play(green);
  expect(g.playerTwo.respondFail(trap, g.playerOne.at(body, "clash"))).not.toBe("");
});
it("cannot activate the turn it was set", () => {
  const g = game(4, 0, 2, body, 3);
  const card = attack(g);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(trap, card)).not.toBe("");
  expect(g.state).toEqual(before);
});
it("negation cancels the reduction and follow-up without refunding payment", () => {
  const target: AcClashCard = { ...body, id: "dreadful-negated", defense: 6 };
  const g = game(4, 0, 2, target);
  const card = attack(g, target);
  g.playerTwo.respond(trap, card);
  g.playerOne.respond(cancel);
  settle(g);
  expect(g.playerOne.dfn(card)).toBe(6);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
    ),
  ).toHaveLength(0);
});
it("removing the target before resolution cancels the reduction and follow-up", () => {
  const g = game(4, 0, 2);
  const card = attack(g);
  g.playerTwo.respond(trap, card);
  g.playerOne.respond(bounce, card);
  settle(g);
  expect(g.zone(card)).toBe("hand");
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("does not affect a target that leaves and returns before resolution", () => {
  const g = game(4, 0, 2);
  const card = attack(g);
  g.playerTwo.respond(trap, card);
  g.playerOne.respond(reenter, card);
  settle(g);
  expect(g.zone(card)).toBe("clash");
  expect(g.playerOne.atk(card)).toBe(8);
  expect(g.playerOne.dfn(card)).toBe(7);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("the surviving attacker's reduction expires at the end of the clash", () => {
  const g = game(4, 0, 2);
  const card = activate(g);
  finishClash(g);
  expect(g.playerOne.atk(card)).toBe(8);
  expect(g.playerOne.dfn(card)).toBe(7);
});
it("can decline its optional discount and pay the full printed cost", () => {
  const g = game(4, 4, 2);
  const card = attack(g);
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(trap, "accessory").instanceId,
    targetId: card.instanceId,
    declineSelfCostReduction: true,
  });
  settle(g);
  expect(g.playerOne.atk(card)).toBe(2);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
    ),
  ).toHaveLength(0);
});
it("declining the discount with insufficient full-cost resources rejects atomically", () => {
  const g = game(4, 0, 2);
  const card = attack(g);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(trap, "accessory").instanceId,
      targetId: card.instanceId,
      declineSelfCostReduction: true,
    }),
  ).not.toBe("");
  expect(g.state).toEqual(before);
});
it("cannot decline a self discount that the card does not have", () => {
  const g = game();
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(green, "hand").instanceId,
      declineSelfCostReduction: true,
    }),
  ).toContain("no optional");
  expect(g.state).toEqual(before);
});
it.each([false, true])(
  "Basic Actions can select optional self discount payment (decline=%s)",
  (declineSelfCostReduction) => {
    const action: AcActionCard = {
      ...green,
      id: "dreadful-optional-basic",
      name: "Optional Basic",
      cost: { total: 2, pips: { green: 2 } },
      selfCostReduction: { optional: true, pips: { green: 2 } },
    };
    const g = Spec.fromFixture({
      definitions: [hero, green, action],
      playerOne: { contender: hero, hand: [action], resource: [green, green] },
      playerTwo: { contender: hero },
    });
    const card = g.playerOne.at(action, "hand");
    g.run({
      type: "playCard",
      playerId: "player-one",
      cardId: card.instanceId,
      declineSelfCostReduction,
    });
    settle(g);
    expect(g.zone(card)).toBe("oblivion");
    expect(
      Object.values(g.state.cards).filter(
        (c) => c.controller === "player-one" && c.zone === "resource" && c.ready,
      ),
    ).toHaveLength(declineSelfCostReduction ? 0 : 2);
  },
);
it.each([false, true])(
  "Quick Actions can select optional self discount payment (decline=%s)",
  (declineSelfCostReduction) => {
    const action: AcActionCard = {
      ...green,
      id: "dreadful-optional-quick",
      name: "Optional Quick",
      subtype: "quick",
      counterTags: ["counter-play"],
      cost: { total: 2, pips: { green: 2 } },
      selfCostReduction: { optional: true, pips: { green: 2 } },
    };
    const g = Spec.fromFixture({
      definitions: [hero, green, action],
      playerOne: { contender: hero, hand: [green] },
      playerTwo: { contender: hero, hand: [action], resource: [green, green] },
    });
    g.playerOne.play(green);
    const card = g.playerTwo.at(action, "hand");
    g.run({
      type: "respond",
      playerId: "player-two",
      cardId: card.instanceId,
      declineSelfCostReduction,
    });
    settle(g);
    expect(g.zone(card)).toBe("oblivion");
    expect(
      Object.values(g.state.cards).filter(
        (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
      ),
    ).toHaveLength(declineSelfCostReduction ? 0 : 2);
  },
);
it.each([false, true])(
  "Clash Buffs can select optional self discount payment (decline=%s)",
  (declineSelfCostReduction) => {
    const action: AcActionCard = {
      ...green,
      id: "dreadful-optional-buff",
      name: "Optional Buff",
      subtype: "clash-buff",
      cost: { total: 2, pips: { green: 2 } },
      selfCostReduction: { optional: true, pips: { green: 2 } },
      effects: [
        {
          type: "modifyStats",
          target: { type: "card", controller: "friendly", zones: ["clash"], chosen: true },
          attack: 1,
          duration: "endOfClash",
        },
      ],
    };
    const g = Spec.fromFixture({
      turnNumber: 3,
      definitions: [hero, green, body, action],
      playerOne: { contender: hero, clash: [body], hand: [action], resource: [green, green] },
      playerTwo: { contender: hero },
    });
    const target = attack(g);
    g.playerTwo.passRound();
    g.playerTwo.passRound();
    const card = g.playerOne.at(action, "hand");
    g.run({
      type: "playCard",
      playerId: "player-one",
      cardId: card.instanceId,
      targetId: target.instanceId,
      declineSelfCostReduction,
    });
    settle(g);
    expect(g.zone(card)).toBe("oblivion");
    expect(g.playerOne.atk(target)).toBe(9);
    expect(
      Object.values(g.state.cards).filter(
        (c) => c.controller === "player-one" && c.zone === "resource" && c.ready,
      ),
    ).toHaveLength(declineSelfCostReduction ? 0 : 2);
  },
);
