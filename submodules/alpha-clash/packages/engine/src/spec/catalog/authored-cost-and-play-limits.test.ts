import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const moxie = getCard("ac-ac1-010");
const hero: AcContenderCard = {
  id: "limits-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "limits-body",
  name: "Body",
  cardType: "clash",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 10,
};
const magnate: AcClashCard = { ...body, id: "limits-magnate", name: "Magnate, Helper" };
const black: AcActionCard = {
  id: "limits-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const green: AcActionCard = { ...black, id: "limits-green", name: "Green", colors: ["green"] };
const white: AcActionCard = { ...black, id: "limits-white", name: "White", colors: ["white"] };
const weapon: Extract<AcAccessoryCard, { subtype: "weapon" }> = {
  id: "limits-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
};
const bounce: AcActionCard = {
  ...black,
  id: "limits-bounce",
  name: "Bounce",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const cancel: AcActionCard = {
  ...black,
  id: "limits-cancel",
  name: "Cancel",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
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
function decline(g: Spec) {
  settle(g);
  g.resolveTriggerTargets();
  for (let n = 0; n < 12 && g.state.pendingChoices.length; n++) {
    const choice = g.state.pendingChoices[0];
    g.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: "no",
    });
    settle(g);
  }
}
function fixture(weapons = 2, blacks = 6, whites = 0) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, body, magnate, black, green, white, weapon, bounce, cancel],
    playerOne: {
      contender: hero,
      clash: [body],
      hand: [moxie, moxie, body, bounce],
      accessory: Array.from({ length: weapons }, () => weapon),
      resource: [
        ...Array.from({ length: blacks }, () => black),
        ...Array.from({ length: whites }, () => white),
      ],
      deck: [black, black, black],
    },
    playerTwo: {
      contender: hero,
      clash: [body],
      hand: [moxie, body, cancel],
      accessory: [weapon, weapon],
      resource: [black, black, black],
      deck: [black, black, black],
    },
  });
}
function readyCount(g: Spec, playerId = "player-one") {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === playerId && c.zone === "resource" && c.ready,
  ).length;
}
it.each([0, 1, 2, 4, 5, 7])(
  "Moxie counts %i Weapons and reduces both black pips and total cost",
  (n) => {
    const cost = 5 - Math.min(n, 5);
    const g = fixture(n, cost, 1);
    g.playerOne.play(moxie, g.playerTwo.at(body, "clash"));
    decline(g);
    expect(readyCount(g)).toBe(1);
    expect(g.playerOne.at(moxie, "clash").zone).toBe("clash");
  },
);
it("Moxie cannot replace an undiscounted black requirement with a white resource", () => {
  const g = fixture(2, 2, 1);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(moxie, g.playerTwo.at(body, "clash"))).not.toBe("");
  expect(g.state).toEqual(before);
});
it("Moxie's discount counts an attached Weapon", () => {
  const g = fixture(2, 3);
  g.playerOne.attach(g.playerOne.at(weapon, "accessory"), g.playerOne.at(body, "clash"));
  g.playerOne.play(moxie, g.playerTwo.at(body, "clash"));
  decline(g);
  expect(readyCount(g)).toBe(0);
});
it("Moxie can decline the printed discount and pay five black", () => {
  const g = fixture(2, 5);
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(moxie, "hand").instanceId,
    targetId: g.playerTwo.at(body, "clash").instanceId,
    declineSelfCostReduction: true,
  });
  decline(g);
  expect(readyCount(g)).toBe(0);
});
it.each(["ac-ac1-037", "ac-ac1-038"])(
  "%s reduces a green requirement rather than only the total",
  (id) => {
    const card = getCard(id);
    const g = Spec.fromFixture({
      definitions: [hero, magnate, green, white],
      playerOne: {
        contender: hero,
        clash: [magnate, magnate],
        hand: [card],
        resource: [green, green, green, green, white, white, white],
      },
      playerTwo: { contender: hero },
    });
    g.playerOne.playAndResolve(card);
    expect(readyCount(g)).toBe(0);
    expect(g.playerOne.at(card, "clash").zone).toBe("clash");
  },
);
it.each(["ac-ac1-037", "ac-ac1-038"])("%s can decline its green discount", (id) => {
  const card = getCard(id);
  const g = Spec.fromFixture({
    definitions: [hero, magnate, green, white],
    playerOne: {
      contender: hero,
      clash: [magnate, magnate],
      hand: [card],
      resource: [green, green, green, green, green, white, white, white],
    },
    playerTwo: { contender: hero },
  });
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(card, "hand").instanceId,
    declineSelfCostReduction: true,
  });
  settle(g);
  expect(readyCount(g)).toBe(0);
});
it("an unrelated Clash play does not consume Moxie's named limit", () => {
  const g = fixture();
  g.playerOne.playAndResolve(body);
  g.playerOne.play(moxie, g.playerTwo.at(body, "clash"));
  decline(g);
  expect(g.state.cardsPlayedByNameThisTurn["player-one"]["moxie, primed to clash"]).toBe(1);
});
it("Moxie's second play rejects before payment", () => {
  const g = fixture();
  g.playerOne.play(moxie, g.playerTwo.at(body, "clash"));
  decline(g);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(moxie, g.playerTwo.at(body, "clash"))).toContain("named play limit");
  expect(g.state).toEqual(before);
});
it("a negated Moxie still consumes the named play limit", () => {
  const g = fixture();
  g.playerOne.play(moxie, g.playerTwo.at(body, "clash"));
  g.playerTwo.respond(cancel);
  settle(g);
  expect(g.playerOne.playFail(moxie, g.playerTwo.at(body, "clash"))).toContain("named play limit");
});
it("removing Moxie does not release its named play limit", () => {
  const g = fixture();
  const first = g.playerOne.play(moxie, g.playerTwo.at(body, "clash"));
  decline(g);
  g.playerOne.playAndResolve(bounce, first);
  expect(g.zone(first)).toBe("hand");
  expect(g.playerOne.playFail(moxie, g.playerTwo.at(body, "clash"))).toContain("named play limit");
});
it("the named play limit survives saved state", () => {
  const g = fixture();
  g.playerOne.play(moxie, g.playerTwo.at(body, "clash"));
  decline(g);
  const saved = Spec.fromState(structuredClone(g.state));
  expect(saved.playerOne.playFail(moxie, saved.playerTwo.at(body, "clash"))).toContain(
    "named play limit",
  );
});
it("each player has an independent named play limit", () => {
  const g = fixture();
  g.playerOne.play(moxie, g.playerTwo.at(body, "clash"));
  decline(g);
  g.playerOne.endTurn();
  decline(g);
  g.playerTwo.pass();
  g.playerTwo.playAndResolve(body);
  g.playerTwo.play(moxie, g.playerOne.at(body, "clash"));
  decline(g);
  expect(g.playerTwo.at(moxie, "clash").zone).toBe("clash");
});
it("the named play count resets on the next turn", () => {
  const g = fixture();
  g.playerOne.play(moxie, g.playerTwo.at(body, "clash"));
  decline(g);
  g.playerOne.endTurn();
  g.playerTwo.pass();
  g.playerTwo.endTurn();
  g.playerOne.pass();
  g.playerOne.play(moxie, g.playerTwo.at(body, "clash"));
  decline(g);
  expect(g.state.cardsPlayedByNameThisTurn["player-one"]["moxie, primed to clash"]).toBe(1);
});
it("Magnate's free play can be declined and its limit ignores other Clash names", () => {
  const card = getCard("ac-ac1-034");
  const g = Spec.fromFixture({
    definitions: [hero, body, magnate, green, white],
    playerOne: {
      contender: hero,
      clash: [magnate, magnate, magnate, magnate],
      hand: [body, card, card],
      resource: [green, green, green, white, white],
      deck: [green, green],
    },
    playerTwo: { contender: hero },
  });
  g.playerOne.playAndResolve(body);
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(card, "hand").instanceId,
    declineSelfCostReduction: true,
  });
  decline(g);
  expect(readyCount(g)).toBe(0);
  expect(g.playerOne.playFail(card)).toContain("named play limit");
});
it("global named limits count matching names rather than every Clash play", () => {
  const other: AcClashCard = { ...body, id: "limits-other", name: "Other" };
  const limiter: Extract<AcAccessoryCard, { subtype: "relic" }> = {
    id: "limits-limiter",
    name: "Limiter",
    cardType: "accessory",
    subtype: "relic",
    colors: [],
    cost: { total: 0 },
    abilities: [
      { kind: "static", text: "Only one Body per turn", playLimit: { amount: 1, names: ["BODY"] } },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, body, other, limiter],
    playerOne: { contender: hero, hand: [other, body, body] },
    playerTwo: { contender: hero, accessory: [limiter] },
  });
  g.playerOne.playAndResolve(other);
  g.playerOne.playAndResolve(body);
  expect(g.playerOne.playFail(body)).toContain("play limit");
});
it("Veil's global type limit still counts all Clash plays", () => {
  const veil = getCard("ac-ac2-063");
  const other: AcClashCard = { ...body, id: "limits-veil-other", name: "Other" };
  const g = Spec.fromFixture({
    definitions: [hero, body, other],
    playerOne: { contender: hero, hand: [body, other] },
    playerTwo: { contender: hero, accessory: [veil] },
  });
  g.playerOne.playAndResolve(body);
  expect(g.playerOne.playFail(other)).toContain("play limit");
});

