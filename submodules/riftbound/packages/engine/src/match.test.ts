import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  createMatch,
  applyMatchAction,
  declareMatchGameDraw,
  availableMatchBattlefields,
  projectMatch,
  createGame,
} from "./index.ts";
import type { Action, PlayerId } from "./index.ts";
import {
  Match,
  config,
  deck,
  pool,
  fields,
  champion,
  alternateChampion,
} from "./match-test-helpers.ts";
// Core 488 and Tournament Rules 403, 404, 406, 407.
describe("public match setup and natural game results", () => {
  it("a pre-Radiance ban list survives match reload and sideboarding", () => {
    const list = { ...deck(), battlefields: ["unl-215-219", ...fields.slice(1)] };
    const options = { ...config(), players: [list, list] as const };
    expect(() => createMatch(options)).toThrow("Banned in standard: Star Spring");
    const match = new Match();
    match.state = createMatch({ ...options, banList: "2026-09-18" });
    expect(match.state.banList).toBe("2026-09-18");
    const saved = JSON.stringify(match.state);
    for (const legacySave of [false, true]) {
      match.state = JSON.parse(saved);
      if (legacySave) delete match.state.banList;
      match.start();
      match.win("p1");
      match.act("p1", {
        type: "sideboard",
        main: list.main,
        sideboard: list.sideboard ?? [],
        champion: list.champion,
      });
      match.start();
      expect(match.state.phase).toBe("playing");
    }
  });
  it.each([3, 5] as const)(
    "creates deterministic best-of-%i matches without opening hands before selections commit",
    (best) => {
      const g = new Match(best);
      expect(g.state).toEqual(createMatch(config(best)));
      expect(g.state.game).toBeUndefined();
      expect(g.state.results).toEqual([]);
      expect(g.state.wins).toEqual({ p1: 0, p2: 0 });
      g.select(fields[2], fields[1]);
      expect(g.state.game).toBeUndefined();
      g.act("p1", { type: "chooseFirstPlayer", player: "p2" });
      g.act("p1", { type: "confirmPreparation" });
      expect(g.state.game).toBeUndefined();
      g.act("p2", { type: "confirmPreparation" });
      expect(g.state.game).toMatchObject({
        phase: "mulligan",
        firstPlayer: "p2",
        battlefields: [
          { cardId: fields[2], owner: "p1" },
          { cardId: fields[1], owner: "p2" },
        ],
      });
      expect(g.state.game?.players.p1.hand).toHaveLength(4);
    },
  );
  for (const p of ["p1", "p2"] as const)
    it(`${p}'s battlefield stays private until both selections commit`, () => {
      const g = new Match();
      g.act(p, { type: "selectBattlefield", cardId: fields[1] });
      const opponent = p === "p1" ? "p2" : "p1";
      expect(projectMatch(g.state, p).selected[p]).toBe(fields[1]);
      expect(projectMatch(g.state, opponent).selected).not.toHaveProperty(p);
      expect(projectMatch(g.state, opponent)).not.toHaveProperty("registered");
      g.act(opponent, { type: "selectBattlefield", cardId: fields[2] });
      expect(projectMatch(g.state, opponent).selected[p]).toBe(fields[1]);
    });
  it("rejects foreign fields, duplicate commitments, and confirmation before the starter decision", () => {
    const g = new Match();
    g.reject("p1", { type: "selectBattlefield", cardId: "ogn-294-298" }, "not available");
    g.act("p1", { type: "selectBattlefield", cardId: fields[0] });
    g.reject("p1", { type: "selectBattlefield", cardId: fields[1] }, "committed");
    g.act("p2", { type: "selectBattlefield", cardId: fields[0] });
    g.reject("p1", { type: "confirmPreparation" }, "starting player");
  });
  for (const designated of ["p1", "p2"] as const)
    it(`${designated} alone chooses first or last for the first tournament game`, () => {
      const g = new Match();
      g.state = createMatch({ ...config(), designatedPlayer: designated });
      g.select();
      const opponent = designated === "p1" ? "p2" : "p1";
      g.reject(opponent, { type: "chooseFirstPlayer", player: opponent }, "designated");
      g.act(designated, { type: "chooseFirstPlayer", player: opponent });
      g.reject(designated, { type: "chooseFirstPlayer", player: designated }, "designated");
      g.begin();
      expect(g.state.game?.firstPlayer).toBe(opponent);
    });
  it.each(["p1", "p2"] as const)(
    "high-OPL playoff seed %s may play first or last and the game-one loser chooses next",
    (higher) => {
      const lower = higher === "p1" ? "p2" : "p1";
      const ranks = { p1: 8, p2: 8, [higher]: 1 };
      for (const first of [higher, lower] as const) {
        const g = new Match();
        g.state = createMatch({
          ...config(),
          designatedPlayer: undefined,
          highOplPlayoffRanks: ranks,
        });
        expect(g.state.chooser).toBe(higher);
        g.select();
        g.reject(lower, { type: "chooseFirstPlayer", player: lower }, "designated");
        g.begin(first);
        expect(g.state.game?.firstPlayer).toBe(first);
        g.win(higher);
        g.select();
        g.reject(higher, { type: "chooseFirstPlayer", player: higher }, "designated");
        g.begin(lower);
        expect(g.state.game?.firstPlayer).toBe(lower);
        g.draw();
        g.start();
        expect(g.state.game?.firstPlayer).toBe(lower);
      }
    },
  );
  it("an agreed random draw can designate either duel player and does not choose their starting position", () => {
    for (const [seed, designated] of [
      [1, "p1"],
      [8192, "p2"],
    ] as const) {
      const g = new Match();
      const options = { ...config(), seed, designatedPlayer: undefined };
      g.state = createMatch(options);
      expect(g.state).toEqual(createMatch(options));
      expect(g.state.chooser).toBe(designated);
      expect(g.state.firstPlayer).toBeUndefined();
      const other = designated === "p1" ? "p2" : "p1";
      g.select();
      g.reject(other, { type: "chooseFirstPlayer", player: other }, "designated");
      g.begin(other);
      expect(g.state.game?.firstPlayer).toBe(other);
    }
  });
  it("rejects unresolved playoff ranks and a conflicting designated player", () => {
    for (const p1 of [0, 1.5, 2, NaN]) {
      expect(() => createMatch({ ...config(), highOplPlayoffRanks: { p1, p2: 2 } })).toThrow(
        "distinct positive Swiss ranks",
      );
    }
    expect(() =>
      createMatch({ ...config(), designatedPlayer: "p2", highOplPlayoffRanks: { p1: 1, p2: 8 } }),
    ).toThrow("higher Swiss seed");
    expect(() =>
      createMatch({ ...config(3, "core"), highOplPlayoffRanks: { p1: 1, p2: 8 } }),
    ).toThrow("tournament policy");
  });
  it("routes mulligans through the duel reducer and advances a natural concession exactly once", () => {
    const g = new Match();
    g.start();
    g.act("p1", { type: "gameAction", action: { type: "mulligan", cards: [] } });
    g.act("p2", { type: "gameAction", action: { type: "mulligan", cards: [] } });
    expect(g.state.game?.phase).toBe("main");
    expect(g.state.game?.players.p1.hand).toHaveLength(5);
    g.win("p1");
    expect(g.state.wins).toEqual({ p1: 1, p2: 0 });
    expect(g.state.results).toHaveLength(1);
    g.reject("p2", { type: "gameAction", action: { type: "concede" } }, "No game");
    expect(g.state.results).toHaveLength(1);
  });
  it("makes the previous loser the next tournament chooser", () => {
    const g = new Match();
    g.start();
    g.win("p1");
    expect(g.state.chooser).toBe("p2");
    g.select();
    g.reject("p1", { type: "chooseFirstPlayer", player: "p1" }, "designated");
    g.begin("p2");
    expect(g.state.game?.firstPlayer).toBe("p2");
  });
  it("Core matches determine starters fairly from the seed rather than a previous loser choice", () => {
    const g = new Match(3, "core");
    expect(g.state.chooser).toBeUndefined();
    g.select();
    expect(g.state.firstPlayer).toMatch(/^p[12]$/);
    const copy = new Match(3, "core");
    copy.select();
    expect(copy.state.firstPlayer).toBe(g.state.firstPlayer);
    g.reject("p1", { type: "chooseFirstPlayer", player: "p1" }, "designated");
    g.begin();
    g.win("p1");
    expect(g.state.firstPlayer).toBeUndefined();
    expect(g.state.chooser).toBeUndefined();
    g.select();
    expect(g.state.firstPlayer).toMatch(/^p[12]$/);
  });
  it("resets the duel state and creates fresh opening hands between games", () => {
    const g = new Match();
    g.start();
    const seed = g.state.game?.rng;
    g.win("p1");
    g.start();
    expect(g.state.game).toMatchObject({
      turn: 0,
      phase: "mulligan",
      chain: [],
      triggers: [],
      tasks: [],
      events: [],
    });
    expect(g.state.game?.rng).not.toBe(seed);
    for (const p of ["p1", "p2"] as const) {
      expect(g.state.game?.players[p]).toMatchObject({ points: 0, energy: 0, xp: 0, played: 0 });
      expect(g.state.game?.players[p].hand).toHaveLength(4);
      expect(g.state.game?.players[p].deck).toHaveLength(35);
    }
  });
  it("ends best of three at two game wins and rejects any further game preparation", () => {
    const g = new Match();
    g.start();
    g.win("p1");
    g.start();
    g.win("p1");
    expect(g.state).toMatchObject({ phase: "finished", winner: "p1", wins: { p1: 2, p2: 0 } });
    g.reject("p1", { type: "selectBattlefield", cardId: fields[2] }, "finished");
    expect(declareMatchGameDraw(g.state).ok).toBe(false);
  });
  it("supports the decisive third game of a best-of-three match", () => {
    const g = new Match();
    for (const winner of ["p1", "p2", "p2"] as const) {
      g.start();
      g.win(winner);
    }
    expect(g.state.results.map((r) => r.battlefields?.p1)).toEqual(fields);
    expect(g.state).toMatchObject({ phase: "finished", winner: "p2", wins: { p1: 1, p2: 2 } });
  });
  it("requires selected duel battlefields to belong to the registered decks", () => {
    expect(() =>
      createGame({ players: [deck(), deck()], seed: 7, battlefields: ["ogn-294-298", fields[0]] }),
    ).toThrow("registered deck");
  });
});

