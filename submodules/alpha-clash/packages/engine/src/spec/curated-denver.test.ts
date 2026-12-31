import { expect, it } from "vite-plus/test";
import { clashCard, clashground, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";

const denver = getCard("ac-ac1-001");
const black = getCard("ac-ac1-019");
const hunter = clashCard({
  id: "denver-hunter",
  name: "Hunter",
  affiliation: "alpha-hunter",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
});
const rogue = clashCard({ ...hunter, id: "denver-rogue", name: "Rogue", affiliation: "rogue" });
const alpha = clashCard({ ...hunter, id: "denver-alpha", name: "Alpha", affiliation: "alpha" });
const replacement = clashground({
  id: "denver-replacement",
  name: "Replacement",
  colors: [],
  cost: { total: 0 },
  abilities: [],
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, optionId: string) {
  const choice = g.state.pendingChoices[0]!;
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
}

it("Denver buffs both players' Hunter and Rogue Clash cards and stops when replaced", () => {
  const g = Spec.fromFixture({
    definitions: [hunter, rogue, alpha, replacement],
    playerOne: { hand: [denver], resource: [black], clash: [hunter, rogue, alpha] },
    playerTwo: { hand: [replacement], clash: [hunter, rogue, alpha] },
  });
  g.playerOne.play(denver);
  settle(g);
  answer(g, "no");
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.state.deckOrder["player-one"]).toHaveLength(8);
  for (const player of [g.playerOne, g.playerTwo]) {
    expect(g.atk(player.at(hunter, "clash"))).toBe(2);
    expect(g.atk(player.at(rogue, "clash"))).toBe(2);
    expect(g.atk(player.at(alpha, "clash"))).toBe(1);
    expect(g.dfn(player.at(hunter, "clash"))).toBe(8);
  }
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  g.playerTwo.play(replacement);
  settle(g);
  expect(g.playerOne.zone(denver)).toBe("oblivion");
  for (const player of [g.playerOne, g.playerTwo]) {
    expect(g.atk(player.at(hunter, "clash"))).toBe(1);
    expect(g.atk(player.at(rogue, "clash"))).toBe(1);
  }
});

it("Denver draws exactly two before allowing a discard from the whole hand", () => {
  const g = Spec.fromFixture({
    definitions: [hunter, rogue, alpha],
    playerOne: { hand: [denver, alpha], deck: [hunter, rogue, black], resource: [black] },
  });
  const original = g.playerOne.at(alpha, "hand");
  g.playerOne.play(denver);
  settle(g);
  expect(g.playerOne.handCount()).toBe(1);
  answer(g, "yes");
  expect(g.playerOne.handCount()).toBe(3);
  const choice = g.state.pendingChoices[0]!;
  expect(choice.kind).toBe("target");
  if (choice.kind !== "target") throw new Error("Expected discard");
  expect(choice.candidates).toEqual(
    expect.arrayContaining([
      original.instanceId,
      g.playerOne.at(hunter, "hand").instanceId,
      g.playerOne.at(rogue, "hand").instanceId,
    ]),
  );
  answer(g, original.instanceId);
  expect(g.zone(original)).toBe("oblivion");
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.state.deckOrder["player-one"]).toHaveLength(1);
});
