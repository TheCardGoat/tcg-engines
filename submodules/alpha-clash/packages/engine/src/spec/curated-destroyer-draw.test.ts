import { expect, it } from "vite-plus/test";
import { action, clashCard, contender, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";

const resource = action({
  id: "destroyer-resource",
  name: "Resource",
  colors: ["black", "blue", "red", "white", "green"],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
});
const front = contender({
  id: "destroyer-front",
  name: "Front",
  colors: [],
  affiliation: "alpha",
  health: 30,
  attack: 1,
  defense: 0,
  symbols: [],
  otherFaceId: "destroyer-back",
});
const back = contender({
  ...front,
  affiliation: "alpha",
  id: "destroyer-back",
  name: "Back",
  symbols: ["destroyer"],
  otherFaceId: front.id,
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
for (const card of [getCard("ac-ac6-169"), getCard("ac-ac6-172")]) {
  it.each(["yes", "no"])(`${card.name} offers an optional Destroyer draw: %s`, (answer) => {
    const g = Spec.fromFixture({
      definitions: [resource, front, back],
      playerOne: {
        contender: back,
        hand: [card],
        resource: Array(5).fill(resource),
        deck: [resource],
      },
    });
    g.playerOne.play(card);
    settle(g);
    const choice = g.state.pendingChoices[0]!;
    expect(choice).toMatchObject({ kind: "option", playerId: "player-one" });
    g.run({ type: "resolveChoice", playerId: "player-one", choiceId: choice.id, optionId: answer });
    expect(g.playerOne.handCount()).toBe(answer === "yes" ? 1 : 0);
  });
  it(`${card.name} does not trigger if the Contender becomes a Destroyer only after entry (603.4)`, () => {
    const flipper = clashCard({
      id: "destroyer-flipper",
      name: "Flipper",
      affiliation: "alpha",
      colors: [],
      cost: { total: 0 },
      attack: 1,
      defense: 8,
      abilities: [
        {
          kind: "triggered",
          text: "Flip the Contender",
          trigger: { event: "enterPlay" },
          observer: { controller: "friendly", nameIncludes: card.name },
          effects: [{ type: "flipContender", controller: "friendly" }],
        },
      ],
    });
    const g = Spec.fromFixture({
      definitions: [resource, front, back, flipper],
      playerOne: {
        contender: front,
        hand: [card],
        clash: [flipper],
        resource: Array(5).fill(resource),
        deck: [resource],
      },
    });
    g.playerOne.play(card);
    settle(g);
    // A valid entry queues only the flipping observer, so no ordering or draw choice is needed.
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.contender().definitionId).toBe(back.id);
    expect(g.playerOne.handCount()).toBe(0);
    expect(g.state.deckOrder["player-one"]).toHaveLength(1);
  });
  it(`${card.name}'s Bound keyword prevents a second copy in the Resource Zone`, () => {
    const g = Spec.fromFixture({
      phase: { name: "expansion", step: "resource" },
      playerOne: { resource: [card], hand: [card] },
    });
    const before = structuredClone(g.state);
    expect(g.playerOne.deployFail(card)).toContain("Bound");
    expect(g.state).toEqual(before);
  });
  it(`${card.name} rechecks Destroyer after an earlier trigger flips the Contender away`, () => {
    const flipper = clashCard({
      id: "destroyer-away",
      name: "Flipper",
      affiliation: "alpha",
      colors: [],
      cost: { total: 0 },
      attack: 1,
      defense: 8,
      abilities: [
        {
          kind: "triggered",
          text: "Flip the Contender",
          trigger: { event: "enterPlay" },
          observer: { controller: "friendly", nameIncludes: card.name },
          effects: [{ type: "flipContender", controller: "friendly" }],
        },
      ],
    });
    const g = Spec.fromFixture({
      definitions: [resource, front, back, flipper],
      playerOne: {
        contender: back,
        hand: [card],
        clash: [flipper],
        resource: Array(5).fill(resource),
        deck: [resource],
      },
    });
    g.playerOne.play(card);
    settle(g);
    const choice = g.state.pendingChoices[0];
    if (choice?.kind !== "modal" || !choice.triggerOrder) throw new Error("Expected trigger order");
    const option = choice.options.find((o) => o.label.includes("Flip the Contender"));
    if (!option) throw new Error("Missing flipping observer");
    g.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: option.id,
    });
    expect(g.playerOne.contender().definitionId).toBe(front.id);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.handCount()).toBe(0);
  });
}
