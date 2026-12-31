import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const kili = getCard("ac-ac4-001");
const filler = action({
  id: "power-filler",
  name: "Filler",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
});
const ally = clashCard({
  id: "power-ally",
  name: "Black Alpha",
  characterName: "Test",
  affiliation: "alpha",
  colors: ["black"],
  cost: { total: 0 },
  attack: 2,
  defense: 4,
});
const green = { ...ally, id: "power-green", name: "Green Alpha", colors: ["green" as const] };
const harbinger = {
  ...ally,
  id: "power-harbinger",
  name: "Black Harbinger",
  affiliation: "harbinger" as const,
};
function settle(g: Spec) {
  for (let n = 0; n < 40 && g.state.responseWindow && !g.state.pendingChoices.length; n++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
  settle(g);
}
function drain(g: Spec, accept = true) {
  for (let n = 0; n < 30; n++) {
    settle(g);
    const c = g.state.pendingChoices[0];
    if (!c) return;
    if (c.kind === "modal" && c.triggerOrder)
      g.run({
        type: "resolveChoice",
        playerId: c.playerId,
        choiceId: c.id,
        orderedIds: c.triggerOrder.batch.map((t) => t.id),
      });
    else if (c.kind === "option") answer(g, accept ? "yes" : "no");
    else throw Error(`Unexpected ${c.kind}`);
  }
  throw Error("Did not settle");
}
it.each([24, 25, 26])(
  "Kilimanjaro offers its attack draw only at health 25 or below (%s)",
  (health) => {
    const g = Spec.fromFixture({
      definitions: [filler, ally],
      playerOne: { contender: kili, health, hand: [filler], deck: [ally, filler] },
    });
    g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
    settle(g);
    if (health <= 25) {
      expect(g.state.pendingChoices[0]).toMatchObject({ kind: "option" });
      answer(g, "yes");
      expect(g.state.pendingChoices[0]).toHaveProperty("discard");
      const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
      answer(saved, saved.playerOne.at(ally, "hand").instanceId);
      expect(saved.playerOne.atk(saved.playerOne.contender())).toBe(2);
      expect(saved.playerOne.zone(ally)).toBe("oblivion");
      expect(saved.playerOne.handCount()).toBe(1);
      saved.clashToDamage();
      expect(saved.playerOne.atk(saved.playerOne.contender())).toBe(1);
    } else {
      expect(g.state.pendingChoices).toHaveLength(0);
      expect(g.playerOne.handCount()).toBe(1);
      expect(g.playerOne.zone(ally)).toBe("deck");
    }
  },
);
it("Kilimanjaro can decline drawing without discarding or increasing its attack", () => {
  const g = Spec.fromFixture({
    definitions: [filler],
    playerOne: { contender: kili, hand: [filler] },
  });
  const deck = [...g.state.deckOrder["player-one"]];
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  settle(g);
  answer(g, "no");
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.state.deckOrder["player-one"]).toEqual(deck);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(1);
});
it.each([ally, filler])(
  "Kilimanjaro automatically discards a sole drawn $name and checks its type",
  (drawn) => {
    const g = Spec.fromFixture({
      definitions: [ally, filler],
      playerOne: { contender: kili, deck: [drawn, filler] },
    });
    const id = g.state.deckOrder["player-one"][0];
    g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
    settle(g);
    answer(g, "yes");
    expect(g.state.cards[id].zone).toBe("oblivion");
    expect(g.playerOne.handCount()).toBe(0);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.atk(g.playerOne.contender())).toBe(drawn.cardType === "clash" ? 2 : 1);
  },
);
it("another Clash card attacking does not trigger Kilimanjaro's draw", () => {
  const g = Spec.fromFixture({
    definitions: [ally],
    playerOne: { contender: kili, clash: [ally] },
  });
  g.playerOne.attack(ally, g.playerTwo.contender());
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.handCount()).toBe(0);
});
it.each([9, 10, 14, 15, 19, 20])(
  "Kilimanjaro checks each Magnitude boundary independently at turn start (%s)",
  (magnitude) => {
    const g = Spec.fromFixture({
      activePlayer: "player-two",
      definitions: [ally, green, harbinger, filler],
      playerOne: {
        contender: kili,
        health: 15,
        clash: [ally, green, harbinger],
        oblivion: Array.from({ length: magnitude }, () => filler),
      },
      playerTwo: { clash: [ally] },
    });
    g.playerTwo.endTurn();
    drain(g);
    expect(g.playerOne.health()).toBe(magnitude >= 10 ? 16 : 15);
    expect(g.playerOne.handCount()).toBe(magnitude >= 15 ? 2 : 1);
    expect(g.playerOne.atk(ally)).toBe(magnitude >= 20 ? 3 : 2);
    expect(g.playerOne.dfn(ally)).toBe(magnitude >= 20 ? 5 : 4);
    expect(g.playerOne.atk(green)).toBe(2);
    expect(g.playerOne.atk(harbinger)).toBe(2);
    expect(g.playerTwo.atk(ally)).toBe(2);
    g.playerOne.turn("skip");
    g.playerOne.endTurn();
    drain(g, false);
    expect(g.playerOne.atk(ally)).toBe(2);
    expect(g.playerOne.dfn(ally)).toBe(4);
  },
);
it("health 16 prevents all Magnitude triggers even with twenty cards", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [ally, filler],
    playerOne: {
      contender: kili,
      health: 16,
      clash: [ally],
      oblivion: Array.from({ length: 20 }, () => filler),
    },
  });
  g.playerTwo.endTurn();
  drain(g);
  expect(g.playerOne.health()).toBe(16);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.atk(ally)).toBe(2);
});
it.each(["yes", "no"])(
  "already-triggered Magnitude abilities survive healing to 16 and JSON, with draw %s",
  (choice) => {
    const g = Spec.fromFixture({
      activePlayer: "player-two",
      definitions: [ally, filler],
      playerOne: {
        contender: kili,
        health: 15,
        clash: [ally],
        oblivion: Array.from({ length: 20 }, () => filler),
      },
    });
    g.playerTwo.endTurn();
    const c = g.state.pendingChoices[0];
    if (c.kind !== "modal" || !c.triggerOrder) throw Error("Expected trigger order");
    g.run({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      orderedIds: c.triggerOrder.batch.map((t) => t.id),
    });
    expect(g.playerOne.health()).toBe(16);
    expect(g.state.pendingChoices[0]).toMatchObject({ kind: "option" });
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    answer(saved, choice);
    drain(saved);
    expect(saved.playerOne.atk(ally)).toBe(3);
    expect(saved.playerOne.handCount()).toBe(choice === "yes" ? 2 : 1);
  },
);
it("Kilimanjaro's Magnitude abilities do not trigger at the opponent's turn start", () => {
  const g = Spec.fromFixture({
    definitions: [ally, filler],
    playerOne: {
      contender: kili,
      health: 15,
      clash: [ally],
      oblivion: Array.from({ length: 20 }, () => filler),
    },
  });
  g.playerOne.endTurn();
  drain(g);
  expect(g.playerOne.health()).toBe(15);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.playerOne.atk(ally)).toBe(2);
});