describe("battlefield removal and Vendetta best-of-five reuse", () => {
  for (const p of ["p1", "p2"] as const)
    it(`${p} cannot reuse a removed battlefield while an unpresented field remains`, () => {
      const g = new Match(5);
      g.start();
      g.win("p1");
      expect(availableMatchBattlefields(g.state, p)).toEqual(fields.slice(1));
      g.finishSideboarding();
      g.reject(p, { type: "selectBattlefield", cardId: fields[0] }, "not available");
      g.start();
      g.win("p2");
      expect(availableMatchBattlefields(g.state, p)).toEqual([fields[2]]);
      g.finishSideboarding();
      g.reject(p, { type: "selectBattlefield", cardId: fields[1] }, "not available");
    });
  it("permits fourth and fifth games only after all three fields were presented and never a third decisive use", () => {
    const g = new Match(5);
    for (const winner of ["p1", "p2", "p1"] as const) {
      g.start();
      g.win(winner);
    }
    expect(g.state.wins).toEqual({ p1: 2, p2: 1 });
    expect(g.state.phase).toBe("sideboarding");
    expect(availableMatchBattlefields(g.state, "p1")).toEqual(fields);
    g.start(fields[0], fields[2]);
    g.win("p2");
    expect(g.state.wins).toEqual({ p1: 2, p2: 2 });
    expect(availableMatchBattlefields(g.state, "p1")).toEqual(fields.slice(1));
    expect(availableMatchBattlefields(g.state, "p2")).toEqual(fields.slice(0, 2));
    g.finishSideboarding();
    g.reject("p1", { type: "selectBattlefield", cardId: fields[0] }, "not available");
    g.start(fields[1], fields[0]);
    g.win("p1");
    expect(g.state).toMatchObject({ phase: "finished", winner: "p1", wins: { p1: 3, p2: 2 } });
  });
  it("drawn fields count as presented when determining fourth-game reuse eligibility", () => {
    const g = new Match(5, "core");
    g.start(fields[0], fields[0]);
    g.draw();
    g.start(fields[1], fields[1]);
    g.win("p1");
    g.start(fields[2], fields[2]);
    g.win("p2");
    expect(availableMatchBattlefields(g.state, "p1")).toEqual(fields);
    g.start(fields[1], fields[2]);
    expect(g.state.game?.battlefields.map((b) => b.cardId)).toEqual([fields[1], fields[2]]);
  });
  it("Core draw reuse can be deferred to a subsequent game instead of the immediately following one", () => {
    const g = new Match(3, "core");
    g.start(fields[0], fields[0]);
    g.win("p1");
    g.start(fields[1], fields[1]);
    g.draw();
    expect(availableMatchBattlefields(g.state, "p1")).toEqual(fields.slice(1));
    g.start(fields[2], fields[2]);
    g.win("p2");
    expect(availableMatchBattlefields(g.state, "p1")).toEqual([fields[1]]);
    g.start();
    g.win("p1");
    expect(g.state.results).toHaveLength(4);
    expect(g.state.winner).toBe("p1");
  });
});

