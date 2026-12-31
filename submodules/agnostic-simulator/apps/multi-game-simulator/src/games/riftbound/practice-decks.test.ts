import { expect, it } from "vitest";
import { deckIssues, replayGame } from "@tcg/riftbound-engine";
import { practiceDecks, resolvePracticeDecks } from "./practice-decks";
import { advanceBotMatch, createBotMatch, exportBotMatch } from "./bot-match";
import { decideRiftboundBot } from "./practice";

it.each(practiceDecks)("admits the $label list through native deck validation", ({ deck }) => {
  expect(deckIssues(deck)).toEqual([]);
});

it("starts every seat pairing with the exact selected lists", () => {
  for (const first of practiceDecks)
    for (const second of practiceDecks) {
      const players = resolvePracticeDecks([first.id, second.id]);
      const match = createBotMatch(17, players);
      for (const [seat, deck] of [
        ["p1", first.deck],
        ["p2", second.deck],
      ] as const) {
        const state = match.session.state;
        const player = state.players[seat];
        expect(
          [...player.deck, ...player.hand].map((id) => state.cards[id]!.cardId).sort(),
        ).toEqual([...deck.main].sort());
        expect(
          Object.values(state.cards).find((card) => card.owner === seat && card.zone === "legend")
            ?.cardId,
        ).toBe(deck.legend);
        expect(
          Object.values(state.cards).find((card) => card.owner === seat && card.zone === "champion")
            ?.cardId,
        ).toBe(deck.champion);
      }
      expect(match.session.config.players).toEqual([first.deck, second.deck]);
    }
});

it("exports selected decks and reproduces their native actions", () => {
  const players = resolvePracticeDecks(["gorica-akali", "ekpilot-master-yi"]);
  let match = createBotMatch(119, players);
  for (let i = 0; i < 20 && !match.session.state.winner; i++) {
    match = advanceBotMatch(match, decideRiftboundBot(match.session.state), match.session.revision);
  }
  const trace = JSON.parse(exportBotMatch(match));
  expect(trace.config.players).toEqual(players);
  expect(replayGame(trace.config, trace.actions)).toEqual(match.session.state);
});

it("rejects unknown preset IDs instead of silently falling back", () => {
  expect(() => resolvePracticeDecks(["missing", "meta-sett"])).toThrow("Select an available");
});

it("selects independently from validated demo presets", async () => {
  const { randomDemoPracticeDecks } = await import("./practice-decks");
  const values = [0, 0.999];
  const decks = randomDemoPracticeDecks(() => values.shift() ?? 0);
  for (const deck of resolvePracticeDecks(decks)) {
    expect(deckIssues(deck)).toEqual([]);
  }
});
