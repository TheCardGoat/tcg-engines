import { describe, expect, it } from "vitest";
import { FAB_MANUAL_HARNESS, FabTestEngine } from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { bravo } from "../heroes/bravo.ts";
import { snatchRed } from "./snatch.ts";
import { nimblismBlue } from "./nimblism.ts";
import { pecPerfectRed } from "./pec-perfect.ts";

/**
 * Pec Perfect (MPG017) — Guardian Attack, 9{p}/3{d}.
 * Printed: Whenever a card defends this, clash with the defending hero. The
 * winner destroys the top card of the other hero's deck.
 */

describe("Pec Perfect (MPG017) AAA", () => {
  it.each([
    { attacker: snatchRed, defender: nimblismBlue, attackerLost: 0, defenderLost: 1 },
    { attacker: nimblismBlue, defender: snatchRed, attackerLost: 1, defenderLost: 0 },
    { attacker: snatchRed, defender: snatchRed, attackerLost: 0, defenderLost: 0 },
  ])(
    "clashes on defense with $attacker.slug against $defender.slug",
    ({ attacker, defender, attackerLost, defenderLost }) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [pecPerfectRed],
          resourcePoints: 5,
          actionPoints: 1,
          deck: [attacker],
        },
        { hero: dash, hand: [snatchRed], deck: [defender] },
        { ...FAB_MANUAL_HARNESS, firstPlayer: bravo },
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.playAttack(pecPerfectRed);
      Dash.defendWith(snatchRed);
      game.untilIdle({ optionals: "decline", ordering: "listed" });
      expect(Bravo.zone("deck")).toHaveLength(1 - attackerLost);
      expect(Dash.zone("deck")).toHaveLength(1 - defenderLost);
      if (attackerLost) expect(Bravo.cardsIn("graveyard", attacker)).toHaveLength(1);
      if (defenderLost) expect(Dash.cardsIn("graveyard", defender)).toHaveLength(1);
    },
  );

  it("clashes once per card when two cards defend the attack", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [pecPerfectRed], resourcePoints: 5, deck: [snatchRed] },
      { hero: dash, hand: [snatchRed, snatchRed], deck: [nimblismBlue, nimblismBlue] },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.playAttack(pecPerfectRed);
    Dash.defendWith([snatchRed, snatchRed]);
    game.untilIdle({ optionals: "decline", ordering: "listed" });
    expect(Bravo.zone("deck")).toHaveLength(1);
    expect(Dash.cardsIn("graveyard", nimblismBlue)).toHaveLength(2);
    expect(Dash.zone("deck")).toHaveLength(0);
  });

  it("boundary: undefended attack does not mill", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [pecPerfectRed],
        resourcePoints: 5,
        actionPoints: 1,
        deck: [snatchRed],
      },
      { hero: dash, hand: [], deck: [nimblismBlue] },
      { ...FAB_MANUAL_HARNESS, firstPlayer: bravo },
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);

    Bravo.playAttack(pecPerfectRed);
    game.untilIdle({ optionals: "decline", ordering: "listed" });

    expect(Dash.cardsIn("deck", nimblismBlue)).toHaveLength(1);
  });

  it("timing: defending this as a card does not mill the attacker", () => {
    const game = FabTestEngine.start(
      {
        hero: dash,
        hand: [snatchRed],
        actionPoints: 1,
        deck: [nimblismBlue],
      },
      {
        hero: bravo,
        hand: [pecPerfectRed],
        deck: [snatchRed],
      },
      { ...FAB_MANUAL_HARNESS, firstPlayer: dash },
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);

    Dash.playAttack(snatchRed);
    Bravo.defendWith(pecPerfectRed);
    game.untilIdle({ optionals: "decline", ordering: "listed" });

    expect(Dash.cardsIn("graveyard", nimblismBlue)).toHaveLength(0);
  });
});
