import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, equip } from "../testing/equipment-keywords.ts";
import { expectEquipment } from "../testing/card-equipment.ts";
describe("Experimental Hexplate", () => {
  it("equips a unit and follows its movement", () => expectEquipment("sfd-073-221", 1));
  it("makes its equipped unit eligible to be shown off as a Mech", () => {
    const card = "sfd-073-221",
      unit = "ogn-219-298",
      construct = "rad-011-167";
    const game = new RiftboundTestEngine(
      { p1: { hand: [construct], board: [...resources(), { cardId: card }, { cardId: unit }] } },
      fields,
    );
    const target = game.id("p1", unit, "board"),
      played = game.id("p1", construct, "hand");
    game.energy("p1", 4);
    game.playerOne.expectFailure({ type: "play", card: played, showOff: [[target]] });
    equip(game, game.id("p1", card), target);
    game.playerOne.play(played, { showOff: [[target]] });
    expect(game.state.cards[played]).toMatchObject({ zone: "board", ready: true });
  });
});
