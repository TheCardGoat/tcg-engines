import { describe, expect, it } from "vite-plus/test";
import type { AcCardDefinition } from "@tcg/alpha-clash-types";
import { Spec } from "./testing/index.ts";

/**
 * Rule-processing-as-data tests: the definition fields here are exactly the
 * shapes the ingestion compiler emits (docs/card-definition-analysis.md).
 */

const AFFINITY_STANDARD: AcCardDefinition = {
  cardType: "clashground",
  id: "test-affinity-standard",
  name: "Test Affinity Standard",
  colors: ["black"],
  cost: { total: 1, pips: { black: 1 } },
  text: "(Alpha Hunter symbol) and (Rogue symbol) Clash cards get +1/+0.",
  abilities: [
    {
      kind: "static",
      text: "(Alpha Hunter symbol) and (Rogue symbol) Clash cards get +1/+0.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["alpha-hunter", "rogue"],
        },
        attack: 1,
        defense: 0,
      },
    },
  ],
};

const ALPHA_STRIKER: AcCardDefinition = {
  cardType: "clash",
  id: "test-alpha-striker",
  name: "Test Alpha Striker",
  colors: ["red"],
  affiliation: "alpha",
  cost: { total: 2 },
  attack: 3,
  defense: 3,
  text: "",
};

const HUNTER_STRIKER: AcCardDefinition = {
  cardType: "clash",
  id: "test-hunter-striker",
  name: "Test Hunter Striker",
  colors: ["red"],
  affiliation: "alpha-hunter",
  cost: { total: 2 },
  attack: 3,
  defense: 3,
  text: "",
};

const DRAIN_BLADE: AcCardDefinition = {
  cardType: "accessory",
  id: "test-drain-blade",
  name: "Test Drain Blade",
  colors: ["black"],
  subtype: "weapon",
  cost: { total: 3, pips: { black: 1 } },
  attachCost: { black: 1 },
  text: "During your Primary Phase, you may engage this card. If you do, send target non-Trap Accessory you control to Oblivion. Then gain health equal to that Accessory's initial resource cost plus one.",
  abilities: [
    {
      kind: "activated",
      text: "During your Primary Phase, you may engage this card. If you do, send target non-Trap Accessory you control to Oblivion. Then gain health equal to that Accessory's initial resource cost plus one.",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "sendToOblivion",
          bind: "bound-card",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            chosen: true,
            excludeSubtypes: ["trap"],
          },
        },
        {
          type: "gainHealth",
          controller: "friendly",
          amount: {
            type: "boundProperty",
            binding: "bound-card",
            property: "resourceCostTotal",
            plus: 1,
          },
        },
      ],
    },
  ],
};

const MYSTIC_PULSE: AcCardDefinition = {
  cardType: "action",
  id: "test-mystic-pulse",
  name: "Test Mystic Pulse",
  colors: ["blue"],
  subtype: "basic",
  cost: { total: 2 },
  text: "Deal damage to target Contender or Clash card equal to the number of Clash cards you control.",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["contender", "clash"], chosen: true },
      amount: {
        type: "count",
        target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
      },
      damageType: "non-clash",
    },
  ],
};

const INERT_RELIC: AcCardDefinition = {
  cardType: "accessory",
  id: "test-inert-relic",
  name: "Test Inert Relic",
  colors: ["green"],
  subtype: "relic",
  cost: { total: 1 },
  text: "Whenever a player sneezes, restart the game.",
  abilities: [{ kind: "unparsed", text: "Whenever a player sneezes, restart the game." }],
};

const BREAKTHROUGH_BRUTE: AcCardDefinition = {
  cardType: "clash",
  id: "test-breakthrough-brute",
  name: "Test Breakthrough Brute",
  colors: ["red"],
  affiliation: "alpha",
  cost: { total: 3 },
  attack: 5,
  defense: 1,
  keywords: ["breakthrough"],
  text: "Breakthrough",
};

