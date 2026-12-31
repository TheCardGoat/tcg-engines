import { snatchRed, snatchBlue, snatchYellow } from "./snatch.ts";
import { nimblismBlue } from "./nimblism.ts";
import { volticBoltRed, volticBoltYellow, volticBoltBlue } from "./voltic-bolt.ts";
import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { kano } from "../heroes/kano.ts";
import { readTheRipplesRed, readTheRipplesYellow, readTheRipplesBlue } from "./read-the-ripples.ts";

describe("Read the Ripples (UPR176) AAA", () => {
  it.each([
    { card: readTheRipplesRed, drawn: snatchYellow },
    { card: readTheRipplesYellow, drawn: snatchBlue },
    { card: readTheRipplesBlue, drawn: nimblismBlue },
  ])("$card.slug opts one at a time before drawing", ({ card, drawn }) => {
    // The top card is last. Bottom each selected card before the next Opt.
    const game = FabTestEngine.start(
      {
        hero: kano,
        arena: [card],
        hand: [volticBoltRed, volticBoltYellow, volticBoltBlue],
        deck: [snatchYellow, snatchBlue, nimblismBlue, snatchRed],
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Kano = game.as(kano);
    Kano.endTurn();
    game.untilIdle({ optBottom: 1, ordering: "listed" });
    expectFabCard(Kano, card).toBeIn("graveyard");
    expectFabCard(Kano, drawn).toBeIn("hand");
  });
  it("boundary: this does not trigger on the opponent's end phase", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [], deck: 6 },
      {
        hero: kano,
        arena: [readTheRipplesRed],
        hand: [],
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Kano = game.as(kano);

    game.as(dash).endTurn();
    game.untilIdle();

    expectFabCard(Kano, readTheRipplesRed).toBeIn("arena");
  });

  it("timing: playing the aura leaves the top card alone until the end phase", () => {
    const game = FabTestEngine.start(
      {
        hero: kano,
        hand: [readTheRipplesRed],
        actionPoints: 1,
        resourcePoints: 0,
        deck: [snatchBlue, snatchRed],
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Kano = game.as(kano);

    Kano.play(readTheRipplesRed, { optBottom: 1 });
    game.untilIdle({ ordering: "listed", optBottom: 1 });

    expectFabCard(Kano, readTheRipplesRed).toBeIn("arena");
    expect(Kano.zone("deck").at(-1)).toBe(snatchRed.canonicalId);
  });
});
