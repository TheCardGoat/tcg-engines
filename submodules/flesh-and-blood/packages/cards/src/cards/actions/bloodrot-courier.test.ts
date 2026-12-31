import { describe, expect, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { bloodrotCourierRed } from "./bloodrot-courier.ts";
import { arakni } from "../heroes/arakni.ts";
import { dash } from "../heroes/dash.ts";
import { nimblismBlue } from "../actions/nimblism.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Bloodrot Courier (FAB530) AAA", () => {
  it.each([true, false])("applies bloodrot-pox only on a hit, defended = %s", (defended) => {
    const game = FabTestEngine.start(
      { hero: arakni, hand: [bloodrotCourierRed], actionPoints: 1, resourcePoints: 2, deck: 6 },
      { hero: dash, hand: [nimblismBlue, snatchRed], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Arakni = game.as(arakni);
    const Dash = game.as(dash);
    Arakni.playAttack(bloodrotCourierRed);
    if (defended) Dash.defendWith(nimblismBlue, snatchRed);
    game.closeCombat();
    expectFabPlayer(Arakni).toHaveTokenCount("bloodrot-pox", defended ? 0 : 1);
    expectFabPlayer(Dash).toHaveTokenCount("bloodrot-pox", defended ? 0 : 1);
    // CR 1.3.1a and 8.5.2c. The attacker owns both tokens. Each hero controls one.
    const created = game
      .committedEvents()
      .flatMap((event) =>
        event.name === "create" && event.data.object.canonicalId === "token:bloodrot-pox"
          ? [{ owner: event.data.object.ownerId, controller: event.data.object.controllerId }]
          : [],
      );
    expect(created).toHaveLength(defended ? 0 : 2);
    if (!defended) {
      expect(created).toContainEqual({ owner: Arakni.id, controller: Arakni.id });
      expect(created).toContainEqual({ owner: Arakni.id, controller: Dash.id });
    }
    expectFabPlayer(Arakni).toHaveAP(1);
  });
});