const CLASH_WARD: AcCardDefinition = {
  cardType: "accessory",
  id: "test-clash-ward",
  name: "Test Clash Ward",
  colors: ["white"],
  subtype: "relic",
  cost: { total: 1 },
  text: "Your Contender can't be dealt clash damage.",
  abilities: [
    {
      kind: "static",
      text: "Your Contender can't be dealt clash damage.",
      preventDamage: {
        target: { type: "contender", controller: "friendly" },
        damageType: "clash",
      },
    },
  ],
};

const DAUNTING_GUARDIAN: AcCardDefinition = {
  cardType: "clash",
  id: "test-daunting-guardian",
  name: "Test Daunting Guardian",
  colors: ["white"],
  affiliation: "alpha",
  cost: { total: 2 },
  attack: 1,
  defense: 4,
  keywords: ["daunting"],
  text: "Daunting",
};

const DEFINITIONS = [
  AFFINITY_STANDARD,
  ALPHA_STRIKER,
  HUNTER_STRIKER,
  DRAIN_BLADE,
  MYSTIC_PULSE,
  INERT_RELIC,
  BREAKTHROUGH_BRUTE,
  CLASH_WARD,
  DAUNTING_GUARDIAN,
] as const;

describe("affiliation-filtered static stat mods", () => {
  it("boosts only Clash cards of the listed affiliations", () => {
    const game = Spec.fromFixture({
      definitions: DEFINITIONS,
      playerOne: { clash: [HUNTER_STRIKER], clashground: [AFFINITY_STANDARD] },
      playerTwo: { clash: [ALPHA_STRIKER] },
    });
    expect(game.atk(game.playerOne.at(HUNTER_STRIKER, "clash"))).toBe(4);
    expect(game.dfn(game.playerOne.at(HUNTER_STRIKER, "clash"))).toBe(3);
    expect(game.atk(game.playerTwo.at(ALPHA_STRIKER, "clash"))).toBe(3);
    expect(game.dfn(game.playerTwo.at(ALPHA_STRIKER, "clash"))).toBe(3);
  });
});

describe("boundProperty values over bound cards", () => {
  it("gains health equal to the bound Accessory's cost plus one after sending it to Oblivion", () => {
    const game = Spec.fromFixture({
      definitions: DEFINITIONS,
      playerOne: { accessory: [DRAIN_BLADE, INERT_RELIC], health: 20 },
    });
    const p1 = game.playerOne;
    const blade = p1.at(DRAIN_BLADE, "accessory");
    const relic = p1.at(INERT_RELIC, "accessory");
    p1.activate(blade, 0, relic);
    expect(game.ready(blade)).toBe(false);
    expect(game.zone(relic)).toBe("oblivion");
    expect(p1.health()).toBe(22);
  });

  it("refuses to activate when the engage cost can't be paid", () => {
    const game = Spec.fromFixture({
      definitions: DEFINITIONS,
      playerOne: { accessory: [{ card: DRAIN_BLADE, ready: false }] },
    });
    expect(game.playerOne.activateFail(DRAIN_BLADE)).toBeTruthy();
  });

  it("refuses to activate outside the Primary Phase", () => {
    const game = Spec.fromFixture({
      definitions: DEFINITIONS,
      phase: { name: "clash" },
      playerOne: { accessory: [DRAIN_BLADE] },
    });
    expect(game.playerOne.activateFail(DRAIN_BLADE)).toBeTruthy();
  });
});

