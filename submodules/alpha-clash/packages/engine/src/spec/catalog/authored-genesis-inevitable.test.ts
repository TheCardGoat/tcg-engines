import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcClashgroundCard,
  AcNumberedKeyword,
} from "@tcg/alpha-clash-types";
import { effectiveKeywords, keywordValue } from "../../index.ts";
import { Spec, specState, buildDeck, card, STORM_DECK } from "../../testing/index.ts";
const printings = ["ac-ac4-157", "ac-ac4-163"];
const blue: AcActionCard = {
  id: "inevitable-blue",
  name: "Blue",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const selector = { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true } as const;
const kill: AcActionCard = {
  ...blue,
  id: "inevitable-kill",
  effects: [{ type: "dealDamage", damageType: "non-clash", target: selector, amount: 5 }],
};
const bounce: AcActionCard = {
  ...blue,
  id: "inevitable-bounce",
  effects: [{ type: "returnToHand", target: selector }],
};
const suppress: AcActionCard = {
  ...blue,
  id: "inevitable-suppress",
  effects: [{ type: "suppressAbilities", target: selector }],
};
const grant: AcActionCard = {
  ...blue,
  id: "inevitable-grant",
  effects: [
    { type: "gainKeyword", target: selector, keyword: "superspeed", duration: "endOfTurn" },
  ],
};
const control: AcActionCard = {
  ...blue,
  id: "inevitable-control",
  effects: [{ type: "takeControl", target: selector, duration: "endOfTurn" }],
};
const donor: AcClashCard = {
  id: "inevitable-donor",
  name: "Donor",
  cardType: "clash",
  colors: ["blue"],
  cost: { total: 0 },
  attack: 20,
  defense: 20,
  keywords: ["flight", "breakthrough"],
  keywordValues: { recover: 2 },
};
const larger: AcClashCard = {
  ...donor,
  id: "inevitable-larger",
  name: "Larger",
  keywords: [],
  keywordValues: { recover: 4 },
};
const rivaled: AcClashCard = {
  ...donor,
  id: "inevitable-rivaled",
  keywords: ["rivaled"],
  keywordValues: {},
};
const exclusive: AcClashCard = {
  ...donor,
  id: "inevitable-exclusive",
  keywords: ["exclusive"],
  keywordValues: {},
};
const strip: AcClashgroundCard = {
  id: "inevitable-strip",
  name: "Strip",
  cardType: "clashground",
  colors: ["blue"],
  cost: { total: 0 },
  abilities: [
    {
      kind: "static",
      text: "Clash cards lose Flight",
      stripKeyword: {
        target: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
        keyword: "flight",
      },
    },
  ],
};
function fixture(id = printings[0], donors: readonly AcClashCard[] = [donor]) {
  const card = getCard(id);
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      blue,
      kill,
      bounce,
      suppress,
      grant,
      control,
      donor,
      larger,
      rivaled,
      exclusive,
      strip,
      ...donors,
    ],
    playerOne: {
      clash: [card, card],
      hand: [card, kill, bounce, bounce, suppress, suppress, grant, strip],
      resource: [blue, blue, blue, blue, blue],
      deck: [blue, blue, blue],
    },
    playerTwo: { clash: donors, hand: [kill, control], deck: [blue, blue, blue] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function instances(g: Spec, id: string) {
  return g
    .instances(getCard(id))
    .filter((c) => c.controller === "player-one" && c.zone === "clash");
}
for (const id of printings) {
  it(`${id} has printed Undisputed and Unrivaled and shares enemy live keywords`, () => {
    const g = fixture(id);
    const root = instances(g, id)[0];
    expect(effectiveKeywords(g.state, root.instanceId)).toEqual(
      expect.arrayContaining(["undisputed", "unrivaled", "flight", "breakthrough", "recover"]),
    );
    expect(keywordValue(g.state, root.instanceId, "recover")).toBe(2);
  });
  it(`${id} removes inherited keywords when their last donor leaves`, () => {
    const g = fixture(id);
    const root = instances(g, id)[0];
    g.playerOne.play(bounce, g.playerTwo.at(donor, "clash"));
    settle(g);
    expect(effectiveKeywords(g.state, root.instanceId)).toEqual(["undisputed", "unrivaled"]);
    expect(keywordValue(g.state, root.instanceId, "recover")).toBe(0);
  });
  it(`${id} loses sharing while its own paragraph is suppressed`, () => {
    const g = fixture(id);
    const root = instances(g, id)[0];
    g.playerOne.play(suppress, root);
    settle(g);
    expect(effectiveKeywords(g.state, root.instanceId)).toEqual([]);
    expect(keywordValue(g.state, root.instanceId, "recover")).toBe(0);
  });
  it(`${id} does not borrow from a suppressed donor`, () => {
    const g = fixture(id);
    const root = instances(g, id)[0];
    g.playerOne.play(suppress, g.playerTwo.at(donor, "clash"));
    settle(g);
    expect(effectiveKeywords(g.state, root.instanceId)).toEqual(["undisputed", "unrivaled"]);
  });
  it(`${id} moves the defeated second instance into resources engaged`, () => {
    const g = fixture(id, []);
    const roots = instances(g, id);
    g.playerOne.play(kill, roots[1]);
    settle(g);
    expect(roots[1]).toMatchObject({ zone: "resource", ready: false });
    expect(roots[0].zone).toBe("clash");
    expect(effectiveKeywords(g.state, roots[1].instanceId)).toEqual([]);
  });
  it(`${id} survives lethal clash damage during its controller's turn`, () => {
    const g = fixture(id);
    const root = instances(g, id)[0];
    g.playerOne.attack(root, g.playerTwo.contender());
    g.playerTwo.passRound();
    g.playerTwo.obstruct([g.playerTwo.at(donor, "clash")]);
    g.clashToDamage();
    expect(root.zone).toBe("clash");
    expect(g.playerOne.dfn(root)).toBe(5);
  });
  it(`${id} can be defeated during an opponent's clash`, () => {
    const g = fixture(id);
    const root = instances(g, id)[0];
    g.playerOne.endTurn();
    g.playerTwo.turn("skip");
    g.playerTwo.attack(donor, g.playerOne.contender());
    g.playerOne.passRound();
    g.playerOne.obstruct([root]);
    g.clashToDamage();
    expect(root).toMatchObject({ zone: "resource", ready: false });
  });
  it(`${id} preserves live sharing after saving`, () => {
    const g = fixture(id);
    const loaded = Spec.fromState(structuredClone(g.state));
    const root = instances(loaded, id)[0];
    expect(keywordValue(loaded.state, root.instanceId, "recover")).toBe(2);
    loaded.playerOne.play(bounce, loaded.playerTwo.at(donor, "clash"));
    settle(loaded);
    expect(effectiveKeywords(loaded.state, root.instanceId)).toEqual(["undisputed", "unrivaled"]);
  });
}
it("uses the highest numbered donor value and updates after donor removal", () => {
  const g = fixture(undefined, [donor, larger]);
  const root = instances(g, printings[0])[0];
  expect(keywordValue(g.state, root.instanceId, "recover")).toBe(4);
  g.playerOne.play(bounce, g.playerTwo.at(larger, "clash"));
  settle(g);
  expect(keywordValue(g.state, root.instanceId, "recover")).toBe(2);
});
it("shares a temporary keyword and loses it when that grant expires", () => {
  const g = fixture();
  const root = instances(g, printings[0])[0];
  g.playerOne.play(grant, g.playerTwo.at(donor, "clash"));
  settle(g);
  expect(effectiveKeywords(g.state, root.instanceId)).toContain("superspeed");
  g.playerOne.endTurn();
  expect(effectiveKeywords(g.state, root.instanceId)).not.toContain("superspeed");
});
it("a keyword loss applies to shared keywords too", () => {
  const g = fixture();
  const root = instances(g, printings[0])[0];
  g.playerOne.play(strip);
  settle(g);
  expect(effectiveKeywords(g.state, root.instanceId)).not.toContain("flight");
  expect(effectiveKeywords(g.state, root.instanceId)).toContain("breakthrough");
});
it("borrowed Rivaled prevents the defeated card from entering resources", () => {
  const g = fixture(undefined, [rivaled]);
  const root = instances(g, printings[0])[0];
  g.playerOne.play(kill, root);
  settle(g);
  expect(root.zone).toBe("oblivion");
});
it("Exclusive cannot be borrowed and does not prevent another Genesis", () => {
  const g = fixture(undefined, [exclusive]);
  expect(effectiveKeywords(g.state, instances(g, printings[0])[0].instanceId)).not.toContain(
    "exclusive",
  );
  g.playerOne.play(getCard(printings[0]));
  settle(g);
  expect(instances(g, printings[0]).filter((c) => c.zone === "clash")).toHaveLength(3);
});
it("borrows from friendly Clash cards as well as opposing cards", () => {
  const g = Spec.fromFixture({
    definitions: [donor],
    playerOne: { clash: [getCard(printings[0]), donor] },
  });
  expect(
    effectiveKeywords(g.state, g.playerOne.at(getCard(printings[0]), "clash").instanceId),
  ).toContain("flight");
});
it("ignores cards in hand, deck, Oblivion, resources, and set Ambush cards", () => {
  const hidden: AcClashCard = {
    ...donor,
    id: "inevitable-hidden",
    keywords: ["ambush", "superspeed"],
    ambushCost: { default: { total: 0 } },
  };
  const g = Spec.fromFixture({
    definitions: [donor, hidden],
    playerOne: {
      clash: [getCard(printings[0])],
      hand: [donor],
      deck: [donor],
      oblivion: [donor],
      resource: [donor],
      accessory: [{ card: hidden, faceDown: true, setOnTurn: 1 }],
    },
  });
  expect(
    effectiveKeywords(g.state, g.playerOne.at(getCard(printings[0]), "clash").instanceId),
  ).toEqual(["undisputed", "unrivaled"]);
});
const numbered: readonly AcNumberedKeyword[] = [
  "awe-factor",
  "barrage",
  "brutal",
  "enrage",
  "recover",
  "restore",
];
for (const keyword of numbered)
  it(`inherits the highest ${keyword} value without stacking donor copies`, () => {
    const low: AcClashCard = {
      ...donor,
      id: `inevitable-${keyword}-low`,
      keywords: [],
      keywordValues: { [keyword]: 2 },
    };
    const high: AcClashCard = {
      ...donor,
      id: `inevitable-${keyword}-high`,
      keywords: [],
      keywordValues: { [keyword]: 3 },
    };
    const g = fixture(undefined, [low, high, high]);
    const root = instances(g, printings[0])[0];
    expect(keywordValue(g.state, root.instanceId, keyword)).toBe(3);
  });
it("a captured Genesis puts itself into its current controller's Resource Zone", () => {
  const g = fixture(undefined, []);
  const root = instances(g, printings[0])[0];
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  g.playerTwo.play(control, root);
  settle(g);
  g.playerTwo.play(kill, root);
  settle(g);
  expect(root).toMatchObject({
    zone: "resource",
    owner: "player-one",
    controller: "player-two",
    ready: false,
  });
});
it("does not retain a keyword through a cycle of two Genesis printings", () => {
  const g = Spec.fromFixture({
    definitions: [donor, bounce],
    playerOne: { clash: [getCard(printings[0]), getCard(printings[1])], hand: [bounce] },
    playerTwo: { clash: [donor] },
  });
  for (const id of printings)
    expect(effectiveKeywords(g.state, g.playerOne.at(getCard(id), "clash").instanceId)).toContain(
      "flight",
    );
  g.playerOne.play(bounce, g.playerTwo.at(donor, "clash"));
  settle(g);
  for (const id of printings)
    expect(effectiveKeywords(g.state, g.playerOne.at(getCard(id), "clash").instanceId)).toEqual([
      "undisputed",
      "unrivaled",
    ]);
});
for (const id of printings)
  it(`${id} applies printed Unrivaled during deck validation`, () => {
    const fillers = [
      card.riggins,
      card.krung,
      card.overseer,
      card.bonnard,
      card.plasmax,
      card.flare,
      card.kheprius,
      card.cyberHunter,
      card.mob,
      card.zhaoLi,
      card.torque,
      card.lagoon,
      card.sonoro,
    ];
    expect(() =>
      specState({
        p1: { deck: buildDeck([getCard(id), getCard(id)], fillers) },
        p2: { deck: STORM_DECK },
      }),
    ).toThrow(/Unrivaled/);
  });
for (const allow of [false, true])
  it(`an ordinary deck search ${allow ? "with" : "without"} explicit Unrivaled permission`, () => {
    const search: AcActionCard = {
      ...blue,
      id: `inevitable-search-${allow}`,
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: { type: "card", zones: ["deck"], cardTypes: ["clash"] },
          destination: "hand",
          ...(allow ? { allowUnrivaled: true } : {}),
        },
      ],
    };
    const g = Spec.fromFixture({
      definitions: [blue, search, donor],
      playerOne: { hand: [search], deck: [getCard(printings[0]), donor] },
    });
    g.playerOne.play(search);
    settle(g);
    expect(g.state.cards[g.state.deckOrder["player-one"][0]].definitionId).toBe(
      allow ? donor.id : printings[0],
    );
    expect(g.playerOne.at(allow ? getCard(printings[0]) : donor, "hand")).toBeDefined();
  });
