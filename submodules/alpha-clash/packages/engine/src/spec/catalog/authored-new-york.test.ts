import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import { effectiveKeywords } from "../../index.ts";
import { Spec } from "../../testing/index.ts";

// Both the early Vault promo and its regular printing use the current
// publisher entry for AC1-026. The old face gives a different stat line.
it.each(["ac-ac1-026", "ac-cvp-005"])(
  "%s New York City draws for its controller and grants all Alpha Clash cards +2/+0 and Flight",
  (id) => {
    const city = getCard(id);
    const alpha = getCard("ac-ac1-028");
    const hunter = getCard("ac-ac1-007");
    if (alpha.cardType !== "clash" || hunter.cardType !== "clash")
      throw new Error("Missing Clash cards");
    const game = Spec.fromFixture({
      playerOne: { hand: [city], resource: [city, city, city], clash: [alpha] },
      playerTwo: { clash: [alpha, hunter] },
    });
    const { playerOne: p1, playerTwo: p2 } = game;
    const friendlyBefore = p1.handCount();
    const opponentBefore = p2.handCount();
    p1.play(city);
    p2.passRound();
    expect(p1.handCount()).toBe(friendlyBefore); // Played one, drew one.
    expect(p2.handCount()).toBe(opponentBefore);
    for (const player of [p1, p2]) {
      const source = player.at(alpha, "clash");
      expect(player.atk(source)).toBe(alpha.attack + 2);
      expect(player.dfn(source)).toBe(alpha.defense);
      expect(effectiveKeywords(game.state, source.instanceId)).toContain("flight");
    }
    expect(p2.atk(hunter)).toBe(hunter.attack);
    expect(p2.dfn(hunter)).toBe(hunter.defense);
    expect(effectiveKeywords(game.state, p2.at(hunter, "clash").instanceId)).not.toContain(
      "flight",
    );
  },
);
