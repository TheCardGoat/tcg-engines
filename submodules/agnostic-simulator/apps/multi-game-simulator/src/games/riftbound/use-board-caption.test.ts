import { expect, it } from "vitest";
import { RiftboundTestEngine, runeBoard } from "@tcg/riftbound-engine";
import { boardCaption } from "./use-board-caption";
import { projectRiftboundPractice } from "./practice-projection";
import { enteringSpell } from "./public-state-cues";

it("names an incoming spell only after it becomes public", () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-134-298"], board: runeBoard(2, ["body"]) },
  });
  const before = projectRiftboundPractice(game.state, "p2");
  const spell = game.state.players.p1.hand[0]!;
  expect(
    boardCaption(
      [{ sequence: 1, type: "played", card: spell, cardId: "ogn-134-298" }],
      before,
      before,
    ),
  ).toBeUndefined();
  game.playerOne.energy(2).play("ogn-134-298");
  const after = projectRiftboundPractice(game.state, "p2");
  expect(enteringSpell(before, after)?.id).toBe(spell);
  expect(boardCaption([], before, after)).toMatchObject({ card: "Mobilize", owner: "p1" });
  expect(enteringSpell(after, after)).toBeUndefined();
  expect(boardCaption([], after, after)).toBeUndefined();
});

it("keeps the public source, amount and lethal result together without double counting", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-219-298" }] },
    p2: { board: [{ cardId: "ogn-136-298" }] },
  });
  const before = projectRiftboundPractice(game.state);
  const card = game.id("p1", "ogn-219-298", "board");
  const source = game.id("p2", "ogn-136-298", "board");
  const after = structuredClone(before);
  delete after.cards[card];
  expect(
    boardCaption(
      [
        { sequence: 1, type: "combatDamage", card, amount: 2 },
        { sequence: 2, type: "killed", card, source },
        { sequence: 3, type: "combatDamage", card: source, amount: 1 },
      ],
      before,
      after,
    ),
  ).toMatchObject({
    origin: before.cardDefinitions["ogn-136-298"]!.name,
    card: before.cardDefinitions["ogn-219-298"]!.name,
    owner: "p2",
    detail: "2 damage · Killed",
    extra: 1,
  });
  expect(
    boardCaption([{ sequence: 4, type: "killed", card, source: "concealed" }], before, after)
      ?.origin,
  ).toBeUndefined();
});