describe("tournament drawn-game procedures", () => {
  it("a draw awards no game win, preserves the starter, and requires the same battlefields next game", () => {
    const g = new Match();
    g.start(fields[1], fields[2], "p2");
    g.draw();
    expect(g.state.wins).toEqual({ p1: 0, p2: 0 });
    expect(g.state.firstPlayer).toBe("p2");
    expect(g.state.chooser).toBeUndefined();
    for (const p of ["p1", "p2"] as const)
      expect(availableMatchBattlefields(g.state, p)).toEqual([p === "p1" ? fields[1] : fields[2]]);
    g.finishSideboarding();
    g.reject("p1", { type: "selectBattlefield", cardId: fields[0] }, "not available");
    g.start(fields[1], fields[2]);
    expect(g.state.game?.firstPlayer).toBe("p2");
  });
  it("a best-of-three match with a draw can require a fourth game", () => {
    const g = new Match();
    g.start();
    g.win("p1");
    g.start();
    g.draw();
    g.start();
    g.win("p2");
    g.start();
    g.win("p1");
    expect(g.state.results.map((r) => r.battlefields?.p1)).toEqual([
      fields[0],
      fields[1],
      fields[1],
      fields[2],
    ]);
    expect(g.state.results).toHaveLength(4);
    expect(g.state).toMatchObject({ winner: "p1", wins: { p1: 2, p2: 1 } });
  });
  it("repeated drawn games do not consume the only currently required battlefield", () => {
    const g = new Match(5);
    for (let i = 0; i < 4; i++) {
      g.start(fields[0], fields[0]);
      g.draw();
      expect(g.state.wins).toEqual({ p1: 0, p2: 0 });
      expect(availableMatchBattlefields(g.state, "p1")).toEqual([fields[0]]);
    }
    g.start();
    g.win("p1");
    expect(availableMatchBattlefields(g.state, "p1")).toEqual(fields.slice(1));
  });
  it.each(["core", "tournament"] as const)(
    "%s permits games six and seven on the drawn fifth-game fields after special reuse ends",
    (policy) => {
      const g = new Match(5, policy);
      for (const winner of ["p1", "p2", "p1"] as const) {
        g.start();
        g.win(winner);
      }
      const [a, b, c] = fields;
      g.start(a, b);
      g.win("p2");
      g.start(b, c, "p2");
      g.draw();
      for (const previousGames of [5, 6]) {
        g.state = JSON.parse(JSON.stringify(g.state));
        expect(g.state.results).toHaveLength(previousGames);
        expect(g.state.wins).toEqual({ p1: 2, p2: 2 });
        expect(availableMatchBattlefields(g.state, "p1")).toEqual([b]);
        expect(availableMatchBattlefields(g.state, "p2")).toEqual([c]);
        g.finishSideboarding();
        g.reject("p1", { type: "selectBattlefield", cardId: c }, "not available");
        g.reject("p2", { type: "selectBattlefield", cardId: a }, "not available");
        g.start(b, c);
        if (policy === "tournament") expect(g.state.game?.firstPlayer).toBe("p2");
        if (previousGames === 5) g.draw();
      }
      g.win("p1");
      expect(g.state).toMatchObject({ phase: "finished", winner: "p1", wins: { p1: 3, p2: 2 } });
      expect(g.state.results).toHaveLength(7);
    },
  );

  it("Core allows deferred draw reuse in game six after a decisive fifth game", () => {
    const g = new Match(5, "core");
    const [a, b, c] = fields;
    g.start(a, c);
    g.draw();
    g.start(b, b);
    g.draw();
    g.start(c, a);
    g.win("p1");
    g.start(c, a);
    g.win("p2");
    g.start(b, b);
    g.win("p1");
    expect(availableMatchBattlefields(g.state, "p1")).toEqual([a]);
    expect(availableMatchBattlefields(g.state, "p2")).toEqual([c]);
    g.start(a, c);
    g.win("p1");
    expect(g.state).toMatchObject({ phase: "finished", winner: "p1", wins: { p1: 3, p2: 1 } });
    expect(g.state.results).toHaveLength(6);
  });

  it("reports exhausted battlefield choices after two early draws and three decisive tournament games", () => {
    const g = new Match(5);
    for (let i = 0; i < 2; i++) {
      g.start(fields[0], fields[0]);
      g.draw();
    }
    for (const winner of ["p1", "p2", "p1"] as const) {
      g.start();
      g.win(winner);
    }
    expect(g.state.results.map((r) => r.battlefields?.p1)).toEqual([
      fields[0],
      fields[0],
      ...fields,
    ]);
    g.finishSideboarding();
    expect(g.state.wins).toEqual({ p1: 2, p2: 1 });
    for (const player of ["p1", "p2"] as const) {
      expect(projectMatch(g.state, player).availableBattlefields).toEqual([]);
      g.reject(
        player,
        { type: "selectBattlefield", cardId: fields[1] },
        "No registered battlefield is eligible",
      );
    }
  });

  it("draw adjudication rejects setup and a finished match without mutating state", () => {
    const g = new Match();
    const before = structuredClone(g.state),
      r = declareMatchGameDraw(g.state);
    expect(r.ok).toBe(false);
    expect(r.state).toEqual(before);
    expect(g.state).toEqual(before);
  });
});

