import { expect, it } from "vite-plus/test";
import { getCard, action, clashCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";

const body = clashCard({
  id: "curated-body",
  name: "Body",
  affiliation: "alpha",
  colors: [],
  cost: { total: 1 },
  attack: 1,
  defense: 8,
});
const bounce = action({
  id: "curated-bounce",
  name: "Bounce",
  colors: [],
  cost: { total: 0 },
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
});
const black = getCard("ac-ac1-019");

function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}

it("Bombardment does not diminish or offer a count when its sole target has left play", () => {
  const bomb = getCard("ac-ac6-033");
  const g = Spec.fromFixture({
    definitions: [body, bounce],
    playerOne: { hand: [bomb], resource: [black], deck: [body, body, body] },
    playerTwo: { hand: [bounce], clash: [body] },
  });
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.play(bomb, target);
  g.playerTwo.respond(bounce, target);
  settle(g);
  expect(g.playerTwo.zone(body)).toBe("hand");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.deckOrder["player-one"]).toHaveLength(3);
  expect(g.playerOne.zone(bomb)).toBe("oblivion");
});

it("Restoration cancels its optional revival when its buff target leaves in response", () => {
  const restoration = getCard("ac-ac2-006");
  const g = Spec.fromFixture({
    definitions: [body, bounce],
    playerOne: {
      contender: getCard("ac-ac2-001"),
      hand: [restoration],
      resource: [black],
      clash: [body],
    },
    playerTwo: { hand: [bounce], oblivion: [body] },
  });
  const target = g.playerOne.at(body, "clash");
  g.playerOne.attack(target, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  g.playerOne.play(restoration, target);
  g.playerTwo.respond(bounce, target);
  settle(g);
  expect(g.playerOne.zone(body)).toBe("hand");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.zone(body)).toBe("oblivion");
  expect(g.playerOne.zone(restoration)).toBe("oblivion");
});

it("the harness retains a committed batch deck order and can continue from it", () => {
  const foretell = action({
    id: "curated-foretell",
    name: "Foretell",
    subtype: "basic",
    colors: [],
    cost: { total: 0 },
    effects: [
      { type: "foretell", amount: 2, then: [{ type: "draw", controller: "friendly", amount: 1 }] },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [body, foretell],
    playerOne: { hand: [foretell], deck: [body, black, body] },
  });
  const [first, second] = g.state.deckOrder["player-one"];
  g.playerOne.play(foretell);
  settle(g);
  const choice = g.state.pendingChoices[0]!;
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      deckOrder: { top: [second] },
    }),
  ).toContain("each permitted card once");
  expect(g.state).toEqual(before);
  g.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    deckOrder: { top: [second], bottom: [first] },
  });
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.cards[second].zone).toBe("hand");
  expect(g.state.deckOrder["player-one"].at(-1)).toBe(first);
  expect(g.playerOne.zone(foretell)).toBe("oblivion");
});
