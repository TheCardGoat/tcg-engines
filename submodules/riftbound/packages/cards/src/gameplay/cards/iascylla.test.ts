import { describe, expect, it } from "vitest";

import { applyAction } from "../../../../engine/src/index.ts";

import {
  iascylla,
  unit,
  retreat,
  setup,
  settle,
  cast,
  end,
  draws,
  choose,
} from "../testing/scoring-main-phase.ts";

describe("Iascylla", () => {
  it("chooses its target only in Main Phase, after the ordinary draw and pool reset", () => {
    const game = setup(
      { board: [{ cardId: iascylla, location: "battlefield:0" }] },
      { board: [{ cardId: unit }] },
    );
    end(game);
    end(game);
    expect(game.state).toMatchObject({ phase: "main", startPhase: undefined });
    expect(draws(game)).toBe(1);
    expect(game.state.prompt?.type).toBe("targets");
    const target = game.id("p2", unit, "board");
    const snapshot = JSON.parse(JSON.stringify(game.state));
    const action = { type: "chooseTargets" as const, targets: [[target]], payCost: true };
    const replay = applyAction(snapshot, "p1", action);
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(replay))).toEqual(
      JSON.parse(JSON.stringify({ ok: true, state: game.state })),
    );
    settle(game);
    expect(game.state.cards[target].location).toBe("battlefield:0");
    expect(game.state.showdown).toMatchObject({ combat: true, location: "battlefield:0" });
  });
  it("retains the held battlefield after Iascylla returns to hand", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: iascylla, location: "battlefield:0" }] },
      { board: [{ cardId: unit }] },
    );
    end(game);
    game.playerTwo.endTurn();
    cast(game, retreat, [[game.id("p1", iascylla)]]);
    expect(game.state.phase).toBe("main");
    const target = game.id("p2", unit, "board");
    choose(game, [[target]]);
    expect(game.state.cards[target].location).toBe("battlefield:0");
  });
  it("may decline and is consumed without recurring next turn", () => {
    const game = setup(
      { board: [{ cardId: iascylla, location: "battlefield:0" }] },
      { board: [{ cardId: unit }] },
    );
    end(game);
    end(game);
    choose(game, [], false);
    expect(game.state.delayedTriggers).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
    end(game);
    expect(game.state.prompt).toBeUndefined();
  });
  it("finishes without a choice when there is no enemy unit", () => {
    const game = setup({ board: [{ cardId: iascylla, location: "battlefield:0" }] });
    end(game);
    end(game);
    expect(game.state.phase).toBe("main");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.delayedTriggers).toEqual([]);
  });
});