describe("count values over target selectors", () => {
  it("scales damage with the number of your Clash cards in the Clash Zone", () => {
    const game = Spec.fromFixture({
      definitions: DEFINITIONS,
      playerOne: {
        clash: [ALPHA_STRIKER, HUNTER_STRIKER],
        hand: [MYSTIC_PULSE],
        resource: [INERT_RELIC, INERT_RELIC],
      },
      playerTwo: { clash: [ALPHA_STRIKER] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const enemy = p2.at(ALPHA_STRIKER, "clash");
    const pulse = p1.play(MYSTIC_PULSE, enemy);
    p2.passRound();
    if (game.window()) p1.passRound();
    expect(game.state.cards[enemy.instanceId]?.phaseDamage).toBe(2);
    expect(game.zone(pulse)).toBe("oblivion");
  });
});

describe("Daunting (rule 704.24, v8.0)", () => {
  it("may be attacked as though it were engaged", () => {
    const game = Spec.fromFixture({
      definitions: DEFINITIONS,
      playerOne: { clash: [ALPHA_STRIKER] },
      playerTwo: { clash: [DAUNTING_GUARDIAN] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const striker = p1.at(ALPHA_STRIKER, "clash");
    const guardian = p2.at(DAUNTING_GUARDIAN, "clash");
    // The Guardian is ready and the striker has no Close Combat; Daunting
    // makes it a legal target anyway (704.24b). It survives the 3-damage
    // strike on 4 defense (its clash damage resets after the clash, 303.4).
    p1.attack(striker, guardian);
    expect(game.state.clash?.targetId).toBe(guardian.instanceId);
    game.clashToDamage();
    expect(game.zone(guardian)).toBe("clash");
  });

  it("must be the target of the attack while it is in play (704.24c)", () => {
    const game = Spec.fromFixture({
      definitions: DEFINITIONS,
      playerOne: { clash: [ALPHA_STRIKER] },
      playerTwo: { clash: [DAUNTING_GUARDIAN] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const striker = p1.at(ALPHA_STRIKER, "clash");
    expect(p1.attackFail(striker, p2.contender())).toContain("Daunting");
    // 704.24d - with the Guardian gone, any target is legal again.
  });
});

describe("unparsed ability debt", () => {
  it("never executes and never breaks the engine", () => {
    const game = Spec.fromFixture({
      definitions: DEFINITIONS,
      playerOne: { accessory: [INERT_RELIC] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    expect(p2.health()).toBe(25);
    expect(p1.zone(INERT_RELIC)).toBe("accessory");
  });
});

describe("Breakthrough excess damage (rule 704.4c.1 + official errata clarification)", () => {
  it("resolves as Contender damage past a dying obstructing Clash card", () => {
    const game = Spec.fromFixture({
      definitions: DEFINITIONS,
      playerOne: { clash: [BREAKTHROUGH_BRUTE] },
      playerTwo: { clash: [ALPHA_STRIKER] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const brute = p1.at(BREAKTHROUGH_BRUTE, "clash");
    const striker = p2.at(ALPHA_STRIKER, "clash");
    p1.attack(brute, p2.contender());
    p2.passRound();
    p2.obstruct([striker]);
    game.clashToDamage();
    // 5 attack vs 3 defense: the striker dies and 2 excess are dealt to the
    // Contender as Contender damage (704.4c.1); the Contender's own defense 1
    // reduces assigned damage (301.9b), so health drops by exactly 1.
    expect(game.zone(striker)).toBe("oblivion");
    expect(p2.health()).toBe(24);
  });

  it("is prevented like any Contender damage when an effect stops it (errata: 'unless otherwise prevented')", () => {
    const game = Spec.fromFixture({
      definitions: DEFINITIONS,
      playerOne: { clash: [BREAKTHROUGH_BRUTE] },
      playerTwo: { clash: [ALPHA_STRIKER], accessory: [CLASH_WARD] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const brute = p1.at(BREAKTHROUGH_BRUTE, "clash");
    const striker = p2.at(ALPHA_STRIKER, "clash");
    p1.attack(brute, p2.contender());
    p2.passRound();
    p2.obstruct([striker]);
    game.clashToDamage();
    // The striker still dies, but the excess Contender damage is prevented
    // before the defense subtraction: health stays at its starting 25
    // (official Warcry, Sign of Hope errata: "unless otherwise prevented").
    expect(game.zone(striker)).toBe("oblivion");
    expect(p2.health()).toBe(25);
  });
});
