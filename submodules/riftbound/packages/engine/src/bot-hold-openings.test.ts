import { expect, it } from "vitest";
import { createRiftboundExpert } from "./bot.ts";
import { tournamentDecks } from "./practice-decks.ts";
import { applyAction } from "./reducer.ts";
import { createGame } from "./setup.ts";

it.each([
  {
    deck: "manila-riven",
    opponent: "manila-vex",
    seed: 854594,
    review: true,
    firstMulligan: ["ogn-045-298", "ogn-169-298"],
    replace: ["ogn-058-298", "ogn-058-298"],
    keep: ["ogn-045-298", "rad-105-167"],
  },
  {
    deck: "budapest-lillia",
    opponent: "budapest-master-yi",
    seed: 8791823,
    review: false,
    firstMulligan: ["ogn-043-298"],
    replace: ["ogn-058-298"],
    keep: ["ven-031-166", "ogn-103-298"],
  },
  {
    deck: "manila-vex",
    opponent: "manila-vex",
    seed: 7958234,
    review: true,
    firstMulligan: ["ogn-045-298", "ogn-058-298"],
    replace: ["ogn-058-298", "rad-106-167"],
    keep: ["ogn-058-298", "ven-099-166"],
  },
])("$deck keeps interaction and starts with an attacker against $opponent", (opening) => {
  const state = createGame({
    players: [tournamentDecks[opening.opponent]!, tournamentDecks[opening.deck]!],
    firstPlayer: "p1",
    seed: opening.seed,
    format: "standard",
    banList: "2026-11-23",
  });
  const first = applyAction(state, "p1", {
    type: "mulligan",
    cards: opening.firstMulligan.map(
      (cardId) => state.players.p1.hand.find((id) => state.cards[id].cardId === cardId)!,
    ),
  });
  if (!first.ok) throw new Error(first.error);
  const maxNodes = opening.review ? 768 : 40;
  const choose = createRiftboundExpert({ maxNodes, reviewSafety: opening.review });
  const decision = choose(first.state);
  if (decision.action.type !== "mulligan") throw new Error("Expected an opening exchange");
  expect(decision.nodes).toBeLessThanOrEqual(maxNodes);
  expect(decision.action.cards.map((id) => first.state.cards[id].cardId)).toEqual(opening.replace);
  const result = applyAction(first.state, "p2", decision.action);
  if (!result.ok) throw new Error(result.error);
  expect(result.state.players.p2.hand.map((id) => result.state.cards[id].cardId)).toEqual(
    expect.arrayContaining(opening.keep),
  );
});
