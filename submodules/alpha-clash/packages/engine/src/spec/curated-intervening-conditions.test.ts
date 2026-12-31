import { expect, it } from "vite-plus/test";
import { clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";

const haven = getCard("ac-ac1-055");
const cao = getCard("ac-ac3-061");
const weapon = getCard("ac-ac1-053");
const earth = clashCard({
  id: "curated-if-earth",
  name: "Earth ally",
  affiliation: "alpha",
  planet: "Earth",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
});
const removeAlly = clashCard({
  id: "curated-if-remove-ally",
  name: "Ally remover",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
  abilities: [
    {
      kind: "triggered",
      text: "Return the Earth ally",
      trigger: { event: "enterPlay" },
      observer: { controller: "friendly", nameIncludes: "Haven" },
      effects: [
        {
          type: "returnToHand",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["clash"],
            nameIncludes: "Earth ally",
          },
        },
      ],
    },
  ],
});
const removeWeapon = clashCard({
  id: "curated-if-remove-weapon",
  name: "Weapon remover",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
  abilities: [
    {
      kind: "triggered",
      text: "Return the Weapon",
      trigger: { event: "becomesEngaged" },
      observer: { controller: "friendly", nameIncludes: "Cao Ling" },
      effects: [
        {
          type: "returnToHand",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["clash"],
            cardTypes: ["accessory"],
          },
        },
      ],
    },
  ],
});
function settle(g: Spec) {
  for (let i = 0; i < 30 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function resolveFirst(g: Spec, label: string) {
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "modal" || !choice.triggerOrder)
    throw new Error("Expected simultaneous trigger order");
  const option = choice.options.find((entry) => entry.label.includes(label));
  if (!option) throw new Error(`Missing ${label}: ${JSON.stringify(choice.options)}`);
  g.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: option.id,
  });
}

it("Haven rechecks its other-Earth condition after an earlier trigger removes the ally (603.4)", () => {
  const g = Spec.fromFixture({
    definitions: [earth, removeAlly],
    playerOne: {
      hand: [haven],
      clash: [earth, removeAlly],
      resource: [haven],
      deck: [weapon],
    },
  });
  g.playerOne.play(haven);
  settle(g);
  resolveFirst(g, "Return the Earth ally");
  g.resolveTriggerOrder();
  settle(g);
  expect(g.playerOne.zone(earth)).toBe("hand");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.deckOrder["player-one"]).toHaveLength(1);
});

it.each(["yes", "no"])(
  "Haven still offers its optional draw when another Earth remains: %s",
  (answer) => {
    const g = Spec.fromFixture({
      definitions: [earth],
      playerOne: {
        hand: [haven],
        clash: [earth],
        resource: [haven],
        deck: [weapon],
      },
    });
    g.playerOne.play(haven);
    settle(g);
    const choice = g.state.pendingChoices[0]!;
    expect(choice.kind).toBe("option");
    g.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: answer,
    });
    expect(g.state.deckOrder["player-one"]).toHaveLength(answer === "yes" ? 0 : 1);
  },
);

it("Cao Ling rechecks its attached-Weapon condition after an earlier engagement trigger (603.4)", () => {
  const g = Spec.fromFixture({
    definitions: [removeWeapon],
    playerOne: {
      clash: [cao, removeWeapon],
      accessory: [weapon],
      resource: [weapon],
    },
  });
  const host = g.playerOne.at(cao, "clash");
  const base = g.atk(host);
  g.playerOne.attach(weapon, host);
  g.playerOne.attack(host, g.playerTwo.contender());
  resolveFirst(g, "Return the Weapon");
  g.resolveTriggerOrder();
  expect(g.playerOne.at(weapon, "hand").zone).toBe("hand");
  expect(g.atk(host)).toBe(base);
});

it("Cao Ling gains the engagement bonus when its Weapon remains attached", () => {
  const g = Spec.fromFixture({
    playerOne: {
      clash: [cao],
      accessory: [weapon],
      resource: [weapon],
    },
  });
  const host = g.playerOne.at(cao, "clash");
  g.playerOne.attach(weapon, host);
  const base = g.atk(host);
  g.playerOne.attack(host, g.playerTwo.contender());
  g.resolveTriggerOrder();
  expect(g.atk(host)).toBe(base + 1);
});

it("Haven does not count itself as its required other Earth Clash", () => {
  const g = Spec.fromFixture({ playerOne: { hand: [haven], resource: [haven], deck: [weapon] } });
  g.playerOne.play(haven);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.deckOrder["player-one"]).toHaveLength(1);
});

it("Cao Ling without a Weapon does not receive an engagement bonus", () => {
  const g = Spec.fromFixture({ playerOne: { clash: [cao] } });
  const host = g.playerOne.at(cao, "clash");
  const base = g.atk(host);
  g.playerOne.attack(host, g.playerTwo.contender());
  g.resolveTriggerOrder();
  expect(g.atk(host)).toBe(base);
});

it("Cao Ling's engagement bonus expires at end of turn while its Weapon bonus remains", () => {
  const g = Spec.fromFixture({
    playerOne: { clash: [cao], accessory: [weapon], resource: [weapon] },
  });
  const host = g.playerOne.at(cao, "clash");
  g.playerOne.attach(weapon, host);
  const base = g.atk(host);
  g.playerOne.attack(host, g.playerTwo.contender());
  g.resolveTriggerOrder();
  expect(g.atk(host)).toBe(base + 1);
  g.playerTwo.passRound();
  g.clashToDamage();
  g.playerOne.endTurn();
  expect(g.atk(host)).toBe(base);
});
