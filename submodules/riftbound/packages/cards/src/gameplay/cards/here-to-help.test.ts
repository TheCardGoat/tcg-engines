import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { applyAction, suggestedActions, projectGame } from "../../../../engine/src/index.ts";

import {
  help,
  unit,
  small,
  big,
  runes,
  setup,
  settle,
  cast,
  select,
  hide,
} from "../testing/spell-unit-plays.ts";

describe("Here to Help", () => {
  it("privately selects only a unit, discounts its Energy, and finalizes at a controlled battlefield", () => {
    const game = setup({
      hand: [help, unit, "sfd-095-221"],
      board: [{ cardId: small, location: "battlefield:0" }],
    });
    const chosen = game.id("p1", unit, "hand");
    cast(game, help);
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      options: [chosen],
      min: 0,
      max: 1,
    });
    expect(projectGame(game.state, "p2").choiceCards).toBeUndefined();
    game.playerOne.expectFailure({ type: "chooseCards", cards: [game.id("p1", "sfd-095-221")] });
    select(game, chosen);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(game.state.cards[game.id("p1", help)].zone).toBe("trash");
    for (const location of ["p1:base", "battlefield:1"] as const)
      game.playerOne.expectFailure({ type: "play", card: chosen, location });
    game.energy("p1", getGameplayCard(unit).cost.energy - 3);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "play", card: chosen, location: "battlefield:0" }),
    );
    game.playerOne.play(chosen, { location: "battlefield:0" });
    settle(game);
    expect(game.state.cards[chosen]).toMatchObject({
      zone: "board",
      ready: false,
      location: "battlefield:0",
    });
  });
  it("keeps Power costs and Energy above the discount", () => {
    const game = setup({
      hand: [help, big],
      board: [{ cardId: small, location: "battlefield:0" }],
    });
    const chosen = game.id("p1", big, "hand");
    cast(game, help);
    select(game, chosen);
    const action = { type: "play" as const, card: chosen, location: "battlefield:0" as const },
      cost = getGameplayCard(big).cost;
    game.playerOne.expectFailure(action);
    game.energy("p1", cost.energy - 3);
    if (cost.power) {
      game.playerOne.expectFailure(action);
      game.power("p1", runes[cost.domains[0]], cost.power);
    }
    game.act("p1", action);
    settle(game);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("allows declining and restores a selected card if there is no legal battlefield", () => {
    const game = setup({ hand: [help, help, unit] });
    cast(game, help);
    game.playerOne.chooseCards([]);
    settle(game);
    expect(game.state.pendingPlays ?? []).toEqual([]);
    cast(game, help);
    const chosen = game.id("p1", unit, "hand");
    select(game, chosen);
    const actions = [...suggestedActions(game.state, "p1")];
    expect(actions).toContainEqual({ type: "cancelPlay" });
    expect(actions.some((action) => action.type === "play")).toBe(false);
    game.playerOne.cancelPlay();
    expect(game.state.cards[chosen].zone).toBe("hand");
  });
  it("Warden's restriction blocks the required battlefield without allowing a base fallback", () => {
    const game = setup(
      { hand: [help, unit], board: [{ cardId: small, location: "battlefield:0" }] },
      { board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] },
    );
    cast(game, help);
    const chosen = game.id("p1", unit, "hand");
    select(game, chosen);
    game.energy("p1", getGameplayCard(unit).cost.energy - 3);
    for (const location of ["p1:base", "battlefield:0"] as const)
      game.playerOne.expectFailure({ type: "play", card: chosen, location });
    game.playerOne.cancelPlay();
    expect(game.state.cards[chosen].zone).toBe("hand");
  });
  it("Hidden requires the original battlefield when it also satisfies the controlled-field requirement", () => {
    const game = setup({
      hand: [help, unit],
      board: [
        { cardId: small, location: "battlefield:0" },
        { cardId: big, location: "battlefield:1" },
      ],
    });
    const spell = hide(game),
      chosen = game.id("p1", unit, "hand");
    game.playerOne.play(spell);
    settle(game);
    select(game, chosen);
    game.energy("p1", getGameplayCard(unit).cost.energy - 3);
    game.playerOne.expectFailure({ type: "play", card: chosen, location: "battlefield:1" });
    game.playerOne.play(chosen, { location: "battlefield:0" });
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("allows either maximal compatible location requirement after a Hidden spell changes controller", () => {
    const game = setup(
      { hand: [help], board: [{ cardId: small, location: "battlefield:0" }] },
      { hand: [unit, "ogn-080-298"], board: [{ cardId: big, location: "battlefield:1" }] },
    );
    const spell = hide(game);
    game.playerOne.play(spell);
    cast(game, "ogn-080-298", [[spell]], "p2");
    if (game.state.prompt?.type === "spellChoices") {
      game.playerTwo.keepChoices();
      settle(game);
    }
    const chosen = game.id("p2", unit, "hand");
    select(game, chosen, "p2");
    game.energy("p2", getGameplayCard(unit).cost.energy - 3);
    for (const location of ["battlefield:0", "battlefield:1"] as const)
      expect(game.attempt("p2", { type: "play", card: chosen, location }).ok).toBe(true);
    game.playerTwo.expectFailure({ type: "play", card: chosen, location: "p2:base" });
    game.playerTwo.play(chosen, { location: "battlefield:1" });
  });
  it("can replay a JSON-saved pending choice with the same location restrictions", () => {
    const game = setup({
      hand: [help, unit],
      board: [{ cardId: small, location: "battlefield:0" }],
    });
    cast(game, help);
    const chosen = game.id("p1", unit, "hand");
    select(game, chosen);
    game.energy("p1", getGameplayCard(unit).cost.energy - 3);
    const action = { type: "play" as const, card: chosen, location: "battlefield:0" as const };
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    expect(result.ok).toBe(true);
    game.act("p1", action);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
});
