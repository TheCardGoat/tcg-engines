import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAbility,
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../state.ts";
const weapon: AcAccessoryCard = {
  id: "subtype-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: ["black"],
  cost: { total: 2, pips: { black: 1 } },
  attachCost: {},
};
const contenderWeapon: AcAccessoryCard = {
  ...weapon,
  id: "subtype-contender-weapon",
  name: "Contender Weapon",
  subtype: "contender-weapon",
};
const relic: AcAccessoryCard = {
  cardType: "accessory",
  colors: weapon.colors,
  cost: weapon.cost,
  id: "subtype-relic",
  name: "Relic",
  subtype: "relic",
  abilities: [],
};
const trap: AcAccessoryCard = {
  cardType: "accessory",
  colors: weapon.colors,
  cost: weapon.cost,
  id: "subtype-trap",
  name: "Trap",
  subtype: "trap",
  counterTags: ["counter-attack"],
  effects: [],
};
const resource: AcActionCard = {
  id: "subtype-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const effect: AcActionCard = {
  ...resource,
  id: "subtype-effect",
  name: "Effect",
  effects: [
    {
      type: "addCounters",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["accessory"],
        subtypes: ["weapon"],
        chosen: true,
      },
      counter: "temper",
      amount: 1,
    },
  ],
};
const helper: AcClashCard = {
  id: "subtype-helper",
  name: "Helper",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 9,
};
function board(spell = effect) {
  return Spec.fromFixture({
    definitions: [resource, spell, weapon, contenderWeapon, relic, trap, helper],
    playerOne: {
      hand: [spell],
      accessory: [weapon, contenderWeapon, relic, trap],
      clash: [helper],
      deck: [resource, resource],
    },
  });
}
it.each([weapon, contenderWeapon])("A chosen Weapon effect reaches $name", (card) => {
  const game = board();
  game.playerOne.play(effect, game.playerOne.at(card, "accessory"));
  game.playerTwo.passRound();
  expect(game.playerOne.at(card, "accessory").counters.temper).toBe(1);
});
it.each([relic, trap])("A Weapon effect rejects $name without paying or moving", (card) => {
  const game = board();
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(effect, game.playerOne.at(card, "accessory"))).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("An explicit Contender Weapon selector does not include an ordinary Weapon", () => {
  const only: AcActionCard = {
    ...effect,
    id: "subtype-only",
    effects: [
      {
        type: "addCounters",
        target: {
          type: "card",
          controller: "friendly",
          subtypes: ["contender-weapon"],
          chosen: true,
        },
        counter: "temper",
        amount: 1,
      },
    ],
  };
  const game = board(only);
  expect(game.playerOne.playFail(only, game.playerOne.at(weapon, "accessory"))).toBeTruthy();
  game.playerOne.play(only, game.playerOne.at(contenderWeapon, "accessory"));
  game.playerTwo.passRound();
  expect(game.playerOne.at(contenderWeapon, "accessory").counters.temper).toBe(1);
});
it("A broadcast excluding Weapons excludes both Weapon subtypes", () => {
  const nonWeapons: AcActionCard = {
    ...effect,
    id: "subtype-exclude",
    effects: [
      {
        type: "addCounters",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["accessory"],
          excludeSubtypes: ["weapon"],
        },
        counter: "temper",
        amount: 1,
      },
    ],
  };
  const game = board(nonWeapons);
  game.playerOne.play(nonWeapons);
  game.playerTwo.passRound();
  for (const card of [weapon, contenderWeapon])
    expect(game.playerOne.at(card, "accessory").counters.temper).toBeUndefined();
  for (const card of [relic, trap])
    expect(game.playerOne.at(card, "accessory").counters.temper).toBe(1);
});
it("A static Weapon grant includes Contender Weapons and excludes other Accessories", () => {
  const aura: AcClashCard = {
    ...helper,
    abilities: [
      {
        kind: "static",
        text: "Weapons get Safeguard",
        grantKeyword: {
          target: { type: "card", controller: "friendly", subtypes: ["weapon"] },
          keyword: "safeguard",
        },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [aura, weapon, contenderWeapon, relic, trap],
    playerOne: { clash: [aura], accessory: [weapon, contenderWeapon, relic, trap] },
  });
  for (const card of [weapon, contenderWeapon])
    expect(
      effectiveKeywords(game.state, game.playerOne.at(card, "accessory").instanceId),
    ).toContain("safeguard");
  for (const card of [relic, trap])
    expect(
      effectiveKeywords(game.state, game.playerOne.at(card, "accessory").instanceId),
    ).not.toContain("safeguard");
});
it("A static exclusion of Weapons includes neither Weapon subtype", () => {
  const aura: AcClashCard = {
    ...helper,
    abilities: [
      {
        kind: "static",
        text: "Other Accessories get Safeguard",
        grantKeyword: {
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            excludeSubtypes: ["weapon"],
          },
          keyword: "safeguard",
        },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [aura, weapon, contenderWeapon, relic],
    playerOne: { clash: [aura], accessory: [weapon, contenderWeapon, relic] },
  });
  for (const card of [weapon, contenderWeapon])
    expect(
      effectiveKeywords(game.state, game.playerOne.at(card, "accessory").instanceId),
    ).not.toContain("safeguard");
  expect(effectiveKeywords(game.state, game.playerOne.at(relic, "accessory").instanceId)).toContain(
    "safeguard",
  );
});
it("Weapon-count conditions count each Contender Weapon once", () => {
  const count: AcActionCard = {
    ...effect,
    id: "subtype-count",
    effects: [
      {
        type: "conditional",
        condition: {
          type: "cardCount",
          target: { type: "card", controller: "friendly", subtypes: ["weapon"] },
          comparison: { operator: "eq", value: 2 },
        },
        then: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const game = board(count);
  game.playerOne.play(count);
  game.playerTwo.passRound();
  expect(game.playerOne.handCount()).toBe(1);
});
it.each([weapon, contenderWeapon])("Weapon observers fire for a played $name", (card) => {
  const observer: AcAbility = {
    kind: "triggered",
    text: "When you play a Weapon, draw",
    trigger: { event: "cardPlayed" },
    observer: { controller: "friendly", subtypes: ["weapon"] },
    effects: [{ type: "draw", controller: "friendly", amount: 1 }],
  };
  const watching = { ...helper, abilities: [observer] };
  const game = Spec.fromFixture({
    definitions: [watching, card, resource],
    playerOne: {
      clash: [watching],
      hand: [card],
      resource: [resource, resource],
      deck: [resource, resource],
    },
  });
  game.playerOne.play(card);
  expect(game.playerOne.handCount()).toBe(1);
  game.playerTwo.passRound();
});
it("Observer exclusions of Weapons also exclude Contender Weapons", () => {
  const observer: AcAbility = {
    kind: "triggered",
    text: "When you play another Accessory, draw",
    trigger: { event: "cardPlayed" },
    observer: { controller: "friendly", cardTypes: ["accessory"], excludeSubtypes: ["weapon"] },
    effects: [{ type: "draw", controller: "friendly", amount: 1 }],
  };
  const watching = { ...helper, abilities: [observer] };
  const game = Spec.fromFixture({
    definitions: [watching, contenderWeapon, resource],
    playerOne: {
      clash: [watching],
      hand: [contenderWeapon],
      resource: [resource, resource],
      deck: [resource, resource],
    },
  });
  game.playerOne.play(contenderWeapon);
  expect(game.playerOne.handCount()).toBe(0);
  game.playerTwo.passRound();
});
it("Moxie counts Contender Weapons for its printed play discount", () => {
  const moxie = getCard("ac-ac1-011");
  const game = Spec.fromFixture({
    definitions: [contenderWeapon, resource],
    playerOne: {
      hand: [moxie],
      accessory: [contenderWeapon, contenderWeapon],
      resource: Array.from({ length: 7 }, () => resource),
    },
  });
  game.playerOne.play(moxie);
  game.playerTwo.passRound();
  const choice = game.state.pendingChoices[0];
  if (choice)
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: "no",
    });
  expect(game.playerOne.at(moxie, "clash")).toBeDefined();
});

it("Weapon cost reductions apply to Contender Weapons without discounting Relics", () => {
  const aura: AcClashCard = {
    ...helper,
    abilities: [
      {
        kind: "static",
        text: "Weapons cost B less",
        playCostReduction: {
          target: { type: "card", controller: "friendly", subtypes: ["weapon"] },
          amount: 1,
          color: "black",
        },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [aura, contenderWeapon, relic, resource],
    playerOne: { clash: [aura], hand: [contenderWeapon, relic], resource: [resource] },
  });
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(relic)).toBeTruthy();
  expect(game.state).toEqual(before);
  game.playerOne.play(contenderWeapon);
  game.playerTwo.passRound();
  expect(game.playerOne.at(contenderWeapon, "accessory")).toBeDefined();
});
it("A Contender Weapon satisfies a card's attached-Weapon attack requirement", () => {
  const hero: AcContenderCard = {
    id: "subtype-hero",
    name: "Hero",
    cardType: "contender",
    colors: [],
    health: 30,
    attack: 3,
    defense: 9,
    abilities: [
      {
        kind: "static",
        text: "Cannot attack without a Weapon",
        attackRestriction: {
          target: { type: "source" },
          onlyCardTypes: ["contender"],
          requiresAttachedWeapon: true,
        },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [hero, contenderWeapon],
    playerOne: { contender: hero, accessory: [contenderWeapon] },
  });
  expect(
    game.playerOne.attackFail(game.playerOne.contender(), game.playerTwo.contender()),
  ).toContain("attached Weapon");
  game.playerOne.attach(contenderWeapon, game.playerOne.contender());
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  expect(game.state.clash?.attackerId).toBe(game.playerOne.contender().instanceId);
});
it("A free Weapon attachment cannot attach a Contender Weapon to a Clash card", () => {
  const attach: AcActionCard = {
    ...effect,
    id: "subtype-free-clash-attach",
    effects: [
      {
        type: "attach",
        weapon: {
          type: "card",
          controller: "friendly",
          subtypes: ["weapon"],
          zones: ["accessory"],
          chosen: true,
        },
        host: { type: "card", controller: "friendly", cardTypes: ["clash"] },
      },
    ],
  };
  const game = board(attach);
  game.playerOne.play(attach, game.playerOne.at(contenderWeapon, "accessory"));
  game.playerTwo.passRound();
  expect(game.playerOne.at(contenderWeapon, "accessory").attachedTo).toBeUndefined();
});
it("A free Weapon attachment can attach a Contender Weapon to a Contender", () => {
  const attach: AcActionCard = {
    ...effect,
    id: "subtype-free-contender-attach",
    effects: [
      {
        type: "attach",
        weapon: {
          type: "card",
          controller: "friendly",
          subtypes: ["weapon"],
          zones: ["accessory"],
          chosen: true,
        },
        host: { type: "contender", controller: "friendly" },
      },
    ],
  };
  const game = board(attach);
  game.playerOne.play(attach, game.playerOne.at(contenderWeapon, "accessory"));
  game.playerTwo.passRound();
  expect(game.playerOne.at(contenderWeapon, "accessory").attachedTo).toBe(
    game.playerOne.contender().instanceId,
  );
});
it("Free attachment still respects a Weapon's printed host restriction", () => {
  const restricted: Extract<AcAccessoryCard, { subtype: "weapon" }> = {
    ...weapon,
    id: "subtype-restricted",
    attachRestriction: {
      text: "Only a Named Hero",
      host: {
        type: "card",
        controller: "friendly",
        cardTypes: ["clash"],
        nameIncludes: "Named Hero",
      },
    },
  };
  const attach: AcActionCard = {
    ...effect,
    id: "subtype-restricted-attach",
    effects: [
      {
        type: "attach",
        weapon: { type: "card", controller: "friendly", subtypes: ["weapon"], chosen: true },
        host: { type: "card", controller: "friendly", cardTypes: ["clash"] },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [restricted, attach, helper],
    playerOne: { hand: [attach], accessory: [restricted], clash: [helper] },
  });
  game.playerOne.play(attach, game.playerOne.at(restricted, "accessory"));
  game.playerTwo.passRound();
  expect(game.playerOne.at(restricted, "accessory").attachedTo).toBeUndefined();
});