describe("registered sideboarding between match games", () => {
  for (const player of ["p1", "p2"] as const) {
    it(`${player} cannot sideboard before game one or after a drawn tournament game`, () => {
      const g = new Match();
      g.select();
      const d = g.state.decks[player],
        a = {
          type: "sideboard" as const,
          champion: d.champion,
          main: d.main,
          sideboard: d.sideboard ?? [],
        };
      g.reject(player, a, "first game");
      g.begin();
      g.draw();
      g.select();
      g.reject(player, a, "drawn game");
    });
    it(`${player} exchanges registered cards one for one while preserving the registered list`, () => {
      const g = new Match();
      g.start();
      g.win("p1");
      const registered = structuredClone(g.state.registered[player]),
        old = g.state.decks[player],
        incoming = old.sideboard![2];
      const next = {
        type: "sideboard" as const,
        champion: old.champion,
        main: [incoming, ...old.main.slice(1)],
        sideboard: [...old.sideboard!.slice(0, 2), old.main[0]],
      };
      g.act(player, next);
      expect(g.state.decks[player].main[0]).toBe(incoming);
      expect(g.state.registered[player]).toEqual(registered);
      expect(g.state.decks[player].legend).toBe(registered.legend);
      expect(g.state.decks[player].runes).toEqual(registered.runes);
      expect(g.state.decks[player].battlefields).toEqual(registered.battlefields);
      g.begin();
      expect(
        Object.values(g.state.game!.cards).some((c) => c.owner === player && c.cardId === incoming),
      ).toBe(true);
    });
    it(`${player} may select a new eligible Chosen Champion from the sideboard`, () => {
      const g = new Match();
      g.start();
      g.win("p1");
      const old = g.state.decks[player];
      g.act(player, {
        type: "sideboard",
        champion: alternateChampion,
        main: old.main,
        sideboard: [old.champion, ...old.sideboard!.slice(1)],
      });
      g.begin();
      const id = g.state.game?.players[player].chosenChampion;
      if (!id) throw Error("No chosen champion");
      expect(g.state.game?.cards[id]).toMatchObject({
        cardId: alternateChampion,
        zone: "champion",
      });
    });
  }
  it("rejects an unregistered printing, unequal exchange, and a nonmatching champion", () => {
    const g = new Match();
    g.start();
    g.win("p1");
    const d = g.state.decks.p1;
    g.reject(
      "p1",
      {
        type: "sideboard",
        champion: d.champion,
        main: ["ogn-151a-298", ...d.main.slice(1)],
        sideboard: d.sideboard!,
      },
      "registered Main Deck",
    );
    g.reject(
      "p1",
      {
        type: "sideboard",
        champion: d.champion,
        main: d.main.slice(1),
        sideboard: [...d.sideboard!, d.main[0]],
      },
      "one for one",
    );
    g.reject(
      "p1",
      {
        type: "sideboard",
        champion: "ogs-004-024",
        main: d.main,
        sideboard: [alternateChampion, d.champion, d.sideboard![2]],
      },
      "match the legend",
    );
  });
  it("committed preparation cannot be changed and decklists remain private", () => {
    const g = new Match();
    g.start();
    g.win("p1");
    g.act("p1", { type: "confirmPreparation" });
    const d = g.state.decks.p1;
    g.reject(
      "p1",
      { type: "sideboard", champion: d.champion, main: d.main, sideboard: d.sideboard! },
      "committed",
    );
    const projection = projectMatch(g.state, "p2");
    expect(projection.deck).toEqual(g.state.decks.p2);
    expect(projection).not.toHaveProperty("decks");
    expect(projection).not.toHaveProperty("registered");
    expect(projection.opponentSideboardCount).toBe(3);
  });
  it("a new match uses the original registered configuration, not the previous match's sideboarding", () => {
    const g = new Match();
    g.start();
    g.win("p1");
    const d = g.state.decks.p1;
    g.act("p1", {
      type: "sideboard",
      champion: alternateChampion,
      main: d.main,
      sideboard: [d.champion, ...d.sideboard!.slice(1)],
    });
    const fresh = createMatch({
      ...config(),
      players: [g.state.registered.p1, g.state.registered.p2],
    });
    expect(fresh.decks.p1.champion).toBe(champion);
    expect(fresh.results).toEqual([]);
    expect(fresh.wins).toEqual({ p1: 0, p2: 0 });
  });
});

