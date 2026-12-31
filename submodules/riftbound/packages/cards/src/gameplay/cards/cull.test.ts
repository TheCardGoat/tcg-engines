import { expectEquipment } from "../testing/card-equipment.ts";
import { describe, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, settle, equip, gold } from "../testing/gold-tokens.ts";

describe("Cull", () => {
  it("equips and follows a unit", () => expectEquipment("sfd-134-221", 1));
  it("Cull and Plundering Poro each produce a Gold when their unit conquers", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [...resources(), { cardId: "sfd-134-221" }, { cardId: "sfd-069-221" }] } },
      fields,
    );
    const unit = game.id("p1", "sfd-069-221");
    equip(game, "sfd-134-221", unit);
    game.playerOne.move([unit], "battlefield:0");
    game.pass();
    game.pass();
    settle(game);
    gold(game, 2);
  });
});
