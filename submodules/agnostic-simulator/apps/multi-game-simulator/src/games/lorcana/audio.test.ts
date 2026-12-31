import { expect, it } from "vite-plus/test";
import { lorcanaLogCues } from "./audio";

it("maps only public log keys to common cues, once per contact", () => {
  const keys = [
    "lorcana.move.playCard.shift",
    "lorcana.move.quest",
    "lorcana.outcome.cardExerted",
    "lorcana.outcome.cardsDrawn",
    "lorcana.private.cardsDrawn.detail",
    "lorcana.outcome.privateCardInked",
    "lorcana.move.challenge",
    "lorcana.outcome.combatDamage",
    "lorcana.outcome.cardBanished",
    "lorcana.move.passTurn",
  ];
  expect(lorcanaLogCues(keys.map((sourceKey) => ({ sourceKey })))).toEqual([
    "card.play",
    "card.exhaust",
    "card.draw",
    "resource.gain",
    "combat.start",
    "combat.hit",
    "card.destroy",
    "turn.change",
  ]);
});