it("serialized match continuation produces the same game, results, and selections", () => {
  const g = new Match(5);
  g.start();
  g.win("p1");
  g.select();
  const player = g.state.chooser;
  if (!player) throw Error("No chooser");
  const action = { type: "chooseFirstPlayer" as const, player: "p2" as const };
  const saved = applyMatchAction(JSON.parse(JSON.stringify(g.state)), player, action);
  g.act(player, action);
  expect(saved.ok).toBe(true);
  if (saved.ok)
    expect(JSON.parse(JSON.stringify(saved.state))).toEqual(JSON.parse(JSON.stringify(g.state)));
  g.begin();
  const before = g.state;
  const winner = applyMatchAction(JSON.parse(JSON.stringify(before)), "p1", {
    type: "gameAction",
    action: { type: "concede" },
  });
  g.win("p2");
  expect(winner.ok).toBe(true);
  if (winner.ok)
    expect(JSON.parse(JSON.stringify(winner.state))).toEqual(JSON.parse(JSON.stringify(g.state)));
});

it("a natural eight-point hold victory awards one game win through the match action boundary", () => {
  const g = new Match();
  g.start(fields[0], fields[1]);
  const play = (p: PlayerId, action: Action) => g.act(p, { type: "gameAction", action });
  play("p1", { type: "mulligan", cards: [] });
  play("p2", { type: "mulligan", cards: [] });
  for (let i = 0; i < 2; i++) {
    play("p1", { type: "endTurn" });
    play("p2", { type: "endTurn" });
  }
  const state = g.state.game;
  if (!state) throw Error("No game");
  const runes = Object.values(state.cards).filter(
    (c) =>
      c.controller === "p1" &&
      c.zone === "board" &&
      getGameplayCard(c.cardId).kind === "rune" &&
      c.ready,
  );
  expect(runes.length).toBeGreaterThanOrEqual(6);
  for (const rune of runes.slice(0, 6)) play("p1", { type: "rune", card: rune.id, mode: "energy" });
  const chosen = state.players.p1.chosenChampion;
  if (!chosen) throw Error("No champion");
  play("p1", { type: "play", card: chosen });
  play("p1", { type: "endTurn" });
  play("p2", { type: "endTurn" });
  play("p1", { type: "move", cards: [chosen], destination: "battlefield:0" });
  for (let i = 0; i < 2; i++) {
    const p = g.state.game?.priority;
    if (!p) throw Error("No priority");
    play(p, { type: "pass" });
  }
  expect(g.state.game?.players.p1.points).toBe(1);
  for (let i = 0; i < 16 && g.state.phase === "playing"; i++) {
    const p = g.state.game?.turnPlayer;
    if (!p) throw Error("No turn");
    play(p, { type: "endTurn" });
  }
  expect(g.state).toMatchObject({ phase: "sideboarding", wins: { p1: 1, p2: 0 } });
  expect(g.state.game).toMatchObject({
    phase: "finished",
    winner: "p1",
    players: { p1: { points: 8 } },
  });
  expect(g.state.results).toHaveLength(1);
  expect(g.state.results[0].winner).toBe("p1");
});

