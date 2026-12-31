import { describe, expect, it } from "vitest";

import { applyAction, projectGame, hasSuggestedAction } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
import {
  lullaby,
  unit,
  rearguard,
  discipline,
  retreat,
  windwall,
  reversal,
  runes,
  setup,
  settle,
  start,
  cast,
  end,
} from "../testing/unleashed-prohibitions.ts";

describe("Lilting Lullaby", () => {
  function locked(extra: string[] = [], board: PlayerFixture["board"] = []) {
    const game = setup(
      { hand: [discipline, ...extra], board: [{ cardId: unit }, ...board] },
      { hand: [lullaby] },
    );
    const target = game.id("p1", unit, "board");
    start(game, discipline, [[target]]);
    const spell = game.id("p1", discipline, "chain");
    cast(game, lullaby, [[spell]], "p2");
    return { game, target, spell };
  }
  it("counters the spell and prevents only its controller from playing spells", () => {
    const { game, target, spell } = locked([retreat]);
    expect(game.state.cards[spell].zone).toBe("trash");
    expect(game.state.players.p1).toMatchObject({ cannotPlaySpells: true });
    expect(game.state.players.p2.cannotPlaySpells).not.toBe(true);
    game.energy("p1", 1);
    const action = {
      type: "play" as const,
      card: game.id("p1", retreat, "hand"),
      targets: [[target]],
    };
    game.playerOne.expectFailure(action);
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(false);
    expect(
      hasSuggestedAction(game.state, "p1", (a) => a.type === "play" && a.card === action.card),
    ).toBe(false);
    expect(projectGame(game.state, "p2").players.p1.cannotPlaySpells).toBe(true);
  });
  it("permits units, gear, abilities, and ordinary movement", () => {
    const { game, target } = locked([rearguard, "ogn-032-298"], [{ cardId: "ogs-014-024" }]);
    const resourceUnit = game.id("p1", "ogs-014-024", "board");
    cast(game, rearguard);
    cast(game, "ogn-032-298");
    game.playerOne.activate(resourceUnit, 0);
    expect(game.state.players.p1.spellEnergy).toBe(2);
    game.playerOne.move([target], "battlefield:0");
    expect(game.state.cards[target].location).toBe("battlefield:0");
  });
  it("does not counter a spell that was already on the chain below the chosen one", () => {
    const game = setup(
      { hand: [discipline, retreat], board: [{ cardId: unit }] },
      { hand: [lullaby] },
    );
    const target = game.id("p1", unit, "board");
    start(game, discipline, [[target]]);
    start(game, retreat, [[target]]);
    cast(game, lullaby, [[game.id("p1", retreat, "chain")]], "p2");
    expect(game.state.players.p1.cannotPlaySpells).toBe(true);
    expect(game.state.players.p1.cardsDrawnThisTurn).toBe(1);
    expect(game.state.cards[target].zone).toBe("board");
  });
  it("expires at the end of the current turn", () => {
    const { game, target } = locked([retreat]);
    end(game);
    end(game);
    expect(game.state.players.p1.cannotPlaySpells).toBe(false);
    cast(game, retreat, [[target]]);
    expect(game.state.cards[target].zone).toBe("hand");
  });
  it("allows self-targeting and locks the player whose spell was countered", () => {
    const game = setup({ hand: [discipline, lullaby], board: [{ cardId: unit }] });
    start(game, discipline, [[game.id("p1", unit, "board")]]);
    cast(game, lullaby, [[game.id("p1", discipline, "chain")]]);
    expect(game.state.players.p1.cannotPlaySpells).toBe(true);
    expect(game.state.players.p2.cannotPlaySpells).not.toBe(true);
  });
  it("uses the targeted spell's controller at resolution, after a control change", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: unit }] },
      { hand: [lullaby, reversal] },
    );
    start(game, discipline, [[game.id("p1", unit, "board")]]);
    const spell = game.id("p1", discipline, "chain");
    start(game, lullaby, [[spell]], "p2");
    cast(game, reversal, [[spell]], "p2");
    expect(game.state.prompt?.type).toBe("spellChoices");
    game.playerTwo.keepChoices();
    settle(game);
    expect(game.state.players.p1.cannotPlaySpells).not.toBe(true);
    expect(game.state.players.p2.cannotPlaySpells).toBe(true);
    expect(game.state.cards[spell].zone).toBe("trash");
  });
  for (const counterOriginal of [false, true])
    it(`does not impose a lock if ${counterOriginal ? "its target disappears" : "Lullaby is countered"}`, () => {
      const game = setup(
        { hand: [discipline, windwall], board: [{ cardId: unit }] },
        { hand: [lullaby] },
      );
      start(game, discipline, [[game.id("p1", unit, "board")]]);
      const spell = game.id("p1", discipline, "chain");
      start(game, lullaby, [[spell]], "p2");
      cast(game, windwall, [[counterOriginal ? spell : game.id("p2", lullaby, "chain")]]);
      expect(game.state.players.p1.cannotPlaySpells).not.toBe(true);
      expect(game.state.players.p1.cardsDrawnThisTurn ?? 0).toBe(counterOriginal ? 0 : 1);
    });
  it("prevents a free pending spell play from Ava without removing it from hand", () => {
    const game = setup(
      { hand: [discipline, "unl-042-219"], board: [{ cardId: "ogn-107-298" }] },
      { hand: [lullaby], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    start(game, discipline, [[game.id("p1", "ogn-107-298", "board")]]);
    cast(game, lullaby, [[game.id("p1", discipline, "chain")]], "p2");
    game.power("p1", runes.mind, 1);
    game.playerOne.move([game.id("p1", "ogn-107-298", "board")], "battlefield:0");
    game.playerOne.chooseTargets([], { payCost: true });
    settle(game);
    const spell = game.id("p1", "unl-042-219", "hand");
    game.playerOne.chooseCards([spell]);
    settle(game);
    expect(game.state.cards[spell].zone).toBe("hand");
    expect(game.state.pendingPlays ?? []).toHaveLength(0);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1.cannotPlaySpells).toBe(true);
  });
});
