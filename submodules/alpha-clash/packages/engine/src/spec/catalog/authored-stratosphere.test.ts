import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const ground = getCard("ac-ac4-061");
const hero: AcContenderCard = {
  id: "strato-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "strato-body",
  name: "Harbinger",
  cardType: "clash",
  affiliation: "harbinger",
  colors: ["blue"],
  cost: { total: 2, pips: { blue: 1 } },
  attack: 1,
  defense: 8,
};
const other: AcClashCard = { ...body, id: "strato-other", name: "Other", affiliation: "alpha" };
const resource: AcActionCard = {
  id: "strato-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white", "blue", "red"],
  cost: { total: 0 },
  effects: [],
};
const remove: AcActionCard = {
  ...resource,
  id: "strato-remove",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", zones: ["clashground"], cardTypes: ["clashground"], chosen: true },
    },
  ],
};
const bounce: AcActionCard = {
  ...remove,
  id: "strato-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
};
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  g.resolveTriggerTargets();
}
function entry() {
  return Spec.fromFixture({
    definitions: [hero, body, other, resource, bounce],
    playerOne: {
      contender: hero,
      clash: [body, other],
      hand: [ground],
      resource: Array(8).fill(resource),
    },
    playerTwo: { contender: hero, clash: [body], hand: [bounce] },
  });
}
function costs(
  open = true,
  count = 3,
  side: "player-one" | "player-two" = "player-one",
  card: AcClashCard = body,
) {
  return Spec.fromFixture({
    activePlayer: side,
    portalOpen: open,
    definitions: [hero, body, card, resource, remove],
    playerOne: {
      contender: hero,
      clashground: [ground],
      hand: [card, remove, resource],
      resource: Array(count).fill(resource),
    },
    playerTwo: { contender: hero, hand: [card], resource: Array(count).fill(resource) },
  });
}
function spent(g: Spec, side = "player-one") {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === side && c.zone === "resource" && !c.ready,
  ).length;
}
it.each([0, 1, 2])("Earth's Stratosphere snapshots %s declared attacks on entry", (n) => {
  const g = entry();
  for (const card of [body, other].slice(0, n)) {
    g.playerOne.attack(card, g.playerTwo.contender());
    g.clashToDamage();
    settle(g);
  }
  g.playerOne.playAndResolve(ground, g.playerOne.at(body, "clash"));
  expect(g.playerOne.atk(body)).toBe(1 + n);
  expect(g.playerOne.dfn(body)).toBe(8);
  expect(g.playerTwo.atk(body)).toBe(1);
  if (n === 0) {
    g.playerOne.attack(other, g.playerTwo.contender());
    g.clashToDamage();
    expect(g.playerOne.atk(body)).toBe(1);
  }
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  expect(g.playerOne.atk(body)).toBe(1);
});
it("Stratosphere rejects opposing and non-Harbinger targets when its Enter is declared", () => {
  const g = entry();
  g.playerOne.play(ground);
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  const choice = g.state.pendingChoices[0];
  if (choice.kind !== "target" || !choice.triggerTarget) throw new Error("Expected declaration");
  const before = structuredClone(g.state);
  for (const target of [g.playerTwo.at(body, "clash"), g.playerOne.at(other, "clash")]) {
    expect(
      g.fail({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.id,
        optionId: target.instanceId,
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  }
  g.resolveTriggerTargets();
});

it("An entry target leaving in response does not receive Stratosphere's bonus", () => {
  const g = entry(),
    target = g.playerOne.at(body, "clash");
  g.playerOne.play(ground, target);
  g.playerTwo.respond(bounce, target);
  settle(g);
  expect(g.zone(target)).toBe("hand");
  expect(g.playerOne.at(ground, "clashground")).toBeTruthy();
  expect(target.temporaryMods).toHaveLength(0);
});
it.each(["player-one", "player-two"] as const)(
  "The open Portal adds a generic resource to %s's Clash play",
  (side) => {
    const g = costs(true, 3, side),
      p = g.asPlayer(side);
    const card = p.playAndResolve(body);
    expect(g.zone(card)).toBe("clash");
    expect(spent(g, side)).toBe(3);
  },
);
it("An open Portal rejects insufficient resources without changing state", () => {
  const g = costs(true, 2),
    before = structuredClone(g.state);
  expect(g.playerOne.playFail(body)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("A closed Portal leaves the Clash cost unchanged", () => {
  const g = costs(false, 2);
  g.playerOne.playAndResolve(body);
  expect(spent(g)).toBe(2);
});
it("Opening the Portal enables the cost increase", () => {
  const g = costs(false, 4);
  g.playerOne.activatePortal();
  settle(g);
  expect(g.state.portalOpen).toBe(true);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(body)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("The cost increase does not affect Action cards", () => {
  const g = costs(true, 0);
  g.playerOne.playAndResolve(resource);
  expect(spent(g)).toBe(0);
});
it("Removing Stratosphere removes the cost increase", () => {
  const g = costs(true, 2);
  g.playerOne.playAndResolve(remove, g.playerOne.at(ground, "clashground"));
  g.playerOne.playAndResolve(body);
  expect(spent(g)).toBe(2);
});
it("The generic increase keeps the card's blue pip requirement", () => {
  const redResource: AcActionCard = { ...resource, colors: ["red"] };
  const g = Spec.fromFixture({
    portalOpen: true,
    definitions: [body, redResource],
    playerOne: {
      clashground: [ground],
      hand: [body],
      resource: [redResource, redResource, redResource],
    },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(body)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Stratosphere's increase applies to a zero resource alternative cost", () => {
  const alternate: AcClashCard = {
    ...body,
    id: "strato-alternate",
    alternateCost: {
      text: "Send a friendly Clash instead of paying resources",
      payments: [
        {
          amount: 1,
          destination: "oblivion",
          target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
        },
      ],
    },
  };
  const g = Spec.fromFixture({
    portalOpen: true,
    definitions: [body, alternate, resource],
    playerOne: { clashground: [ground], clash: [body], hand: [alternate], resource: [resource] },
  });
  const played = g.playerOne.playAndResolve(alternate, undefined, undefined, undefined, [
    g.playerOne.at(body, "clash"),
  ]);
  expect(g.zone(played)).toBe("clash");
  expect(g.playerOne.zone(body)).toBe("oblivion");
  expect(spent(g)).toBe(1);
});
it("An unpaid increased alternative cost does not send its payment card", () => {
  const alternate: AcClashCard = {
    ...body,
    id: "strato-unpaid",
    alternateCost: {
      text: "Send a friendly Clash",
      payments: [
        {
          amount: 1,
          destination: "oblivion",
          target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
        },
      ],
    },
  };
  const g = Spec.fromFixture({
      portalOpen: true,
      definitions: [body, alternate],
      playerOne: { clashground: [ground], clash: [body], hand: [alternate] },
    }),
    before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(alternate, "hand").instanceId,
      alternateCostCardIds: [g.playerOne.at(body, "clash").instanceId],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("A generic discount applies after Stratosphere's increase", () => {
  const discounted: AcClashCard = {
    ...body,
    id: "strato-discount",
    cost: { total: 0 },
    selfCostReduction: { amount: 2 },
  };
  const g = costs(true, 0, "player-one", discounted);
  g.playerOne.playAndResolve(discounted);
  expect(spent(g)).toBe(0);
});
it("Stratosphere's entry bonus and cost increase survive saved-state copies", () => {
  const g = entry();
  g.playerOne.attack(other, g.playerTwo.contender());
  g.clashToDamage();
  g.playerOne.play(ground, g.playerOne.at(body, "clash"));
  const copy = Spec.fromState(structuredClone(g.state));
  for (const current of [g, copy]) settle(current);
  expect(copy.state).toEqual(g.state);
  expect(copy.playerOne.atk(body)).toBe(2);
  const pricing = costs(),
    saved = Spec.fromState(structuredClone(pricing.state));
  for (const current of [pricing, saved]) current.playerOne.playAndResolve(body);
  expect(saved.state).toEqual(pricing.state);
});

it("Stratosphere does not increase an Ambush activation cost", () => {
  const ambusher: AcClashCard = {
    ...body,
    id: "strato-ambusher",
    keywords: ["ambush"],
    counterTags: ["counter-play"],
  };
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    portalOpen: true,
    definitions: [ambusher, resource],
    playerOne: {
      clashground: [ground],
      accessory: [{ card: ambusher, faceDown: true, setOnTurn: 0 }],
      resource: [resource, resource],
    },
    playerTwo: { hand: [resource] },
  });
  g.playerTwo.play(resource);
  g.playerOne.respond(ambusher);
  settle(g);
  expect(g.playerOne.zone(ambusher)).toBe("clash");
  expect(spent(g)).toBe(2);
});

it.each(["quick", "clash-buff"] as const)(
  "Generic play-cost increases also apply to a %s Action",
  (subtype) => {
    const taxingHero: AcContenderCard = {
      ...hero,
      id: "strato-taxing-hero",
      abilities: [
        {
          kind: "static",
          text: "Action plays cost one additional resource",
          playCostIncrease: {
            target: { type: "card", controller: "any", cardTypes: ["action"] },
            amount: 1,
          },
        },
      ],
    };
    const spell: AcActionCard = {
      ...resource,
      id: `strato-${subtype}`,
      subtype,
      counterTags: ["counter-play"],
    };
    const g = Spec.fromFixture({
      definitions: [taxingHero, hero, resource, body, spell],
      playerOne: {
        contender: taxingHero,
        clash: [body],
        hand: [spell, resource],
        resource: [resource],
      },
      playerTwo: { contender: hero, hand: [spell], resource: [resource] },
    });
    if (subtype === "quick") {
      g.playerOne.play(resource);
    } else {
      g.playerOne.attack(body, g.playerTwo.contender());
      g.playerTwo.passRound();
      g.playerTwo.passRound();
      g.playerOne.play(spell, g.playerOne.at(body, "clash"));
      expect(spent(g)).toBe(1);
      settle(g);
      return;
    }
    g.playerTwo.respond(spell);
    expect(spent(g, "player-two")).toBe(1);
    settle(g);
  },
);