it("match projections use the duel privacy filter and cannot mutate authoritative state", () => {
  const g = new Match();
  g.start();
  const before = structuredClone(g.state),
    view = projectMatch(g.state, "p1");
  expect(view.game?.players.p1.hand).toHaveLength(4);
  expect(view.game?.players.p2.hand).toBeUndefined();
  view.wins.p1 = 99;
  view.selected.p2 = "changed";
  view.deck.main = [];
  view.results.push({
    number: 99,
    battlefields: { p1: "changed", p2: "changed" },
    firstPlayer: "p1",
  });
  expect(g.state).toEqual(before);
});

it("tournament matches default to Standard legality when the optional format is omitted", () => {
  const registered = deck(),
    oversized = { ...registered, main: [...registered.main, pool[14]] };
  expect(() =>
    createMatch({ ...config(), format: undefined, players: [oversized, registered] }),
  ).toThrow("exactly 40");
  const banned = {
    ...registered,
    battlefields: ["ogn-290-298", ...registered.battlefields.slice(1)],
  };
  expect(() =>
    createMatch({ ...config(), format: undefined, players: [banned, registered] }),
  ).toThrow("Banned in standard");
  const core = createMatch({ ...config(3, "core"), players: [oversized, registered] });
  expect(core.format).toBeUndefined();
  expect(core.registered.p1.main).toHaveLength(40);
});
