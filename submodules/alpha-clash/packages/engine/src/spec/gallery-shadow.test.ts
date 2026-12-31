import { expect, it } from "vite-plus/test";
import { action, accessory, clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { keywordValue } from "../state.ts";
import {
  gallery,
  red,
  blue,
  green,
  roundTrip,
  resolve,
  select,
  triggers,
} from "./nexus-helpers.ts";

const shadow = gallery("ac6-104"),
  wrathbringer = gallery("ac6-135");
const body = clashCard({
  id: "guard",
  affiliation: "rogue",
  name: "Guard",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 6,
});
const ambush = {
  ...body,
  id: "ambush",
  name: "Ambush",
  planet: "Mecha Drailia",
  keywords: ["ambush"],
  counterTags: ["counter-play"],
  ambushCost: { default: { total: 0 } },
} as const;
const other = { ...ambush, id: "another", name: "Other", planet: "Earth" };
const dragon = clashCard({
  ...body,
  id: "dragon",
  name: "Dragon",
  affiliation: "dragon",
  cost: { total: 2 },
});
const wrath = action({
  id: "wrath",
  name: "Wrath",
  cost: { total: 0 },
  colors: [],
  subtype: "basic",
  effects: [
    { type: "wrath", effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }] },
  ],
});
const cast = action({ ...wrath, id: "cast", name: "Spell", effects: [] });
const trap = accessory({
  id: "trap",
  name: "Trap",
  colors: [],
  cost: { total: 0 },
  subtype: "trap",
  counterTags: ["counter-play"],
  effects: [],
});
const cancel = action({
  ...cast,
  id: "cancel",
  name: "Cancel",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
});
const mark = action({
  ...cast,
  id: "mark",
  name: "Mark",
  effects: [
    {
      type: "addCounters",
      counter: "bounty",
      amount: 1,
      target: { type: "card", zones: ["clash"], controller: "opponent", chosen: true },
    },
  ],
});
const bounce = action({
  ...cast,
  id: "return",
  name: "Return",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", zones: ["clash"], controller: "opponent", chosen: true },
    },
  ],
});
const definitions = [
  ...stagedCardData,
  body,
  ambush,
  dragon,
  wrath,
  cast,
  trap,
  cancel,
  mark,
  bounce,
  other,
];
it.each(["resolve", "negate", "other planet"])(
  "AC6-104 observes only a successful Mecha Drailia Ambush (%s)",
  (mode) => {
    const response = mode === "other planet" ? other : ambush;
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [body], hand: [cast, cancel] },
      playerTwo: { contender: shadow, accessory: [{ card: response, faceDown: true }], health: 20 },
    });
    g.playerOne.play(cast);
    g.playerTwo.respond(response);
    expect(g.playerOne.at(body, "clash").counters.bounty).toBeUndefined();
    if (mode === "negate") g.playerOne.respond(cancel);
    triggers(g);
    if (mode === "resolve") {
      resolve(g, "yes");
      triggers(g);
    }
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.at(body, "clash").counters.bounty ?? 0).toBe(mode === "resolve" ? 1 : 0);
    expect(g.playerTwo.zone(response)).toBe(mode === "negate" ? "oblivion" : "clash");
  },
);
it.each([12, 13])(
  "AC6-104 marks once, counts all opposing Bounties and sees counters before a card leaves (%i health)",
  (health) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: shadow,
        health,
        hand: [mark, mark, bounce, bounce],
        deck: [red, green],
      },
      playerTwo: { clash: [body, dragon] },
    });
    for (const target of [body, dragon]) {
      g.playerOne.play(mark, target);
      triggers(g);
      g = roundTrip(g);
      expect(g.playerOne.dfn(g.playerOne.contender())).toBe(health === 12 ? 1 : 0);
      expect(g.playerOne.atk(g.playerOne.contender())).toBe(
        (health === 12 ? 2 : 1) + (target === dragon ? 1 : 0),
      );
    }
    for (const target of [body, dragon]) {
      g.playerOne.play(bounce, target);
      triggers(g);
      if (target === body) {
        resolve(g, "yes");
        triggers(g);
      }
      expect(g.playerOne.atk(g.playerOne.contender())).toBe(health === 12 ? 2 : 1);
      expect(g.playerOne.zone(red)).toBe("hand");
      expect(g.playerOne.zone(green)).toBe("deck");
      expect(g.state.pendingChoices).toHaveLength(0);
    }
  },
);
it("AC6-135 a declined Wrath deals nothing and each of two successful resolutions can deal damage", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: { contender: wrathbringer, health: 14, hand: [wrath, wrath, wrath, dragon, dragon] },
    playerTwo: { clash: [body] },
  });
  g.playerOne.play(wrath);
  triggers(g);
  select(g, "Decline");
  triggers(g);
  expect(g.playerTwo.at(body, "clash").phaseDamage).toBe(0);
  for (let i = 1; i <= 2; i++) {
    g.playerOne.play(wrath);
    triggers(g);
    select(g, dragon.name);
    triggers(g);
    g = roundTrip(g);
    resolve(g, "yes");
    triggers(g);
    expect(g.playerTwo.at(body, "clash").phaseDamage).toBe(i);
  }
});
it.each([15, 16])("AC6-135 grants Enrage only to friendly Dragons at 15 or less (%i)", (health) => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: wrathbringer, health, clash: [dragon, body] },
    playerTwo: { clash: [dragon] },
  });
  for (const [player, card] of [
    [g.playerOne, dragon],
    [g.playerOne, body],
    [g.playerTwo, dragon],
  ] as const)
    expect(keywordValue(g.state, player.at(card, "clash").instanceId, "enrage")).toBe(
      player === g.playerOne && card === dragon && health === 15 ? 1 : 0,
    );
});
it.each(["yes", "no"])(
  "AC6-135 only first non-Ambush Trap grants defense and offers a draw (%s)",
  (choice) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [cast, cast, cast] },
      playerTwo: {
        contender: wrathbringer,
        health: 27,
        accessory: [
          { card: other, faceDown: true },
          { card: trap, faceDown: true },
          { card: trap, faceDown: true },
        ],
        deck: [blue, red],
      },
    });
    for (const [i, response] of [other, trap, trap].entries()) {
      g.playerOne.play(cast);
      g.playerTwo.respond(g.playerTwo.at(response, "accessory"));
      triggers(g);
      if (i === 1) {
        resolve(g, choice);
        triggers(g);
      }
      expect(g.state.pendingChoices).toHaveLength(0);
      expect(g.playerTwo.dfn(g.playerTwo.contender())).toBe(i === 0 ? 0 : 1);
      expect(g.playerTwo.zone(blue)).toBe(i > 0 && choice === "yes" ? "hand" : "deck");
      expect(g.playerTwo.zone(red)).toBe("deck");
    }
  },
);
