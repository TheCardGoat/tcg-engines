import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { briar } from "../shared/test-recipients.ts";
import { runechant } from "../tokens/runechant.ts";
import { dash } from "../heroes/dash.ts";
import { stingOfSorceryBlue } from "./sting-of-sorcery.ts";
import { runebloodIncantationRed as runebloodIncantation } from "./runeblood-incantation.ts";
import { snatchRed } from "./snatch.ts";
import { sonataGalaxiaRed } from "./sonata-galaxia.ts";

describe("Sonata Galaxia (HVY251) AAA", () => {
  it.each([
    { x: 2, own: 0, opposing: 2, spent: 4, refund: 1 },
    { x: 2, own: 3, opposing: 1, spent: 1, refund: 1 },
    { x: 1, own: 3, opposing: 0, spent: 0, refund: 0 },
    { x: 0, own: 0, opposing: 0, spent: 0, refund: 0 },
  ])(
    "X=$x with $own friendly Runechants costs $spent and restores $refund AP",
    ({ x, own, opposing, spent, refund }) => {
      const game = FabTestEngine.start(
        {
          hero: briar,
          hand: [sonataGalaxiaRed],
          arena: Array.from({ length: own }, () => runechant),
          resourcePoints: 4,
          actionPoints: 1,
          deck: [stingOfSorceryBlue, snatchRed, snatchRed, snatchRed],
        },
        { hero: dash, arena: Array.from({ length: opposing }, () => runechant), deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Briar = game.as(briar);

      Briar.play(sonataGalaxiaRed, { xValue: x });
      expectFabPlayer(Briar).toHaveResourceCount(4 - spent);
      game.helpers.resolveUntilIdle({ entityTargetCanonicalId: stingOfSorceryBlue.canonicalId });
      expectFabCard(Briar, stingOfSorceryBlue).toBeIn("arena");
      expectFabCard(Briar, sonataGalaxiaRed).toBeIn("graveyard");
      expectFabPlayer(Briar).toHaveAP(refund);
    },
  );

  it("happy: paying X=1 searches a cost-1 Runeblade aura into the arena", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [sonataGalaxiaRed],
        deck: [stingOfSorceryBlue, runebloodIncantation, snatchRed, snatchRed],
        resourcePoints: 2,
        actionPoints: 1,
      },
      { hero: dash, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);

    Briar.play(sonataGalaxiaRed, { xValue: 1 });
    expectFabPlayer(Briar).toHaveResourceCount(0);
    game.helpers.resolveUntilIdle({
      entityTargetCanonicalId: runebloodIncantation.canonicalId,
    });

    expectFabCard(Briar, runebloodIncantation).toBeIn("arena");
    expectFabCard(Briar, sonataGalaxiaRed).toBeIn("graveyard");
    expectFabPlayer(Briar).toHaveAP(0);
  });

  it("boundary: X=0 cannot search a cost-1 Runeblade aura", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [sonataGalaxiaRed],
        deck: [runebloodIncantation, snatchRed, snatchRed, snatchRed],
        actionPoints: 1,
      },
      { hero: dash, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);

    Briar.play(sonataGalaxiaRed, { xValue: 0 });
    expectFabPlayer(Briar).toHaveResourceCount(0);
    game.helpers.resolveUntilIdle();

    expect(Briar.zone("deck")).toContain(runebloodIncantation.canonicalId);
    expectFabCard(Briar, sonataGalaxiaRed).toBeIn("graveyard");
  });
});
