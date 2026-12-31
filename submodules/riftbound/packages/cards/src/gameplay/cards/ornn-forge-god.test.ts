import { expectDeflectPayment } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import {
  RiftboundTestEngine,
  applyAction,
  might,
  keyword,
  projectGame,
} from "../../../../engine/src/index.ts";

import { fields, resources, settle, play, chooseGear } from "../testing/weaponmaster.ts";

describe("Ornn", () => {
  it("requires two Power when chosen by an enemy spell", () =>
    expectDeflectPayment("sfd-085-221", 2));
  it("Ornn counts all friendly gear, including attachments and Gold, and never targets itself for Weaponmaster", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-085a-221"],
          board: [...resources(), { cardId: "sfd-095-221" }, { cardId: "sfd-t03" }],
        },
        p2: { board: [{ cardId: "sfd-161-221" }] },
      },
      fields,
    );
    const unit = game.id("p1", "sfd-085a-221");
    expect(might(game.state, game.state.cards[unit])).toBe(4);
    play(game, "sfd-085a-221");
    expect(might(game.state, game.state.cards[unit])).toBe(6);
    expect(keyword(game.state, game.state.cards[unit], "deflect")).toBe(2);
    chooseGear(game, game.id("p1", "sfd-095-221"));
    expect(projectGame(game.state, "p1").prompt).toMatchObject({
      type: "equipPayment",
      unit: { id: unit },
    });
    expect(projectGame(game.state, "p2").prompt).toEqual({ type: "equipPayment", player: "p1" });
    const action = { type: "payEquip" as const, pay: true as const, ability: 0 };
    const replay = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(replay.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    settle(game);
    expect(might(game.state, game.state.cards[unit])).toBe(8);
    const token = game.id("p1", "sfd-t03");
    game.playerOne.activate(token, 0, { costs: [[token]] });
    expect(might(game.state, game.state.cards[unit])).toBe(7);
  });
});
