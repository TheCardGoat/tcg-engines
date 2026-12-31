import { expect, it } from "vite-plus/test";
import type { AcActionCard, AcAccessoryCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const hero: AcContenderCard = {
  id: "object-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const original: AcActionCard = {
  id: "object-original",
  name: "Original",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
};
const trap: AcAccessoryCard = {
  id: "object-trap",
  name: "Reset Trap",
  cardType: "accessory",
  subtype: "trap",
  colors: [],
  cost: { total: 0 },
  counterTags: ["counter-play"],
  effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
};
function fixture(negated: boolean, reenter: boolean, optional: boolean) {
  const cancel: AcActionCard = {
    ...original,
    id: "object-cancel",
    name: "Cancel",
    subtype: "quick",
    counterTags: ["counter-trap"],
    effects: optional
      ? [{ type: "optional", prompt: "Negate the Trap?", effects: [{ type: "negate" }] }]
      : [{ type: "negate" }],
  };
  const remove: AcActionCard = {
    ...original,
    id: "object-remove",
    name: "Remove",
    subtype: "quick",
    counterTags: ["counter-play", "counter-trap"],
    effects: [
      { type: "returnToHand", target: { type: "card", zones: ["accessory"], chosen: true } },
      ...(reenter
        ? [
            {
              type: "tutor" as const,
              controller: negated ? ("friendly" as const) : ("opponent" as const),
              target: {
                type: "card" as const,
                controller: "any" as const,
                zones: ["hand" as const],
                names: [trap.name],
              },
              destination: "accessoryZone" as const,
            },
          ]
        : []),
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, original, trap, cancel, remove],
    playerOne: { contender: hero, hand: [original, cancel, remove], deck: [original, original] },
    playerTwo: {
      contender: hero,
      health: 20,
      hand: [remove],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
    },
  });
  const played = g.playerOne.play(original);
  const source = g.playerTwo.at(trap, "accessory");
  g.playerTwo.respond(trap);
  if (negated) {
    g.playerOne.respond(cancel);
    g.playerTwo.respond(remove, source);
  } else g.playerOne.respond(remove, source);
  return { g, source, played };
}
function settle(g: Spec) {
  for (let i = 0; i < 24 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
for (const reenter of [false, true]) {
  it(`a resolved Trap ability does not discard its new ${reenter ? "Accessory" : "hand"} object`, () => {
    const { g, source, played } = fixture(false, reenter, false);
    settle(g);
    expect(g.zone(source)).toBe(reenter ? "accessory" : "hand");
    expect(g.playerTwo.health()).toBe(22);
    expect(g.zone(played)).toBe("oblivion");
    expect(g.playerOne.handCount()).toBe(2);
  });
  it(`negating a Trap ability leaves its new ${reenter ? "Accessory" : "hand"} object alone`, () => {
    const { g, source, played } = fixture(true, reenter, false);
    settle(g);
    expect(g.zone(source)).toBe(reenter ? "accessory" : "hand");
    expect(g.playerTwo.health()).toBe(20);
    expect(g.zone(played)).toBe("oblivion");
  });
  it(`saved optional negation retains the old Trap source identity after ${reenter ? "re-entry" : "return to hand"}`, () => {
    const { g, source, played } = fixture(true, reenter, true);
    settle(g);
    const copy = Spec.fromState(structuredClone(g.state));
    const choice = copy.state.pendingChoices[0]!;
    copy.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: "yes",
    });
    settle(copy);
    expect(copy.state.cards[source.instanceId].zone).toBe(reenter ? "accessory" : "hand");
    expect(copy.playerTwo.health()).toBe(20);
    expect(copy.state.cards[played.instanceId].zone).toBe("oblivion");
  });
}
