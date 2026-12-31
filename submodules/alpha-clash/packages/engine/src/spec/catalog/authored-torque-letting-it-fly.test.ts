import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcContenderCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const torque = getCard("ac-tp1-029");
const hero: AcContenderCard = {
  id: "resource-lead-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const red: AcActionCard = {
  id: "resource-lead-red",
  name: "Red",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
function fixture(opposingCount = 6) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, red],
    playerOne: { contender: hero, hand: [torque], resource: [red, red, red, red], deck: [red] },
    playerTwo: {
      contender: hero,
      hand: [red],
      resource: Array.from({ length: opposingCount }, () => red),
      deck: [red],
    },
  });
}
function settle(g: Spec) {
  for (let i = 0; i < 20 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  g.resolveTriggerTargets();
}
function choice(g: Spec, optionId: string) {
  const pending = g.state.pendingChoices[0];
  if (!pending) throw new Error("Missing Torque choice");
  g.run({ type: "resolveChoice", playerId: pending.playerId, choiceId: pending.id, optionId });
}
function enter(g: Spec) {
  g.playerOne.play(torque, g.playerTwo.at(red, "resource"));
  settle(g);
}
it.each([3, 4, 5])("does not trigger when the opponent has %i resources against four", (count) => {
  const g = fixture(count);
  enter(g);
  expect(g.playerOne.at(torque, "clash")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.zone === "resource" && c.controller === "player-two",
    ),
  ).toHaveLength(count);
});
it.each([6, 7])(
  "allows removal with %i opposing resources, counting the four engaged resources used to play Torque",
  (count) => {
    const g = fixture(count);
    const target = g.playerTwo.at(red, "resource");
    enter(g);
    expect(g.state.pendingChoices[0]?.playerId).toBe("player-one");
    choice(g, "yes");
    expect(g.zone(target)).toBe("oblivion");
    expect(
      Object.values(g.state.cards).filter(
        (c) => c.zone === "resource" && c.controller === "player-two",
      ),
    ).toHaveLength(count - 1);
    expect(
      Object.values(g.state.cards).filter(
        (c) => c.zone === "resource" && c.controller === "player-one",
      ),
    ).toHaveLength(4);
  },
);
it("may decline without removing any resource", () => {
  const g = fixture();
  enter(g);
  choice(g, "no");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.zone === "resource" && c.controller === "player-two",
    ),
  ).toHaveLength(6);
});
it.each(["friendly resource", "opposing hand", "Contender"])(
  "rejects a %s as the declared resource target without mutation",
  (kind) => {
    const g = fixture();
    const target =
      kind === "friendly resource"
        ? g.playerOne.at(red, "resource")
        : kind === "opposing hand"
          ? g.playerTwo.at(red, "hand")
          : g.playerTwo.at(hero, "contender");
    g.playerOne.play(torque);
    while (g.state.responseWindow && !g.state.pendingChoices.length)
      g.asPlayer(g.state.responseWindow.openFor).passRound();
    const pending = g.state.pendingChoices[0];
    if (pending.kind !== "target") throw new Error("Expected Enter declaration");
    const before = structuredClone(g.state);
    g.fail({
      type: "resolveChoice",
      playerId: pending.playerId,
      choiceId: pending.id,
      optionId: target.instanceId,
    });
    expect(g.state).toEqual(before);
  },
);
it("keeps the optional decision and bound target after saving", () => {
  const g = fixture();
  const target = g.playerTwo.at(red, "resource");
  enter(g);
  const saved = Spec.fromState(structuredClone(g.state));
  choice(saved, "yes");
  expect(saved.zone(target)).toBe("oblivion");
});
it("does not trigger just because Torque was already in play when a resource was deployed", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    activePlayer: "player-two",
    definitions: [hero, red],
    phase: { name: "expansion", step: "resource" },
    playerOne: { contender: hero, clash: [torque], resource: [red, red, red, red], deck: [red] },
    playerTwo: { contender: hero, resource: [red, red, red, red, red], hand: [red], deck: [red] },
  });
  g.playerTwo.deploy(red);
  expect(g.state.pendingChoices).toHaveLength(0);
});

it("rechecks the resource lead after an opposing Enter observer removes its resources", () => {
  const observer: AcClashCard = {
    id: "resource-lead-observer",
    name: "Observer",
    cardType: "clash",
    colors: [],
    cost: { total: 0 },
    attack: 0,
    defense: 10,
    abilities: [
      {
        kind: "triggered",
        text: "On any Clash entry, return my resources.",
        trigger: { event: "enterPlay" },
        observer: { controller: "opponent", cardTypes: ["clash"] },
        effects: [
          {
            type: "returnToHand",
            target: { type: "card", controller: "friendly", zones: ["resource"] },
          },
        ],
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, red, observer],
    playerOne: { contender: hero, hand: [torque], resource: [red, red, red, red], deck: [red] },
    playerTwo: {
      contender: hero,
      clash: [observer],
      resource: [red, red, red, red, red, red],
      deck: [red],
    },
  });
  enter(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.handCount()).toBe(6);
  expect(g.playerOne.at(torque, "clash")).toBeDefined();
});
it("allows playing without a target and declining the optional effect", () => {
  const g = fixture();
  g.playerOne.play(torque);
  settle(g);
  choice(g, "no");
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("can remove an engaged opposing resource", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, red],
    playerOne: { contender: hero, hand: [torque], resource: [red, red, red, red], deck: [red] },
    playerTwo: {
      contender: hero,
      resource: Array.from({ length: 6 }, () => ({ card: red, ready: false })),
      deck: [red],
    },
  });
  const target = g.playerTwo.at(red, "resource");
  enter(g);
  choice(g, "yes");
  expect(g.zone(target)).toBe("oblivion");
});
it("uses the entering controller's totals and opponent when player two plays Torque", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    activePlayer: "player-two",
    definitions: [hero, red],
    playerOne: { contender: hero, resource: [red, red, red, red, red, red], deck: [red] },
    playerTwo: { contender: hero, hand: [torque], resource: [red, red, red, red], deck: [red] },
  });
  const target = g.playerOne.at(red, "resource");
  g.playerTwo.play(torque, target);
  settle(g);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  choice(g, "yes");
  expect(g.zone(target)).toBe("oblivion");
  expect(g.state.cards[target.instanceId]?.owner).toBe("player-one");
});
it("can enter with no opposing resources and no target", () => {
  const g = fixture(0);
  g.playerOne.play(torque);
  settle(g);
  expect(g.playerOne.at(torque, "clash")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});