it("Moxie's Weapon discount includes a Contender Weapon", () => {
  const contenderWeapon: AcAccessoryCard = {
    ...weapon,
    id: "limits-contender-weapon",
    subtype: "contender-weapon",
  };
  const g = Spec.fromFixture({
    definitions: [hero, body, black, weapon, contenderWeapon],
    playerOne: {
      contender: hero,
      hand: [moxie],
      accessory: [weapon, contenderWeapon],
      resource: [black, black, black],
    },
    playerTwo: { contender: hero, clash: [body] },
  });
  g.playerOne.play(moxie, g.playerTwo.at(body, "clash"));
  decline(g);
  expect(readyCount(g)).toBe(0);
  expect(g.playerOne.at(moxie, "clash").zone).toBe("clash");
});
it.each([
  ["ac-ac3-063", "ac-ac3-141"],
  ["ac-ac3-141", "ac-ac3-063"],
])("%s and %s share Cao Ling's limit after the first printing leaves play", (firstId, secondId) => {
  const first = getCard(firstId);
  const second = getCard(secondId);
  const g = Spec.fromFixture({
    definitions: [hero, body, white, black, bounce, weapon],
    playerOne: {
      contender: hero,
      hand: [body, first, second, bounce],
      resource: [white, white, white, white, black, black, black, black, black, black],
    },
    playerTwo: { contender: hero, accessory: [weapon] },
  });
  g.playerOne.playAndResolve(body);
  const played = g.playerOne.play(first);
  decline(g);
  expect(g.zone(played)).toBe("clash");
  g.playerOne.playAndResolve(bounce, played);
  expect(g.zone(played)).toBe("hand");
  const saved = Spec.fromState(structuredClone(g.state));
  const before = structuredClone(saved.state);
  expect(saved.playerOne.playFail(second)).toContain("named play limit");
  expect(saved.state).toEqual(before);
});
