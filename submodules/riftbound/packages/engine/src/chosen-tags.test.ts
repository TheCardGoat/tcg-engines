import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, tags, applyAction, suggestedActions, projectGame } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const list = "unl-138-219",
  ivern = "unl-177-219",
  cat = "ogn-135-298",
  dog = "sfd-067-221",
  poro = "ogn-013-298",
  bird = "ogn-216-298",
  recall = "sfd-135-221",
  retreat = "ogn-104-298";
const rune = "ogn-166-298";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => Array.from({ length: 20 }, () => ({ cardId: rune }));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, hand: p1.hand ?? [list, ivern], board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function play(game: RiftboundTestEngine, cardId: string, chosenTag: string) {
  const id = game.id("p1", cardId, "hand");
  game.playerOne.energy(cardId === ivern ? 6 : 1);
  game.playerOne.play(id, { chosenTag });
  game.settle({ triggerOrder: "listed" });
  return id;
}
function activate(game: RiftboundTestEngine, id: string, target: string) {
  game.playerOne.activate(id, 0, { targets: [[target]] });
  game.settle({ triggerOrder: "listed" });
}
describe("As-play tag choices", () => {
  it.each(["Bird", "Cat", "Dog", "Poro"])(
    "Ivern gains %s before its play is recorded",
    (chosenTag) => {
      const game = setup(),
        id = play(game, ivern, chosenTag);
      expect(tags(game.state, game.card(id))).toEqual(
        expect.arrayContaining(["Ivern", "Ionia", chosenTag]),
      );
      expect(game.playerOne.state.playedTags).toContain(chosenTag);
      expect(game.card(id).chosenTag).toBe(chosenTag);
      expect(projectGame(game.state).cards.find((card) => card.id === id)?.chosenTag).toBe(
        chosenTag,
      );
    },
  );
  it.each([undefined, "Demacia", "not-a-tag"])("rejects invalid Ivern choice %s", (chosenTag) => {
    const game = setup(),
      id = game.id("p1", ivern, "hand");
    game.playerOne.energy(6);
    game.playerOne.expectFailure({ type: "play", card: id, chosenTag });
    expect(game.card(id).zone).toBe("hand");
  });
  it.each(["Cat", "Miss Fortune", "Demacia"])(
    "The List can name existing %s without gaining it",
    (chosenTag) => {
      const game = setup(),
        id = play(game, list, chosenTag);
      expect(game.card(id).chosenTag).toBe(chosenTag);
      expect(tags(game.state, game.card(id))).not.toContain(chosenTag);
    },
  );
  it("The List publishes a named tag to both players even when neither deck contains it", () => {
    const game = setup({ hand: [list], deck: [cat] }, { deck: [dog] });
    const id = play(game, list, "Miss Fortune");
    for (const viewer of ["p1", "p2"] as const) {
      const visible = projectGame(game.state, viewer).cards.find((card) => card.id === id);
      expect(visible?.chosenTag).toBe("Miss Fortune");
    }
  });
  it("rejects a nonexistent tag and an unsolicited tag choice", () => {
    const game = setup({ hand: [list, cat] });
    game.playerOne.energy(4);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", list, "hand"),
      chosenTag: "Imaginary Tag",
    });
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", cat, "hand"),
      chosenTag: "Cat",
    });
  });
  it("The List weakens a matching enemy and cannot target a different tag", () => {
    const game = setup({}, { board: [{ cardId: cat }, { cardId: dog }] }),
      id = play(game, list, "Cat"),
      target = game.id("p2", cat, "board"),
      wrong = game.id("p2", dog, "board");
    const before = game.might(target);
    game.playerOne.expectFailure({ type: "activate", card: id, ability: 0, targets: [[wrong]] });
    activate(game, id, target);
    expect(game.might(target)).toBe(Math.max(0, before - 2));
    expect(game.card(id).ready).toBe(false);
  });
  it("can target friendly Ivern using its gained tag", () => {
    const game = setup(),
      self = play(game, ivern, "Cat"),
      gear = play(game, list, "Cat");
    activate(game, gear, self);
    expect(game.might(self)).toBe(4);
  });
  it("separate copies retain independent named tags", () => {
    const game = setup({ hand: [list, list], board: [{ cardId: cat }, { cardId: dog }] }),
      first = play(game, list, "Cat"),
      second = play(game, list, "Dog"),
      target = game.id("p1", dog, "board");
    game.playerOne.expectFailure({
      type: "activate",
      card: first,
      ability: 0,
      targets: [[target]],
    });
    activate(game, second, target);
  });
  it("requires a fresh choice after The List returns to hand", () => {
    const game = setup({ hand: [list, recall], board: [{ cardId: cat }, { cardId: dog }] }),
      id = play(game, list, "Cat");
    game.playerOne.energy(2);
    game.playerOne.play(game.id("p1", recall, "hand"), { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).chosenTag).toBeUndefined();
    play(game, list, "Dog");
    game.playerOne.expectFailure({
      type: "activate",
      card: id,
      ability: 0,
      targets: [[game.id("p1", cat, "board")]],
    });
  });
  it("clears Ivern's gained tag after leaving the board", () => {
    const game = setup({ hand: [ivern, retreat] }),
      id = play(game, ivern, "Cat");
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", retreat, "hand"), { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(tags(game.state, game.card(id))).not.toContain("Cat");
    play(game, ivern, "Dog");
    expect(tags(game.state, game.card(id))).toContain("Dog");
    expect(tags(game.state, game.card(id))).not.toContain("Cat");
  });
  it("The List can reduce Might to zero, and its modifier expires at turn end", () => {
    const game = setup({ board: [{ cardId: bird }] }),
      target = game.id("p1", bird, "board"),
      id = play(game, list, "Bird");
    activate(game, id, target);
    expect(game.might(target)).toBe(0);
    expect(game.card(target).zone).toBe("board");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed", showdown: true });
    expect(game.might(target)).toBe(1);
  });
  it("suggests each Ivern tag and accepts serialized continuation", () => {
    const game = setup({ hand: [ivern] });
    game.playerOne.energy(6);
    const actions = [...suggestedActions(game.state, "p1")].filter((a) => a.type === "play");
    expect(new Set(actions.map((a) => a.chosenTag))).toEqual(
      new Set(["Bird", "Cat", "Dog", "Poro"]),
    );
    const action = actions.find((a) => a.chosenTag === "Cat")!;
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
  });
});
describe("Ivern's tag collection scoring", () => {
  function collection(includePoro = true) {
    return setup({
      hand: [ivern],
      board: [{ cardId: cat }, { cardId: dog }, ...(includePoro ? [{ cardId: poro }] : [])],
    });
  }
  it("scores on conquer with its own chosen tag completing the collection across locations", () => {
    const game = collection(),
      id = play(game, ivern, "Bird");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed", showdown: true });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed", showdown: true });
    game.playerOne.move([id], "battlefield:0");
    game.settle({ triggerOrder: "listed", showdown: true });
    expect(game.playerOne.state.points).toBe(2);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed", showdown: true });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed", showdown: true });
    expect(game.playerOne.state.points).toBe(4);
  });
  it("checks its collection on resolution after a response removes a needed tag", () => {
    const game = setup({
        hand: [ivern, retreat],
        board: [{ cardId: cat }, { cardId: dog }, { cardId: poro }],
      }),
      id = play(game, ivern, "Bird");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed", showdown: true });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed", showdown: true });
    game.playerOne.move([id], "battlefield:0");
    for (let i = 0; i < 10 && !game.state.chain.length; i++) game.pass();
    expect(game.state.chain).toHaveLength(1);
    if (game.state.priority !== "p1") game.pass();
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", retreat, "hand"), {
      targets: [[game.id("p1", poro, "board")]],
    });
    game.settle({ triggerOrder: "listed", showdown: true });
    expect(game.playerOne.state.points).toBe(1);
  });
  it("does not award an extra point when a tag is missing", () => {
    const game = collection(false),
      id = play(game, ivern, "Bird");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed", showdown: true });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed", showdown: true });
    game.playerOne.move([id], "battlefield:0");
    game.settle({ triggerOrder: "listed", showdown: true });
    expect(game.playerOne.state.points).toBe(1);
  });
});
