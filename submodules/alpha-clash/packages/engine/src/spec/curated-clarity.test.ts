import { expect, it } from "vite-plus/test";
import { accessory, action, clashCard, contender, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";

const clarity = getCard("ac-vtd1-001-p-black");
const foe = contender({
  id: "clarity-foe",
  name: "Opponent",
  colors: [],
  affiliation: "alpha",
  health: 30,
  attack: 0,
  defense: 0,
});
const weapon = (id: string) =>
  accessory({
    id,
    name: id,
    colors: [],
    cost: { total: 0 },
    subtype: "contender-weapon",
    attachCost: {},
    abilities: [],
  });
const first = weapon("clarity-first"),
  second = weapon("clarity-second"),
  third = weapon("clarity-third");
const cheap = clashCard({
  id: "clarity-cheap",
  name: "Cheap Clash",
  affiliation: "alpha",
  colors: [],
  cost: { total: 3 },
  attack: 1,
  defense: 8,
});
const expensive = clashCard({
  ...cheap,
  affiliation: "alpha",
  id: "clarity-expensive",
  name: "Expensive Clash",
  cost: { total: 4 },
});
const unrivaled = clashCard({
  ...cheap,
  affiliation: "alpha",
  id: "clarity-unrivaled",
  name: "Unrivaled Clash",
  keywords: ["unrivaled"],
});
function answer(g: Spec, optionId: string) {
  const choice = g.state.pendingChoices[0];
  if (!choice) throw new Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
}

it.each([25, 26])(
  "Clarity's two-weapon allowance respects the 25-health boundary: %i",
  (health) => {
    const g = Spec.fromFixture({
      definitions: [first, second, third],
      playerOne: { contender: clarity, health, accessory: [first, second, third] },
    });
    g.playerOne.attach(first, clarity);
    if (health === 25) {
      g.playerOne.attach(second, clarity);
      expect(g.playerOne.attachFail(third, clarity)).toBeTruthy();
      expect(g.playerOne.instances(second)[0].attachedTo).toBe(g.playerOne.contender().instanceId);
    } else {
      const before = structuredClone(g.state);
      expect(g.playerOne.attachFail(second, clarity)).toBeTruthy();
      expect(g.state).toEqual(before);
    }
  },
);

it.each([25, 26])("Clarity's attack effect respects the 25-health boundary: %i", (health) => {
  const g = Spec.fromFixture({
    definitions: [cheap, foe],
    playerOne: { contender: clarity, health, deck: [cheap] },
    playerTwo: { contender: foe },
  });
  g.playerOne.attack(clarity, foe);
  if (health === 25) {
    answer(g, "0"); // Keep the sole card on top.
    answer(g, "0"); // Take the revealed card.
    expect(g.playerOne.zone(cheap)).toBe("hand");
  } else {
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.zone(cheap)).toBe("deck");
  }
});

it.each([0, 2, 4])(
  "Clarity's Oblivion choice adds specific cost %i, ignoring generic cost and capping at three",
  (pips) => {
    const revealed = action({
      id: "clarity-revealed",
      name: "Revealed",
      colors: ["black", "white"],
      cost: { total: 8, pips: { black: Math.min(1, pips), white: Math.max(0, pips - 1) } },
      subtype: "basic",
      effects: [],
    });
    const g = Spec.fromFixture({
      definitions: [revealed, foe],
      playerOne: { contender: clarity, health: 20, deck: [revealed] },
      playerTwo: { contender: foe },
    });
    g.playerOne.attack(clarity, foe);
    answer(g, "0");
    answer(g, "1");
    expect(g.playerOne.zone(revealed)).toBe("oblivion");
    expect(g.playerOne.atk(clarity)).toBe(1 + Math.min(3, pips));
    g.clashToDamage();
    expect(g.playerOne.atk(clarity)).toBe(1);
  },
);

it.each([15, 16])(
  "Clarity's Challenge applies its health, ownership, type, cost and Unrivaled restrictions at %i health",
  (health) => {
    const g = Spec.fromFixture({
      definitions: [cheap, expensive, unrivaled, first, foe],
      playerOne: {
        contender: clarity,
        health,
        deck: [first],
        oblivion: [cheap, expensive, unrivaled, first],
      },
      playerTwo: { contender: foe, oblivion: [cheap] },
    });
    g.playerOne.attack(clarity, foe);
    answer(g, "0");
    answer(g, "0");
    g.clashToDamage();
    if (health === 15) {
      const choice = g.state.pendingChoices[0];
      const eligible = g.playerOne.at(cheap, "oblivion").instanceId;
      expect(choice).toMatchObject({
        kind: "target",
        playerId: "player-one",
        candidates: [eligible],
      });
      answer(g, eligible);
      expect(g.state.deckOrder["player-one"][0]).toBe(eligible);
    } else {
      expect(g.state.pendingChoices).toHaveLength(0);
      expect(g.playerOne.zone(cheap)).toBe("oblivion");
    }
    expect(g.playerTwo.zone(cheap)).toBe("oblivion");
  },
);
