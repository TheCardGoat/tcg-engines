import { expectCombatMightKeyword } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import {
  leblanc,
  sprite,
  kill,
  moonlight,
  pulse,
  fading,
  setup,
  play,
  killInResponse,
  end,
  draws,
} from "../testing/beginning-death-excess.ts";

describe("LeBlanc draws", () => {
  it("LeBlanc draws one for a main-phase death", () => {
    const game = setup({ hand: [kill], board: [{ cardId: leblanc }] });
    play(game, kill, [[game.id("p1", leblanc)]]);
    expect(draws(game)).toBe(1);
  });
  it("LeBlanc draws two when Temporary kills her in her controller's Beginning", () => {
    const game = setup({
      hand: [fading],
      board: [{ cardId: leblanc, owner: "p2", location: "battlefield:0" }],
    });
    const id = game.id("p1", leblanc);
    play(game, fading, [[id]]);
    end(game);
    end(game);
    expect(draws(game)).toBe(3);
    expect(draws(game, "p2")).toBe(1);
    expect(game.state.cards[id]).toMatchObject({ zone: "trash", controller: "p2" });
  });
  it("LeBlanc draws one during an opponent's Beginning", () => {
    const game = setup(
      { hand: [moonlight, pulse], board: [{ cardId: leblanc, location: "battlefield:0" }] },
      { board: [{ cardId: sprite }] },
    );
    game.playerOne.endTurn();
    killInResponse(game, game.id("p1", leblanc));
    expect(draws(game)).toBe(1);
  });
  it("gains Assault Might while attacking", () =>
    expectCombatMightKeyword("unl-172-219", "assault", 1));
});
