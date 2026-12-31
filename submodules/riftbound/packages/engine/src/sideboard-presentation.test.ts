import { expect, it } from "vitest";
import {
  createStandardEvent,
  createStandardEventMatch,
  restoreGameOneSideboard,
  selectStandardEventDeck,
  startStandardEvent,
} from "./index.ts";
import { deck, Match } from "./match-test-helpers.ts";

function setup(seed = 13, registered = deck()) {
  const main = [...registered.main],
    sideboard = [...registered.sideboard!];
  [main[0], sideboard[0]] = [sideboard[0], main[0]];
  [main[3], sideboard[2]] = [sideboard[2], main[3]];
  let event = createStandardEvent(["A", "B"], "competitive");
  for (const id of ["A", "B"]) event = selectStandardEventDeck(event, id, registered, true);
  event = startStandardEvent(event);
  const match = new Match();
  match.state = createStandardEventMatch(event, ["A", "B"], {
    seed,
    bestOf: 3,
    designatedPlayer: "p1",
  });
  match.state.decks.p1 = { ...registered, main, sideboard };
  return { event, match, registered, wrong: [main[0], main[3]] };
}
const report = {
  id: "game-one-deck",
  discoveredBy: "owner" as const,
  simpleExchangePossible: true,
  knownTop: 0,
  knownBottom: 0,
};

it("restores the registered game-one deck when an official spots sideboarding before the opening draw", () => {
  const { event, match, registered, wrong } = setup();
  const result = restoreGameOneSideboard(event, match.state, "p1", {
    ...report,
    discoveredBy: "official",
  });
  expect(result.incident.penalty).toBe("warning");
  match.state = result.match;
  match.start();
  const game = match.state.game!,
    p = game.players.p1;
  expect([...p.sideboard!].sort()).toEqual([...registered.sideboard!].sort());
  expect([...p.hand, ...p.deck].map((id) => game.cards[id].cardId)).toEqual(
    expect.not.arrayContaining([wrong[0]]),
  );
});

it("randomly replaces an incorrectly drawn sideboard card and preserves both ordered ends of the deck", () => {
  for (let seed = 1; seed <= 100; seed++) {
    const { event, match, registered, wrong } = setup(seed);
    match.start();
    const game = match.state.game!,
      p = game.players.p1;
    const bad = (id: string) => wrong.includes(game.cards[id].cardId);
    if (p.hand.filter(bad).length !== 1 || bad(p.deck[0]) || bad(p.deck.at(-1)!)) continue;
    const slot = p.hand.findIndex(bad);
    const inserted = new Set<string>();
    for (const rng of [1, 0x80000000]) {
      game.rng = rng;
      const before = structuredClone(match.state);
      const result = restoreGameOneSideboard(event, match.state, "p1", {
        ...report,
        knownTop: 1,
        knownBottom: 1,
      });
      expect(result.incident.penalty).toBe("warning");
      expect(match.state).toEqual(before);
      const after = result.match.game!,
        fixed = after.players.p1;
      inserted.add(after.cards[fixed.hand[slot]].cardId);
      expect(fixed.hand.filter((_, i) => i !== slot)).toEqual(p.hand.filter((_, i) => i !== slot));
      expect([fixed.deck[0], fixed.deck.at(-1)]).toEqual([p.deck[0], p.deck.at(-1)]);
      expect([...fixed.sideboard!].sort()).toEqual([...registered.sideboard!].sort());
      expect([...fixed.hand, ...fixed.deck].map((id) => after.cards[id].cardId).sort()).toEqual(
        [...registered.main].sort(),
      );
      expect(after.events).toEqual(game.events);
      expect(after.players.p2).toEqual(game.players.p2);
    }
    expect(inserted).toEqual(new Set([registered.main[0], registered.main[3]]));
    return;
  }
  throw Error("Expected an opening hand containing one incorrect sideboard card");
});

it("records a game loss for an opponent discovery after the draw or an impossible restoration before it", () => {
  for (const afterDraw of [false, true]) {
    const { event, match } = setup();
    if (afterDraw) match.start();
    const result = restoreGameOneSideboard(event, match.state, "p1", {
      ...report,
      discoveredBy: afterDraw ? "opponent" : "owner",
      simpleExchangePossible: afterDraw,
    });
    expect(result.incident.penalty).toBe("gameLoss");
    expect(result.match.results[0]).toMatchObject({ winner: "p2", reason: "gameLoss" });
  }
});

it("cannot restore one main and one sideboard copy when one has left play and the second is in hand", () => {
  const base = deck(),
    main = [...base.main],
    duplicate = base.sideboard![2];
  main[6] = duplicate;
  const { event, match } = setup(13, { ...base, main });
  match.start();
  const game = match.state.game!,
    player = game.players.p1;
  const copies = [...player.hand, ...player.deck].filter(
    (id) => game.cards[id].cardId === duplicate,
  );
  expect(copies).toHaveLength(2);
  // A saved game after the first copy went to the trash and the second was drawn.
  player.deck = player.deck.filter((id) => !copies.includes(id));
  player.hand = player.hand.filter((id) => !copies.includes(id));
  player.trash.push(copies[0]);
  game.cards[copies[0]].zone = "trash";
  player.hand.push(copies[1]);
  game.cards[copies[1]].zone = "hand";
  const result = restoreGameOneSideboard(event, match.state, "p1", report);
  expect(result.match.results[0]).toMatchObject({ winner: "p2", reason: "gameLoss" });
});

it("rejects a stale physical card identification without recording a penalty", () => {
  const { event, match } = setup();
  match.start();
  expect(() =>
    restoreGameOneSideboard(event, match.state, "p1", {
      ...report,
      identifiedCards: ["stale", "stale"],
    }),
  ).toThrow("Identify the excess physical cards");
  expect(event.tournamentIncidents).toBeUndefined();
  expect(match.state.results).toEqual([]);
});
