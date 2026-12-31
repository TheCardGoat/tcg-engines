import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard, AcEffect } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const hero: AcContenderCard = {
  id: "ordered-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 40,
  attack: 0,
  defense: 0,
};
const resource: AcActionCard = {
  id: "ordered-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "ordered-body",
  name: "Body",
  cardType: "clash",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 5,
  defense: 10,
};
const friendlyClash = {
  type: "card",
  controller: "friendly",
  cardTypes: ["clash"],
  zones: ["clash"],
} as const;
const friendlyHero = { type: "contender", controller: "friendly" } as const;
const opposingHero = { type: "contender", controller: "opponent" } as const;
function spell(id: string, effects: readonly AcEffect[]): AcActionCard {
  return { ...resource, id, name: id, effects };
}
function settle(g: Spec) {
  g.resolveTriggerOrder();
  for (
    let i = 0;
    i < 32 &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length &&
    g.state.phase.name !== "complete";
    i++
  ) {
    g.asPlayer(g.state.responseWindow.openFor).passRound();
    g.resolveTriggerOrder();
  }
  g.resolveTriggerOrder();
}
function choose(g: Spec, optionId = "yes") {
  const choice = g.state.pendingChoices[0];
  if (!choice) throw new Error("Expected trigger choice");
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
  settle(g);
}
it("damage-triggered stats do not change a later instruction in the resolving Action", () => {
  const victim: AcClashCard = {
    ...body,
    abilities: [
      {
        kind: "triggered",
        text: "When damaged, gain five attack",
        trigger: { event: "dealtNonClashDamage" },
        effects: [
          { type: "modifyStats", target: { type: "self" }, attack: 5, duration: "endOfTurn" },
        ],
      },
    ],
  };
  const action = spell("ordered-sequence", [
    { type: "bindTarget", binding: "victim", target: friendlyClash },
    { type: "dealDamage", target: friendlyClash, amount: 1, damageType: "non-clash" },
    {
      type: "dealDamage",
      target: opposingHero,
      amount: { type: "boundProperty", binding: "victim", property: "attack" },
      damageType: "non-clash",
    },
  ]);
  const g = Spec.fromFixture({
    definitions: [hero, victim, action],
    playerOne: { contender: hero, clash: [victim], hand: [action] },
    playerTwo: { contender: hero, health: 30 },
  });
  g.playerOne.playAndResolve(action);
  g.resolveTriggerOrder();
  expect(g.playerTwo.health()).toBe(25);
  expect(g.playerOne.atk(victim)).toBe(10);
  expect(g.playerOne.dfn(victim)).toBe(9);
});
it("Contender damage triggers wait until all instructions of the Action finish", () => {
  const healingHero: AcContenderCard = {
    ...hero,
    id: "ordered-healing-hero",
    abilities: [
      {
        kind: "triggered",
        text: "When damaged, gain four health",
        trigger: { event: "contenderDamaged" },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 4 }],
      },
    ],
  };
  const action = spell("ordered-health", [
    { type: "bindTarget", binding: "hero", target: friendlyHero },
    { type: "dealDamage", target: friendlyHero, amount: 2, damageType: "non-clash" },
    {
      type: "dealDamage",
      target: opposingHero,
      amount: { type: "boundProperty", binding: "hero", property: "health" },
      damageType: "non-clash",
    },
  ]);
  const g = Spec.fromFixture({
    definitions: [hero, healingHero, action],
    playerOne: { contender: healingHero, health: 30, hand: [action] },
    playerTwo: { contender: hero, health: 40 },
  });
  g.playerOne.playAndResolve(action);
  g.resolveTriggerOrder();
  expect(g.playerTwo.health()).toBe(12);
  expect(g.playerOne.health()).toBe(32);
});
it("a damage-triggered heal cannot prevent loss at zero health", () => {
  const healingHero: AcContenderCard = {
    ...hero,
    id: "ordered-healing-hero",
    abilities: [
      {
        kind: "triggered",
        text: "When damaged, gain four health",
        trigger: { event: "contenderDamaged" },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 4 }],
      },
    ],
  };
  const action = spell("ordered-lethal", [
    { type: "dealDamage", target: friendlyHero, amount: 1, damageType: "non-clash" },
  ]);
  const g = Spec.fromFixture({
    definitions: [healingHero, hero, action],
    playerOne: { contender: healingHero, health: 1, hand: [action] },
    playerTwo: { contender: hero },
  });
  g.playerOne.play(action);
  settle(g);
  expect(g.state.phase).toMatchObject({
    name: "complete",
    winner: "player-two",
    reason: "contenderDefeated",
  });
  expect(g.playerOne.health()).toBe(0);
});
it("simultaneous damage-triggered choices use APNAP order and survive saved state", () => {
  const observer: AcClashCard = {
    ...body,
    abilities: [
      {
        kind: "triggered",
        text: "When damaged, you may gain one health",
        trigger: { event: "dealtNonClashDamage" },
        optional: true,
        effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const action = spell("ordered-simultaneous", [
    {
      type: "dealDamage",
      target: { ...friendlyClash, controller: "any" },
      amount: 1,
      damageType: "non-clash",
    },
  ]);
  const g = Spec.fromFixture({
    definitions: [hero, observer, action],
    playerOne: { contender: hero, health: 30, clash: [observer], hand: [action] },
    playerTwo: { contender: hero, health: 30, clash: [observer] },
  });
  g.playerOne.play(action);
  settle(g);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  const saved = Spec.fromState(structuredClone(g.state));
  choose(saved);
  expect(saved.playerTwo.health()).toBe(31);
  expect(saved.state.pendingChoices[0]?.playerId).toBe("player-one");
  choose(saved);
  expect(saved.playerOne.health()).toBe(31);
  expect(saved.state.responseWindow).toBeNull();
  expect(g.playerTwo.health()).toBe(30);
});
it("a queued trigger keeps its original controller after its source changes control", () => {
  const victim: AcClashCard = {
    ...body,
    abilities: [
      {
        kind: "triggered",
        text: "When damaged, friendly Clash cards get one attack",
        trigger: { event: "dealtNonClashDamage" },
        effects: [{ type: "modifyStats", target: friendlyClash, attack: 1, duration: "endOfTurn" }],
      },
    ],
  };
  const ally: AcClashCard = { ...body, id: "ordered-ally", name: "Ally" };
  const victimSelector = {
    ...friendlyClash,
    controller: "opponent",
    nameIncludes: "Body",
  } as const;
  const action = spell("ordered-control", [
    { type: "dealDamage", target: victimSelector, amount: 1, damageType: "non-clash" },
    { type: "takeControl", target: victimSelector },
  ]);
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [hero, victim, ally, action],
    playerOne: { contender: hero, clash: [victim, ally] },
    playerTwo: { contender: hero, clash: [ally], hand: [action] },
  });
  const original = g.playerOne.at(victim, "clash");
  g.playerTwo.playAndResolve(action);
  g.resolveTriggerOrder();
  expect(original.controller).toBe("player-two");
  expect(g.playerOne.atk(g.playerOne.at(ally, "clash"))).toBe(6);
  expect(g.playerTwo.atk(g.playerTwo.at(ally, "clash"))).toBe(5);
});

it.each(["ac-ks-ac1-098", "ac-ac1-098"])(
  "%s grants its damage bonus only to surviving Alpha cards",
  (id) => {
    const ground = getCard(id);
    const victim: AcClashCard = { ...body, defense: 3 };
    const action = spell("ordered-sf-survive", [
      { type: "dealDamage", target: friendlyClash, amount: 2, damageType: "non-clash" },
    ]);
    const g = Spec.fromFixture({
      definitions: [hero, victim, action],
      playerOne: { contender: hero, clash: [victim], clashground: [ground], hand: [action] },
      playerTwo: { contender: hero },
    });
    g.playerOne.playAndResolve(action);
    g.resolveTriggerOrder();
    expect(g.playerOne.atk(victim)).toBe(7);
    expect(g.playerOne.dfn(victim)).toBe(3);
  },
);
it.each(["ac-ks-ac1-098", "ac-ac1-098"])(
  "%s cannot save an Alpha card defeated by damage",
  (id) => {
    const ground = getCard(id);
    const victim: AcClashCard = { ...body, defense: 2 };
    const action = spell("ordered-sf-defeat", [
      { type: "dealDamage", target: friendlyClash, amount: 2, damageType: "non-clash" },
    ]);
    const g = Spec.fromFixture({
      definitions: [hero, victim, action],
      playerOne: { contender: hero, clash: [victim], clashground: [ground], hand: [action] },
      playerTwo: { contender: hero },
    });
    const original = g.playerOne.at(victim, "clash");
    g.playerOne.playAndResolve(action);
    g.resolveTriggerOrder();
    expect(g.zone(original)).toBe("oblivion");
    expect(original.temporaryMods).toHaveLength(0);
  },
);
it.each(["ac-ks-ac1-098", "ac-ac1-098"])(
  "%s ignores opposing cards and friendly non-Alpha cards",
  (id) => {
    const ground = getCard(id);
    const rogue: AcClashCard = {
      ...body,
      id: "ordered-rogue",
      name: "Rogue",
      affiliation: "rogue",
    };
    const action = spell("ordered-sf-scope", [
      {
        type: "dealDamage",
        target: { ...friendlyClash, controller: "any" },
        amount: 1,
        damageType: "non-clash",
      },
    ]);
    const g = Spec.fromFixture({
      definitions: [hero, body, rogue, action],
      playerOne: { contender: hero, clash: [rogue], clashground: [ground], hand: [action] },
      playerTwo: { contender: hero, clash: [body] },
    });
    g.playerOne.playAndResolve(action);
    g.resolveTriggerOrder();
    expect(g.playerOne.atk(rogue)).toBe(5);
    expect(g.playerTwo.atk(body)).toBe(5);
  },
);
it("two damage events create two deferred bonuses", () => {
  const ground = getCard("ac-ac1-098");
  const damage: AcEffect = {
    type: "dealDamage",
    target: friendlyClash,
    amount: 1,
    damageType: "non-clash",
  };
  const action = spell("ordered-sf-twice", [damage, damage]);
  const g = Spec.fromFixture({
    definitions: [hero, body, action],
    playerOne: { contender: hero, clash: [body], clashground: [ground], hand: [action] },
    playerTwo: { contender: hero },
  });
  g.playerOne.playAndResolve(action);
  g.resolveTriggerOrder();
  expect(g.playerOne.atk(body)).toBe(9);
  expect(g.playerOne.dfn(body)).toBe(12);
});

it.each(["yes", "no"])(
  "a saved damage trigger does not follow an event card that leaves and returns (%s)",
  (optionId) => {
    const victim: AcClashCard = {
      ...body,
      abilities: [
        {
          kind: "triggered",
          text: "When damaged, may gain three attack",
          trigger: { event: "dealtNonClashDamage" },
          optional: true,
          effects: [
            {
              type: "modifyStats",
              target: { type: "eventCard", zones: ["clash"] },
              attack: 3,
              duration: "endOfTurn",
            },
          ],
        },
      ],
    };
    const action = spell("ordered-new-object", [
      { type: "dealDamage", target: friendlyClash, amount: 1, damageType: "non-clash" },
      { type: "returnToHand", target: friendlyClash },
      {
        type: "tutor",
        controller: "friendly",
        target: { ...friendlyClash, zones: ["hand"] },
        destination: "clash",
        amount: 1,
      },
    ]);
    const g = Spec.fromFixture({
      definitions: [hero, victim, action],
      playerOne: { contender: hero, clash: [victim], hand: [action] },
      playerTwo: { contender: hero },
    });
    const original = g.playerOne.at(victim, "clash");
    g.playerOne.play(action);
    settle(g);
    expect(g.state.pendingChoices[0]?.kind).toBe("option");
    const saved = Spec.fromState(structuredClone(g.state));
    choose(saved, optionId);
    expect(saved.state.cards[original.instanceId].zone).toBe("clash");
    expect(saved.playerOne.atk(saved.state.cards[original.instanceId])).toBe(5);
  },
);

it.each(["self", "source"] as const)(
  "a queued trigger's %s selector cannot follow its source through a leave-and-return",
  (type) => {
    const victim: AcClashCard = {
      ...body,
      abilities: [
        {
          kind: "triggered",
          text: "When damaged, gain three attack",
          trigger: { event: "dealtNonClashDamage" },
          optional: true,
          effects: [{ type: "modifyStats", target: { type }, attack: 3, duration: "endOfTurn" }],
        },
      ],
    };
    const action = spell("ordered-source-new-object", [
      { type: "dealDamage", target: friendlyClash, amount: 1, damageType: "non-clash" },
      { type: "returnToHand", target: friendlyClash },
      {
        type: "tutor",
        controller: "friendly",
        target: { ...friendlyClash, zones: ["hand"] },
        destination: "clash",
        amount: 1,
      },
    ]);
    const g = Spec.fromFixture({
      definitions: [hero, victim, action],
      playerOne: { contender: hero, clash: [victim], hand: [action] },
      playerTwo: { contender: hero },
    });
    const original = g.playerOne.at(victim, "clash");
    g.playerOne.play(action);
    settle(g);
    const saved = Spec.fromState(structuredClone(g.state));
    choose(saved, "yes");
    expect(saved.playerOne.atk(saved.state.cards[original.instanceId])).toBe(5);
  },
);
it("queued trigger records name their own source, not the enclosing Action", () => {
  const observer: AcClashCard = {
    ...body,
    abilities: [
      {
        kind: "triggered",
        text: "When damaged, you may gain one health",
        trigger: { event: "dealtNonClashDamage" },
        optional: true,
        effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const action = spell("ordered-source-record", [
    {
      type: "dealDamage",
      target: { ...friendlyClash, controller: "any" },
      amount: 1,
      damageType: "non-clash",
    },
  ]);
  const g = Spec.fromFixture({
    definitions: [hero, observer, action],
    playerOne: { contender: hero, clash: [observer], hand: [action] },
    playerTwo: { contender: hero, clash: [observer] },
  });
  g.playerOne.play(action);
  settle(g);
  const waiting = g.state.pendingTriggers[0];
  expect(waiting.sourceId).toBe(g.playerOne.at(observer, "clash").instanceId);
  expect(waiting.sourceId).toBe(waiting.context.sourceId);
  const saved = Spec.fromState(structuredClone(g.state));
  expect(saved.state.pendingTriggers[0].sourceId).toBe(waiting.sourceId);
});

it.each([false, true])(
  "a leaves-play source reference tracks only its first destination, second move=%s",
  (secondMove) => {
    const departed: AcClashCard = {
      ...body,
      abilities: [
        {
          kind: "triggered",
          text: "When this leaves play, may return it and gain health",
          trigger: { event: "leavesPlay" },
          optional: true,
          effects: [
            {
              type: "tutor",
              controller: "friendly",
              target: { type: "source" },
              destination: "hand",
            },
            { type: "gainHealth", controller: "friendly", amount: 1 },
          ],
        },
      ],
    };
    const action = spell("ordered-first-destination", [
      { type: "sendToOblivion", target: friendlyClash },
      ...(secondMove
        ? [{ type: "banish", target: { ...friendlyClash, zones: ["oblivion"] } } satisfies AcEffect]
        : []),
    ]);
    const g = Spec.fromFixture({
      definitions: [hero, departed, action],
      playerOne: { contender: hero, health: 30, clash: [departed], hand: [action] },
      playerTwo: { contender: hero },
    });
    g.playerOne.play(action);
    settle(g);
    const saved = Spec.fromState(structuredClone(g.state));
    choose(saved, "yes");
    expect(saved.playerOne.at(departed, secondMove ? "banished" : "hand")).toBeDefined();
    expect(saved.playerOne.health()).toBe(31);
  },
);
it("losing the original self object does not cancel a later untargeted instruction", () => {
  const victim: AcClashCard = {
    ...body,
    abilities: [
      {
        kind: "triggered",
        text: "When damaged, may gain attack and health",
        trigger: { event: "dealtNonClashDamage" },
        optional: true,
        effects: [
          { type: "modifyStats", target: { type: "self" }, attack: 3, duration: "endOfTurn" },
          { type: "gainHealth", controller: "friendly", amount: 1 },
        ],
      },
    ],
  };
  const action = spell("ordered-self-independent", [
    { type: "dealDamage", target: friendlyClash, amount: 1, damageType: "non-clash" },
    { type: "returnToHand", target: friendlyClash },
    {
      type: "tutor",
      controller: "friendly",
      target: { ...friendlyClash, zones: ["hand"] },
      destination: "clash",
      amount: 1,
    },
  ]);
  const g = Spec.fromFixture({
    definitions: [hero, victim, action],
    playerOne: { contender: hero, health: 30, clash: [victim], hand: [action] },
    playerTwo: { contender: hero },
  });
  g.playerOne.play(action);
  settle(g);
  choose(g, "yes");
  expect(g.playerOne.atk(victim)).toBe(5);
  expect(g.playerOne.health()).toBe(31);
});