it("a direct top-card resource move can move Unrivaled because it is not a search", () => {
  const move: AcActionCard = {
    ...blue,
    id: "inevitable-top-resource",
    effects: [
      { type: "lookTopCard", controller: "friendly", binding: "top" },
      {
        type: "tutor",
        controller: "friendly",
        target: { type: "bound", binding: "top" },
        destination: "resource",
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [move],
    playerOne: { hand: [move], deck: [getCard(printings[0])] },
  });
  g.playerOne.play(move);
  settle(g);
  expect(g.playerOne.at(getCard(printings[0]), "resource").ready).toBe(true);
});
it("inherits numbered keywords granted by another active static", () => {
  const ground: AcClashgroundCard = {
    ...strip,
    id: "inevitable-grant-ground",
    abilities: [
      {
        kind: "static",
        text: "Clash cards get Recover 5",
        grantKeyword: {
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"], names: ["Donor"] },
          keyword: "recover",
          value: 5,
        },
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [ground, donor],
    playerOne: { clash: [getCard(printings[0])], clashground: [ground] },
    playerTwo: { clash: [donor] },
  });
  expect(keywordValue(g.state, instances(g, printings[0])[0].instanceId, "recover")).toBe(5);
});
it("shares keywords without copying an ordinary triggered paragraph", () => {
  const source: AcClashCard = {
    ...donor,
    id: "inevitable-trigger-donor",
    keywords: [],
    keywordValues: {},
    abilities: [
      {
        kind: "triggered",
        text: "Draw on attack",
        trigger: { event: "attackDeclared" },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const g = fixture(undefined, [source]);
  const before = g.playerOne.handCount();
  g.playerOne.attack(instances(g, printings[0])[0], g.playerTwo.contender());
  expect(g.playerOne.handCount()).toBe(before);
});
for (const id of printings)
  it(`${id} retains printed cost and stats`, () => {
    const definition = getCard(id);
    if (definition.cardType !== "clash") throw new Error("Expected Clash");
    expect(definition.cost).toEqual({ total: 5, pips: { blue: 3 } });
    expect(definition.attack).toBe(6);
    expect(definition.defense).toBe(5);
  });
it("printed Exclusive survives suppression but cannot be shared", () => {
  const g = fixture(undefined, [exclusive]);
  g.playerOne.play(suppress, g.playerTwo.at(exclusive, "clash"));
  settle(g);
  expect(effectiveKeywords(g.state, g.playerTwo.at(exclusive, "clash").instanceId)).toEqual([
    "exclusive",
  ]);
  expect(effectiveKeywords(g.state, instances(g, printings[0])[0].instanceId)).not.toContain(
    "exclusive",
  );
  g.playerOne.play(getCard(printings[0]));
  settle(g);
  expect(instances(g, printings[0]).filter((c) => c.zone === "clash")).toHaveLength(3);
});
it("a strip effect cannot remove printed Exclusive and Genesis cannot gain it", () => {
  const ground: AcClashgroundCard = {
    ...strip,
    id: "inevitable-exclusive-strip",
    abilities: [
      {
        kind: "static",
        text: "Strip Exclusive",
        stripKeyword: {
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
          keyword: "exclusive",
        },
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [exclusive, ground],
    playerOne: { clash: [getCard(printings[0])], clashground: [ground] },
    playerTwo: { clash: [exclusive] },
  });
  expect(effectiveKeywords(g.state, g.playerTwo.at(exclusive, "clash").instanceId)).toContain(
    "exclusive",
  );
  expect(
    effectiveKeywords(g.state, g.playerOne.at(getCard(printings[0]), "clash").instanceId),
  ).not.toContain("exclusive");
});
it("Exclusive cannot be borrowed across different physical printings", () => {
  const g = Spec.fromFixture({
    definitions: [exclusive, blue],
    playerOne: {
      clash: [getCard("ac-ac4-157")],
      hand: [getCard("ac-ac4-163")],
      resource: [blue, blue, blue, blue, blue],
    },
    playerTwo: { clash: [exclusive] },
  });
  g.playerOne.play(getCard("ac-ac4-163"));
  settle(g);
  expect(g.playerOne.at(getCard("ac-ac4-163"), "clash")).toBeDefined();
  expect(
    effectiveKeywords(g.state, g.playerOne.at(getCard("ac-ac4-163"), "clash").instanceId),
  ).not.toContain("exclusive");
});
it("a Bound resource conflict uses the same name across Genesis printings", () => {
  const bound: AcClashCard = {
    ...donor,
    id: "inevitable-bound-donor",
    keywords: ["bound"],
    keywordValues: {},
  };
  const g = Spec.fromFixture({
    definitions: [bound, kill],
    turnNumber: 3,
    playerOne: { clash: [getCard("ac-ac4-157")], resource: [getCard("ac-ac4-163")], hand: [kill] },
    playerTwo: { clash: [bound] },
  });
  const source = g.playerOne.at(getCard("ac-ac4-157"), "clash");
  g.playerOne.play(kill, source);
  settle(g);
  expect(source.zone).toBe("oblivion");
  expect(g.playerOne.at(getCard("ac-ac4-163"), "resource")).toBeDefined();
});
