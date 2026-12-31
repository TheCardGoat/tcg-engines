import { it, expect } from "vitest";
import { availableMatchBattlefields, createMatch, resolveCompetitionClause } from "./index.ts";
import { Match, config, fields } from "./match-test-helpers.ts";

it("English tournament clauses supersede both Core and conflicting translations in either document order", () => {
  const core = { document: "Core 488", revision: "2026-10-09", value: "deferred" };
  const english = {
    document: "Tournament 406.1.b",
    revision: "2026-10-09",
    language: "en-US",
    value: "immediate",
  };
  // Synthetic conflict, not a claim about an existing official translation.
  const translation = { ...english, language: "fr", value: "deferred" };
  for (const tournament of [
    [translation, english],
    [english, translation],
  ]) {
    expect(resolveCompetitionClause({ core, tournament })).toEqual(english);
  }
  expect(resolveCompetitionClause({ core, tournament: [translation] })).toEqual(core);
});

it("an event-specific battlefield addendum survives reload and changes legal selections after a draw", () => {
  const competition = {
    eventId: "fixture-event",
    drawnBattlefieldAddendum: {
      eventId: "fixture-event",
      document: "Fixture event addendum",
      revision: "1",
      value: "deferred" as const,
    },
  };
  const g = new Match();
  g.state = createMatch({ ...config(), competition });
  competition.drawnBattlefieldAddendum.revision = "2";
  g.start(fields[1], fields[2], "p2");
  g.draw();
  g.state = JSON.parse(JSON.stringify(g.state));
  expect(g.state.competition?.drawnBattlefieldAddendum?.revision).toBe("1");
  expect(availableMatchBattlefields(g.state, "p1")).toEqual(fields);
  g.start(fields[0], fields[0]);
  expect(g.state.game?.firstPlayer).toBe("p2");
});

it("a battlefield addendum cannot change another competition or a Core match", () => {
  const competition = {
    eventId: "event-B",
    drawnBattlefieldAddendum: {
      eventId: "event-A",
      document: "Fixture A",
      revision: "1",
      value: "deferred" as const,
    },
  };
  expect(() => createMatch({ ...config(), competition })).toThrow("for this event");
  expect(() => createMatch({ ...config(3, "core"), competition })).toThrow("tournament event");
  const g = new Match();
  g.state = createMatch({ ...config(), competition: { eventId: "event-B" } });
  g.start(fields[1], fields[2]);
  g.draw();
  g.reject("p1", { type: "selectBattlefield", cardId: fields[0] }, "not available");
});

it("a post-draw sideboard addendum permits a registered exchange while retaining both battlefields and the starter", () => {
  const g = new Match();
  g.state = createMatch({
    ...config(),
    competition: {
      eventId: "fixture-A",
      drawnSideboardingAddendum: {
        eventId: "fixture-A",
        document: "Fixture A",
        revision: "1",
        value: true,
      },
    },
  });
  g.start(fields[1], fields[2], "p2");
  g.draw();
  const cards = g.state.decks.p1;
  const reserve = cards.sideboard!;
  g.act("p1", {
    type: "sideboard",
    champion: cards.champion,
    main: [reserve[2], ...cards.main.slice(1)],
    sideboard: [...reserve.slice(0, 2), cards.main[0]],
  });
  g.finishSideboarding();
  g.reject("p2", { type: "selectBattlefield", cardId: fields[0] }, "not available");
  g.start(fields[1], fields[2]);
  expect(g.state.decks.p1.main[0]).toBe(reserve[2]);
  expect(g.state.game?.firstPlayer).toBe("p2");
});

it("a draw-only starter addendum rerolls once after both fields are selected and preserves the loser's next choice", () => {
  const g = new Match();
  g.state = createMatch({
    ...config(),
    competition: {
      eventId: "fixture-A",
      drawnStarterAddendum: {
        eventId: "fixture-A",
        document: "Fixture A",
        revision: "1",
        value: "random",
      },
    },
  });
  g.start(fields[1], fields[2], "p2");
  g.draw();
  expect(g.state.phase).toBe("selectBattlefields");
  const rng = g.state.rng;
  g.act("p1", { type: "selectBattlefield", cardId: fields[1] });
  expect(g.state.rng).toBe(rng);
  expect(g.state.firstPlayer).toBeUndefined();
  g.act("p2", { type: "selectBattlefield", cardId: fields[2] });
  expect(g.state.rng).not.toBe(rng);
  const starter = g.state.firstPlayer;
  expect(["p1", "p2"]).toContain(starter);
  g.begin();
  expect(g.state.game?.firstPlayer).toBe(starter);
  g.win("p1");
  g.select();
  expect(g.state.chooser).toBe("p2");
  expect(g.state.firstPlayer).toBeUndefined();
  g.begin("p1");
  expect(g.state.game?.firstPlayer).toBe("p1");
});

it("best-of-one post-draw sideboarding returns both players to field selection before the rematch", () => {
  const g = new Match();
  g.state = createMatch({
    ...config(),
    bestOf: 1,
    bestOfOneSideboarding: true,
    competition: {
      eventId: "fixture-A",
      drawnSideboardingAddendum: {
        eventId: "fixture-A",
        document: "Fixture A",
        revision: "1",
        value: true,
      },
    },
  });
  g.act("p1", { type: "chooseFirstPlayer", player: "p2" });
  g.act("p1", { type: "confirmPreparation" });
  g.act("p2", { type: "confirmPreparation" });
  const firstFields = { ...g.state.selected };
  g.draw();
  g.finishSideboarding();
  expect(g.state.phase).toBe("selectBattlefields");
  g.start(firstFields.p1, firstFields.p2);
  expect(g.state.selected).toEqual(firstFields);
  expect(g.state.game?.firstPlayer).toBe("p2");
});
