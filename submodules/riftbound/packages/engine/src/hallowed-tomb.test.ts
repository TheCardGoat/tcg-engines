import { describe, expect, it } from "vitest";
import { type Action, applyAction, RiftboundTestEngine } from "./index.ts";

// Origins FAQ: copies match the exact full name, not the Champion tag.
// Core 103.3.a.3 and 108.3.c.1 preserve that rule and require an empty zone.
const rebel = "ogn-202-298";
const alternate = "ogn-202a-298";
const demolitionist = "ogn-030-298";
function setup(playChampion = true) {
  const game = new RiftboundTestEngine(
    {
      p1: {
        champion: rebel,
        trash: [rebel, alternate, demolitionist],
        board: [
          ...Array.from({ length: 8 }, () => ({ cardId: "ogn-126-298" })),
          { cardId: "ogn-166-298" },
          { cardId: "ogn-219-298", location: "battlefield:0" },
        ],
      },
      p2: { trash: [rebel] },
    },
    ["ogn-281-298", "ogn-297-298"],
  );
  const chosen = game.state.players.p1.chosenChampion!;
  if (playChampion) {
    game.energy("p1", 5);
    game.power("p1", "ogn-166-298");
    game.act("p1", { type: "play", card: chosen });
  }
  game.act("p1", { type: "endTurn" });
  game.act("p2", { type: "endTurn" });
  return { game, chosen };
}

describe("Hallowed Tomb's Chosen Champion", () => {
  it.each([rebel, alternate])(
    "returns copy %s while the designated instance stays on the board",
    (printing) => {
      const { game, chosen } = setup();
      const copy = game.id("p1", printing, "trash");
      expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
      const snapshot = JSON.parse(JSON.stringify(game.state));
      const action: Action = { type: "chooseTargets", targets: [[copy]] };
      const restored = applyAction(snapshot, "p1", action);
      game.act("p1", action);
      expect(JSON.parse(JSON.stringify(restored))).toEqual(
        JSON.parse(JSON.stringify({ ok: true, state: game.state })),
      );
      game.resolveChain();
      expect(game.state.cards[copy].zone).toBe("champion");
      expect(game.state.cards[chosen].zone).toBe("board");
      expect(game.state.players.p1.chosenChampion).toBe(chosen);
      // The returned copy is playable from the Champion Zone just like the original.
      game.energy("p1", 5);
      game.power("p1", "ogn-166-298");
      game.act("p1", { type: "play", card: copy });
      expect(game.state.cards[copy].zone).toBe("board");
    },
  );

  it("rejects a different Jinx subtitle, an opponent's copy, and multiple copies atomically", () => {
    const { game } = setup();
    const before = game.state;
    for (const targets of [
      [[game.id("p1", demolitionist, "trash")]],
      [[game.id("p2", rebel, "trash")]],
      [[game.id("p1", rebel, "trash"), game.id("p1", alternate, "trash")]],
    ]) {
      expect(game.attempt("p1", { type: "chooseTargets", targets }).ok).toBe(false);
      expect(game.state).toEqual(before);
    }
    const copy = game.id("p1", rebel, "trash");
    game.act("p1", { type: "chooseTargets", targets: [[copy]] });
    game.resolveChain();
    expect(game.state.cards[copy].zone).toBe("champion");
    expect(game.state.cards[game.id("p1", demolitionist)].zone).toBe("trash");
  });

  it("does not return a copy when the Champion Zone is occupied", () => {
    const { game, chosen } = setup(false);
    const copy = game.id("p1", rebel, "trash");
    game.act("p1", { type: "chooseTargets", targets: [[copy]] });
    game.resolveChain();
    expect(game.state.cards[chosen].zone).toBe("champion");
    expect(game.state.cards[copy].zone).toBe("trash");
  });

  it("allows declining the optional return", () => {
    const { game } = setup();
    const copy = game.id("p1", rebel, "trash");
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    game.resolveChain();
    expect(game.state.cards[copy].zone).toBe("trash");
    expect(Object.values(game.state.cards).filter((card) => card.zone === "champion")).toHaveLength(
      0,
    );
  });
});
