import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, equip } from "../testing/equipment-keywords.ts";
import { expectEquipment } from "../testing/card-equipment.ts";
import { settle } from "../testing/triggers.ts";
describe("World Atlas", () => {
  it("equips a unit and follows its movement", () => expectEquipment("sfd-086-221", 2));
  it("creates two exhausted Gold when the equipped unit holds", () => {
    const card = "sfd-086-221",
      unit = "ogn-219-298",
      gold = "sfd-t03";
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [...resources(), { cardId: card }, { cardId: unit, location: "battlefield:0" }],
        },
      },
      fields,
    );
    equip(game, game.id("p1", card), game.id("p1", unit, "board"));
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    settle(game);
    const tokens = game.ids("p1", gold, "board");
    expect(tokens).toHaveLength(2);
    expect(tokens.every((id) => !game.state.cards[id].ready)).toBe(true);
  });
});
