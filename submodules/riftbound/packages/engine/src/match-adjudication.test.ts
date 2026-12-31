import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  adjudicateMatch,
  applyMatchAction,
  projectMatch,
  RiftboundTestEngine,
  suggestedActions,
  applyAction,
} from "./index.ts";
import type { MatchAdjudication, PlayerId, PlayerFixture } from "./index.ts";
import { Match, fields, champion, alternateChampion } from "./match-test-helpers.ts";
function judge(g: Match, action: MatchAdjudication) {
  const before = structuredClone(g.state),
    result = adjudicateMatch(g.state, action);
  expect(g.state).toEqual(before);
  if (!result.ok) throw Error(result.error);
  g.state = result.state;
}
function refuse(g: Match, action: MatchAdjudication, text: string) {
  const before = structuredClone(g.state),
    r = adjudicateMatch(g.state, action);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.error).toContain(text);
  expect(g.state).toEqual(before);
  expect(r.state).toEqual(before);
}
function fixture(g: Match, p1: PlayerFixture = {}, p2: PlayerFixture = {}, turn: PlayerId = "p1") {
  // Arrange a mid-game match checkpoint. All subsequent transitions use match/duel APIs.
  const game = new RiftboundTestEngine({ p1, p2 }, fields.slice(0, 2)).state;
  game.turnPlayer = turn;
  game.priority = turn;
  g.state.game = game;
}
function end(g: Match) {
  const p = g.state.game?.turnPlayer;
  if (!p) throw Error("No turn");
  g.act(p, { type: "gameAction", action: { type: "endTurn" } });
}
function settle(g: Match) {
  for (let i = 0; i < 40 && g.state.phase === "playing"; i++) {
    const s = g.state.game;
    if (!s) throw Error("No game");
    if (s.prompt || !s.chain.length) return;
    g.act(s.priority, { type: "gameAction", action: { type: "pass" } });
  }
}
// October Tournament Rules 403.9–11, 406.1.c, 408.2–4.
// https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/861752822d217edf37d9febaeaf77a7d924c1bb6.pdf
describe("trusted game-loss adjudication", () => {
  for (const loser of ["p1", "p2"] as const) {
    it(`${loser}'s penalty before battlefield reveal awards a win without consuming hidden fields`, () => {
      const g = new Match();
      g.act("p1", { type: "selectBattlefield", cardId: fields[0] });
      judge(g, { type: "gameLoss", loser });
      const winner = loser === "p1" ? "p2" : "p1";
      expect(g.state.wins[winner]).toBe(1);
      expect(g.state.results[0]).toMatchObject({ number: 1, reason: "gameLoss", winner });
      expect(g.state.results[0].battlefields).toBeUndefined();
      expect(projectMatch(g.state, "p1").availableBattlefields).toEqual(fields);
      expect(g.state.chooser).toBe(loser);
      g.select(fields[0], fields[0]);
      const d = g.state.decks[loser];
      g.reject(
        loser,
        { type: "sideboard", champion: d.champion, main: d.main, sideboard: d.sideboard ?? [] },
        "skipped first game",
      );
      g.begin();
    });
    it(`${loser}'s penalty after battlefield reveal consumes both fields even before a starter is chosen`, () => {
      const g = new Match();
      g.select(fields[1], fields[2]);
      judge(g, { type: "gameLoss", loser });
      expect(g.state.results[0].battlefields).toEqual({ p1: fields[1], p2: fields[2] });
      expect(projectMatch(g.state, "p1").availableBattlefields).not.toContain(fields[1]);
      expect(projectMatch(g.state, "p2").availableBattlefields).not.toContain(fields[2]);
      g.select();
      const d = g.state.decks.p1;
      g.reject(
        "p1",
        { type: "sideboard", champion: d.champion, main: d.main, sideboard: d.sideboard ?? [] },
        "skipped first game",
      );
    });
    it(`${loser}'s penalty in a running game ends the duel and prevents double counting`, () => {
      const g = new Match();
      g.start();
      judge(g, { type: "gameLoss", loser });
      const winner = loser === "p1" ? "p2" : "p1";
      expect(g.state.game).toMatchObject({ phase: "finished", winner });
      expect(g.state.results).toHaveLength(1);
      expect(g.state.wins[winner]).toBe(1);
      g.reject(loser, { type: "gameAction", action: { type: "concede" } }, "No game");
      g.start();
      const d = g.state.decks.p1;
      expect(g.state.sideboardingLocked).toBe(false);
      expect(d.champion).toBe(champion);
    });
  }
  it("a second penalty can decide the match without creating a game", () => {
    const g = new Match();
    judge(g, { type: "gameLoss", loser: "p2" });
    judge(g, { type: "gameLoss", loser: "p2" });
    expect(g.state).toMatchObject({ phase: "finished", winner: "p1", wins: { p1: 2, p2: 0 } });
    expect(g.state.game).toBeUndefined();
    expect(g.state.results).toHaveLength(2);
    refuse(g, { type: "gameLoss", loser: "p1" }, "finished");
  });
  it("does not apply tournament game-loss policy to a Core match", () => {
    const g = new Match(3, "core");
    refuse(g, { type: "gameLoss", loser: "p1" }, "tournament policy");
  });
});

describe("restart without another match game or sideboard window", () => {
  it("keeps current deck, Chosen Champion, fields and starter while resetting the duel", () => {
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
    g.select(fields[2], fields[1]);
    g.begin("p2");
    g.act("p2", { type: "gameAction", action: { type: "mulligan", cards: [] } });
    g.act("p1", { type: "gameAction", action: { type: "mulligan", cards: [] } });
    const before = structuredClone(g.state),
      rng = g.state.game?.rng;
    judge(g, { type: "restartGame" });
    expect(g.state.results).toEqual(before.results);
    expect(g.state.wins).toEqual(before.wins);
    expect(g.state.decks).toEqual(before.decks);
    expect(g.state.registered).toEqual(before.registered);
    expect(g.state.game?.rng).not.toBe(rng);
    expect(g.state.game).toMatchObject({
      phase: "mulligan",
      turn: 0,
      firstPlayer: "p2",
      battlefields: [{ cardId: fields[2] }, { cardId: fields[1] }],
    });
    const id = g.state.game?.players.p1.chosenChampion;
    if (!id) throw Error("No champion");
    expect(g.state.game?.cards[id].cardId).toBe(alternateChampion);
    g.reject(
      "p1",
      { type: "sideboard", champion: d.champion, main: d.main, sideboard: d.sideboard! },
      "Finish battlefield",
    );
  });
  it("preserves the announced timed-round countdown across a restart", () => {
    const g = new Match();
    g.start();
    fixture(g);
    judge(g, { type: "roundTime", mode: "swiss" });
    end(g);
    expect(g.state.game?.roundEnd?.remainingTurns).toBe(3);
    judge(g, { type: "restartGame" });
    expect(g.state.game).toMatchObject({ phase: "mulligan", roundEnd: { remainingTurns: 3 } });
  });
  it("refuses a restart when there is no running game", () => {
    const g = new Match();
    refuse(g, { type: "restartGame" }, "No unresolved game");
    g.start();
    g.win("p1");
    refuse(g, { type: "restartGame" }, "No unresolved game");
  });
});

describe("Swiss round-time procedures", () => {
  for (const turn of ["p1", "p2"] as const)
    for (const scores of [
      [0, 0],
      [1, 0],
      [0, 1],
      [2, 0],
      [0, 2],
      [4, 1],
    ] as const) {
      it(`${turn}'s turn plus three more finish with ${scores[0]}-${scores[1]} points`, () => {
        const g = new Match();
        g.start();
        fixture(g, { points: scores[0] }, { points: scores[1] }, turn);
        const initialTurn = g.state.game!.turn;
        judge(g, { type: "roundTime", mode: "swiss" });
        expect(projectMatch(g.state, turn).game?.roundEnd).toMatchObject({ remainingTurns: 4 });
        for (let i = 0; i < 3; i++) {
          end(g);
          expect(g.state.phase).toBe("playing");
          expect(g.state.game?.roundEnd?.remainingTurns).toBe(3 - i);
        }
        end(g);
        expect(g.state.phase).toBe("finished");
        expect(g.state.game?.turn).toBe(initialTurn + 3);
        expect(g.state.results).toHaveLength(1);
        const difference = scores[0] - scores[1],
          winner = Math.abs(difference) < 2 ? undefined : difference > 0 ? "p1" : "p2";
        expect(g.state.winner).toBe(winner);
        expect(g.state.game?.winner).toBe(winner);
        expect(g.state.wins).toEqual({ p1: winner === "p1" ? 1 : 0, p2: winner === "p2" ? 1 : 0 });
      });
    }
  it("stops before an extra Beginning Phase can award the next hold point", () => {
    const g = new Match();
    g.start();
    fixture(g, {}, { board: [{ cardId: champion, location: "battlefield:0" }] });
    judge(g, { type: "roundTime", mode: "swiss" });
    for (let i = 0; i < 4; i++) end(g);
    expect(g.state.game?.players.p2.points).toBe(2);
    expect(g.state.game?.turnPlayer).toBe("p2");
    expect(g.state.winner).toBe("p2");
    expect(g.state.game?.events.filter((e) => e.type === "hold")).toHaveLength(2);
  });
  it("counts Time Warp's additional turns as played turns instead of requiring alternation", () => {
    const g = new Match();
    g.start();
    const runeIds = [
      "ogn-007-298",
      "ogn-042-298",
      "ogn-089-298",
      "ogn-126-298",
      "ogn-166-298",
      "ogn-214-298",
    ];
    const warp = "ogn-122-298";
    fixture(g, {
      hand: [warp, warp],
      board: runeIds.flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId }))),
    });
    for (let i = 0; i < 2; i++) {
      const cost = getGameplayCard(warp).cost;
      for (let n = 0; n < cost.energy; n++) {
        const rune = Object.values(g.state.game!.cards).find(
          (c) => c.zone === "board" && c.ready && getGameplayCard(c.cardId).kind === "rune",
        );
        if (!rune) throw Error("No ready rune");
        g.act("p1", {
          type: "gameAction",
          action: { type: "rune", card: rune.id, mode: "energy" },
        });
      }
      for (let n = 0; n < cost.power; n++) {
        const rune = Object.values(g.state.game!.cards).find(
          (c) =>
            c.zone === "board" &&
            getGameplayCard(c.cardId).kind === "rune" &&
            getGameplayCard(c.cardId).domains.includes(cost.domains[0]),
        );
        if (!rune) throw Error("No domain rune");
        g.act("p1", { type: "gameAction", action: { type: "rune", card: rune.id, mode: "power" } });
      }
      const id = g.state.game!.players.p1.hand.find(
        (id) => g.state.game!.cards[id].cardId === warp,
      );
      if (!id) throw Error("No Time Warp");
      g.act("p1", { type: "gameAction", action: { type: "play", card: id } });
      settle(g);
    }
    expect(g.state.game?.additionalTurns).toEqual(["p1", "p1"]);
    judge(g, { type: "roundTime", mode: "swiss" });
    const order: PlayerId[] = [];
    for (let i = 0; i < 4; i++) {
      order.push(g.state.game!.turnPlayer);
      end(g);
    }
    expect(order).toEqual(["p1", "p1", "p1", "p2"]);
    expect(g.state.phase).toBe("finished");
    expect(g.state.game?.turn).toBe(4);
  });
  it("finishes a pending Ending Step before consuming the current turn", () => {
    const g = new Match();
    g.start();
    fixture(g, { board: [{ cardId: "ogn-073-298", location: "battlefield:0" }] });
    end(g);
    expect(g.state.game?.prompt?.type).toBe("targets");
    judge(g, { type: "roundTime", mode: "swiss" });
    g.act("p1", { type: "gameAction", action: { type: "chooseTargets", targets: [[]] } });
    expect(g.state.game?.roundEnd?.remainingTurns).toBe(4);
    settle(g);
    expect(g.state.game?.roundEnd?.remainingTurns).toBe(3);
  });
  for (const ahead of ["p1", "p2"] as const)
    it(`uses ${ahead}'s previous game lead when the timed game is drawn`, () => {
      const g = new Match();
      g.start();
      g.win(ahead);
      g.start();
      fixture(g, { points: 1 }, { points: 0 });
      judge(g, { type: "roundTime", mode: "swiss" });
      for (let i = 0; i < 4; i++) end(g);
      expect(g.state.winner).toBe(ahead);
      expect(g.state.results.at(-1)?.winner).toBeUndefined();
    });
  it("finishes the match immediately if a natural concession ends the current timed game", () => {
    const g = new Match();
    g.start();
    judge(g, { type: "roundTime", mode: "swiss" });
    g.win("p2");
    expect(g.state).toMatchObject({ phase: "finished", winner: "p2", wins: { p1: 0, p2: 1 } });
  });
  for (const position of ["select", "prepare"] as const)
    it(`starts no Swiss game if time expires during ${position}`, () => {
      const g = new Match();
      if (position === "prepare") g.select();
      judge(g, { type: "roundTime", mode: "swiss" });
      expect(g.state.phase).toBe("finished");
      expect(g.state.winner).toBeUndefined();
      expect(g.state.game).toBeUndefined();
      g.reject("p1", { type: "confirmPreparation" }, "finished");
    });
  it("uses existing game wins when time expires between games", () => {
    const g = new Match();
    g.start();
    g.win("p1");
    judge(g, { type: "roundTime", mode: "swiss" });
    expect(g.state.winner).toBe("p1");
    expect(g.state.results).toHaveLength(1);
  });
  it("rejects a duplicate time announcement or Core round timer atomically", () => {
    const g = new Match();
    g.start();
    judge(g, { type: "roundTime", mode: "swiss" });
    refuse(g, { type: "roundTime", mode: "swiss" }, "already announced");
    const core = new Match(3, "core");
    refuse(core, { type: "roundTime", mode: "swiss" }, "tournament policy");
  });
  it("resumes the remaining countdown identically from JSON", () => {
    const g = new Match();
    g.start();
    fixture(g);
    judge(g, { type: "roundTime", mode: "swiss" });
    end(g);
    const state = JSON.parse(JSON.stringify(g.state)),
      p = g.state.game!.turnPlayer;
    const resumed = applyMatchAction(state, p, { type: "gameAction", action: { type: "endTurn" } });
    end(g);
    expect(resumed.ok).toBe(true);
    if (resumed.ok)
      expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(
        JSON.parse(JSON.stringify(g.state)),
      );
  });
});

describe("timed elimination and sudden death", () => {
  for (const [a, b] of [
    [1, 0],
    [0, 1],
  ] as const)
    it(`a ${a}-${b} point lead wins the elimination game after the allowed turns`, () => {
      const g = new Match();
      g.start();
      fixture(g, { points: a }, { points: b });
      judge(g, { type: "roundTime", mode: "elimination" });
      for (let i = 0; i < 4; i++) end(g);
      expect(g.state.phase).toBe("finished");
      expect(g.state.winner).toBe(a > b ? "p1" : "p2");
    });
  it("a tied timed game ends the match if a player already leads on game wins", () => {
    const g = new Match();
    g.start();
    g.win("p2");
    g.start();
    fixture(g);
    judge(g, { type: "roundTime", mode: "elimination" });
    for (let i = 0; i < 4; i++) end(g);
    expect(g.state.phase).toBe("finished");
    expect(g.state.winner).toBe("p2");
    expect(g.state.results.at(-1)?.winner).toBeUndefined();
  });
  it("continues tied scores and tied game wins until the next actual point", () => {
    const g = new Match();
    g.start();
    fixture(g, { board: [{ cardId: champion }] });
    judge(g, { type: "roundTime", mode: "elimination" });
    for (let i = 0; i < 4; i++) end(g);
    expect(g.state.phase).toBe("playing");
    expect(g.state.game?.winOnNextPoint).toBe(true);
    expect(g.state.game?.roundEnd).toBeUndefined();
    const id = Object.values(g.state.game!.cards).find((c) => c.cardId === champion)!.id;
    g.act("p1", {
      type: "gameAction",
      action: { type: "move", cards: [id], destination: "battlefield:0" },
    });
    expect(g.state.phase).toBe("playing");
    g.act("p1", { type: "gameAction", action: { type: "pass" } });
    g.act("p2", { type: "gameAction", action: { type: "pass" } });
    expect(g.state).toMatchObject({ phase: "finished", winner: "p1", wins: { p1: 1, p2: 0 } });
  });
  it("sudden death retains the Final Point restriction when one conquest draws instead of gaining", () => {
    const g = new Match();
    g.start();
    fixture(g, { points: 7, board: [{ cardId: champion }] }, { points: 7 });
    g.state.game!.winOnNextPoint = true;
    const id = Object.values(g.state.game!.cards).find((c) => c.cardId === champion)!.id,
      before = g.state.game!.players.p1.hand.length;
    g.act("p1", {
      type: "gameAction",
      action: { type: "move", cards: [id], destination: "battlefield:0" },
    });
    g.act("p1", { type: "gameAction", action: { type: "pass" } });
    g.act("p2", { type: "gameAction", action: { type: "pass" } });
    expect(g.state.phase).toBe("playing");
    expect(g.state.game?.players.p1.points).toBe(7);
    expect(g.state.game?.players.p1.hand).toHaveLength(before + 1);
    expect(g.state.winner).toBeUndefined();
  });
  it("a tied match between games starts a new game with five additional turns after its first turn", () => {
    const g = new Match();
    g.start();
    g.win("p1");
    g.start();
    g.win("p2");
    judge(g, { type: "roundTime", mode: "elimination" });
    expect(g.state.roundEnd).toMatchObject({ tiebreakGame: true });
    g.start();
    expect(g.state.game?.roundEnd?.remainingTurns).toBe(6);
    g.act("p1", { type: "gameAction", action: { type: "mulligan", cards: [] } });
    g.act("p2", { type: "gameAction", action: { type: "mulligan", cards: [] } });
    for (let i = 0; i < 5; i++) {
      end(g);
      expect(g.state.game?.winOnNextPoint).not.toBe(true);
    }
    end(g);
    expect(g.state.phase).toBe("playing");
    expect(g.state.game?.winOnNextPoint).toBe(true);
  });
  it("a timed game win that ties the match leads to the five-extra-turn tiebreak game", () => {
    const g = new Match();
    g.start();
    g.win("p1");
    g.start();
    fixture(g, { points: 0 }, { points: 1 });
    judge(g, { type: "roundTime", mode: "elimination" });
    for (let i = 0; i < 4; i++) end(g);
    expect(g.state).toMatchObject({
      phase: "sideboarding",
      wins: { p1: 1, p2: 1 },
      roundEnd: { tiebreakGame: true },
    });
    g.start();
    expect(g.state.game?.roundEnd?.remainingTurns).toBe(6);
  });
});

it("the duel boundary exposes no playable actions after a Swiss countdown has stopped", () => {
  const h = new RiftboundTestEngine(),
    state = h.state;
  state.roundEnd = { totalTurns: 1, remainingTurns: 1 };
  const result = applyAction(state, "p1", { type: "endTurn" });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(result.error);
  expect(result.state.roundEnd?.reached).toBe(true);
  expect([...suggestedActions(result.state, "p1")]).toEqual([]);
  expect(applyAction(result.state, "p1", { type: "endTurn" }).ok).toBe(false);
});

it("a natural hold victory before the timed turn limit finishes the match immediately", () => {
  const g = new Match();
  g.start();
  fixture(g, {}, { points: 7, board: [{ cardId: champion, location: "battlefield:0" }] });
  judge(g, { type: "roundTime", mode: "swiss" });
  end(g);
  expect(g.state).toMatchObject({ phase: "finished", winner: "p2", wins: { p1: 0, p2: 1 } });
  expect(g.state.game?.players.p2.points).toBe(8);
  expect(g.state.game?.roundEnd?.remainingTurns).toBe(3);
});

it("a time announcement during opening mulligans does not spend an extra turn", () => {
  const g = new Match();
  g.start();
  judge(g, { type: "roundTime", mode: "swiss" });
  g.act("p1", { type: "gameAction", action: { type: "mulligan", cards: [] } });
  g.act("p2", { type: "gameAction", action: { type: "mulligan", cards: [] } });
  expect(g.state.game?.roundEnd?.remainingTurns).toBe(4);
  for (let i = 0; i < 4; i++) end(g);
  expect(g.state.phase).toBe("finished");
  expect(g.state.game?.turn).toBe(4);
});

for (const winner of ["p1", "p2"] as const)
  it(`${winner}'s game-win lead ends a timed elimination match between games`, () => {
    const g = new Match();
    g.start();
    g.win(winner);
    judge(g, { type: "roundTime", mode: "elimination" });
    expect(g.state).toMatchObject({ phase: "finished", winner });
    expect(g.state.results).toHaveLength(1);
  });

it("a game-loss penalty ends the current timed Swiss match without another turn", () => {
  const g = new Match();
  g.start();
  fixture(g);
  judge(g, { type: "roundTime", mode: "swiss" });
  judge(g, { type: "gameLoss", loser: "p1" });
  expect(g.state).toMatchObject({ phase: "finished", winner: "p2", wins: { p1: 0, p2: 1 } });
  expect(g.state.results[0].reason).toBe("gameLoss");
  expect(g.state.game?.turn).toBe(1);
});

it("a sudden-death hold point can win before any Main Phase action is available", () => {
  const g = new Match();
  g.start();
  fixture(g, {}, { board: [{ cardId: champion, location: "battlefield:0" }] });
  g.state.game!.winOnNextPoint = true;
  end(g);
  expect(g.state).toMatchObject({ phase: "sideboarding", wins: { p1: 0, p2: 1 } });
  expect(g.state.game).toMatchObject({
    phase: "finished",
    winner: "p2",
    players: { p2: { points: 1 } },
  });
});

it("an adjudicated restart preserves a sudden-death game's rules", () => {
  const g = new Match();
  g.start();
  fixture(g);
  judge(g, { type: "roundTime", mode: "elimination" });
  for (let i = 0; i < 4; i++) end(g);
  expect(g.state.game?.winOnNextPoint).toBe(true);
  judge(g, { type: "restartGame" });
  expect(g.state.game).toMatchObject({ phase: "mulligan", winOnNextPoint: true });
  expect(g.state.results).toEqual([]);
  expect(g.state.game?.roundEnd).toBeUndefined();
});

it("point prevention does not become a sudden-death win merely because a battlefield was scored", () => {
  const g = new Match();
  g.start();
  fixture(
    g,
    { board: [{ cardId: champion }] },
    { board: [{ cardId: "sfd-060-221", location: "battlefield:1" }] },
  );
  g.state.game!.winOnNextPoint = true;
  const id = Object.values(g.state.game!.cards).find((c) => c.cardId === champion)!.id;
  g.act("p1", {
    type: "gameAction",
    action: { type: "move", cards: [id], destination: "battlefield:0" },
  });
  g.act("p1", { type: "gameAction", action: { type: "pass" } });
  g.act("p2", { type: "gameAction", action: { type: "pass" } });
  expect(g.state.phase).toBe("playing");
  expect(g.state.game?.players.p1.points).toBe(0);
  expect(g.state.game?.winner).toBeUndefined();
  expect(g.state.game?.events.filter((e) => e.type === "conquer")).toHaveLength(1);
});

it("a round-time announcement survives a suspended replacement decision and JSON replay", () => {
  const g = new Match();
  g.start();
  const spell = "ogn-123-298",
    cost = getGameplayCard(spell).cost;
  fixture(
    g,
    {
      hand: [spell],
      runeDeck: ["ogn-089-298"],
      board: Array.from({ length: 12 }, () => ({ cardId: "ogn-089-298" })),
    },
    {
      board: [
        { cardId: "ogn-077-298" },
        { cardId: "ogn-044-298", location: "battlefield:0" },
        { cardId: "ogn-044-298", location: "battlefield:0" },
      ],
    },
  );
  for (let i = 0; i < cost.energy; i++) {
    const rune = Object.values(g.state.game!.cards).find(
      (c) => c.zone === "board" && c.ready && c.cardId === "ogn-089-298",
    );
    if (!rune) throw Error("No rune");
    g.act("p1", { type: "gameAction", action: { type: "rune", card: rune.id, mode: "energy" } });
  }
  for (let i = 0; i < cost.power; i++) {
    const rune = Object.values(g.state.game!.cards).find(
      (c) => c.zone === "board" && c.cardId === "ogn-089-298",
    );
    if (!rune) throw Error("No rune");
    g.act("p1", { type: "gameAction", action: { type: "rune", card: rune.id, mode: "power" } });
  }
  const id = g.state.game!.players.p1.hand[0];
  g.act("p1", { type: "gameAction", action: { type: "play", card: id } });
  settle(g);
  expect(g.state.game?.prompt?.type).toBe("deathReplacement");
  expect(g.state.game?.suspendedAction).toBeDefined();
  const owedRune = g.state.game!.players.p1.runeDeck[0];
  judge(g, {
    type: "correctMissedRunes",
    player: "p1",
    incidentId: "before-draw",
    gameNumber: 1,
    incidentTurn: 1,
    ready: 0,
    exhausted: 1,
  });
  expect(g.state.runeCorrections?.[0].outcome).toBe("pending");
  const owedCard = g.state.game!.players.p1.deck[0];
  judge(g, {
    type: "correctMissedDraws",
    player: "p1",
    incidentId: "before-replacement",
    gameNumber: 1,
    incidentTurn: 1,
    confirmedCount: 1,
  });
  expect(g.state.drawCorrections?.[0].outcome).toBe("pending");
  expect(g.state.game!.players.p1.hand).not.toContain(owedCard);
  judge(g, {
    type: "correctMissedScore",
    gameNumber: 1,
    incidentTurn: 1,
    player: "p1",
    method: "hold",
    incidentId: "pre-spell",
    confirmedTotal: 1,
  });
  judge(g, { type: "roundTime", mode: "swiss" });
  const prompt = g.state.game?.prompt;
  if (prompt?.type !== "deathReplacement") throw Error("No replacement");
  const option = prompt.options[0];
  const action = {
    type: "gameAction" as const,
    action: { type: "chooseDeathReplacement" as const, unit: option.unit, replacement: option.id },
  };
  const resumed = applyMatchAction(JSON.parse(JSON.stringify(g.state)), prompt.player, action);
  g.act(prompt.player, action);
  expect(resumed.ok).toBe(true);
  if (resumed.ok)
    expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(JSON.parse(JSON.stringify(g.state)));
  settle(g);
  expect(g.state.game?.suspendedAction).toBeUndefined();
  expect(g.state.drawCorrections?.[0].outcome).toBe("applied");
  expect(g.state.game!.players.p1.hand).toContain(owedCard);
  expect(g.state.game!.cards[owedRune]).toMatchObject({ zone: "board", ready: false });
  expect(
    g.state
      .game!.events.filter((e) => e.player === "p1" && (e.type === "draw" || e.type === "channel"))
      .slice(-2)
      .map((e) => e.type),
  ).toEqual(["channel", "draw"]);
  expect(g.state.game?.players.p1.points).toBe(1);
  expect(g.state.game?.roundEnd?.remainingTurns).toBe(4);
  for (let i = 0; i < 4; i++) end(g);
  expect(g.state.phase).toBe("finished");
});

describe("702.3 missed battlefield scoring", () => {
  const report = {
    type: "correctMissedScore",
    incidentId: "field-1",
    gameNumber: 1,
    incidentTurn: 1,
    player: "p1",
    method: "conquer",
    confirmedTotal: 4,
  } as const;
  it("restores the confirmed score during the opposing turn without scoring the battlefield a second time", () => {
    const m = new Match();
    m.start();
    fixture(m, { points: 3 });
    end(m);
    const game = m.state.game!;
    expect(game.turnPlayer).toBe("p2");
    judge(m, report);
    expect(m.state.game!.players.p1.points).toBe(4);
    expect(m.state.game!.events).toEqual(game.events);
    expect(m.state.game!.players.p1.scored).toEqual(game.players.p1.scored);
    for (const viewer of ["p1", "p2"] as const)
      expect(projectMatch(m.state, viewer).scoreCorrections).toMatchObject([
        { previous: 3, confirmedTotal: 4, outcome: "corrected" },
      ]);
    refuse(m, report, "new scoring incident");
  });
  it("continues with the recorded score when the total is uncertain or the incident player's next turn has begun", () => {
    const m = new Match();
    m.start();
    fixture(m, { points: 3 });
    judge(m, { ...report, confirmedTotal: null });
    end(m);
    end(m);
    judge(m, { ...report, incidentId: "field-2" });
    expect(m.state.game!.players.p1.points).toBe(3);
    expect(m.state.scoreCorrections?.map((c) => c.outcome)).toEqual(["continued", "continued"]);
    refuse(m, { ...report, incidentId: "bad-turn", incidentTurn: 4 }, "turn that has begun");
    refuse(m, { ...report, incidentId: "wrong-game", gameNumber: 2 }, "active tournament game");
  });
  it("a confirmed missed hold at the victory score advances the match exactly once", () => {
    const m = new Match();
    m.start();
    fixture(m, { points: 6 });
    const target = projectMatch(m.state, "p1").game!.victoryScore;
    judge(m, { ...report, method: "hold", confirmedTotal: target - 1 });
    expect(m.state.wins.p1).toBe(0);
    judge(m, { ...report, method: "hold", incidentId: "last-hold", confirmedTotal: target });
    expect(m.state.wins.p1).toBe(1);
    expect(m.state.results.at(-1)).toMatchObject({ winner: "p1" });
    expect(m.state.game!.events.filter((e) => e.type === "won")).toHaveLength(1);
  });
});

it("players reconcile an announced score discrepancy and acknowledge the written score without changing points", () => {
  const m = new Match();
  m.start();
  fixture(m, { points: 3 });
  m.act("p2", { type: "announceTracker", subject: "p1", tracker: "score", value: 4 });
  const announcement = {
    id: 1,
    speaker: "p2",
    subject: "p1",
    tracker: "score",
    recorded: 3,
    announced: 4,
  };
  for (const viewer of ["p1", "p2"] as const)
    expect(projectMatch(m.state, viewer).trackerAnnouncements).toMatchObject([announcement]);
  m.reject(
    "p1",
    { type: "respondToTracker", id: 1, response: "acknowledgeRecorded" },
    "Resolve the discrepancy",
  );
  m.act("p2", { type: "respondToTracker", id: 1, response: "acceptRecorded" });
  m.act("p1", { type: "respondToTracker", id: 1, response: "acknowledgeRecorded" });
  expect(m.state.game!.players.p1.points).toBe(3);
  expect(projectMatch(m.state, "p2").trackerAnnouncements![0].response).toBe("acknowledged");
});

it("an unresolved floating energy discrepancy calls a judge and preserves the resources and both players' priority window", () => {
  const m = new Match();
  m.start();
  fixture(m, { board: [{ cardId: "ogn-089-298" }] });
  const rune = Object.values(m.state.game!.cards).find((c) => c.cardId === "ogn-089-298")!;
  m.act("p1", { type: "gameAction", action: { type: "rune", card: rune.id, mode: "energy" } });
  m.act("p1", { type: "announceTracker", subject: "p1", tracker: "energy", value: 2 });
  const before = structuredClone(m.state.game);
  m.act("p2", { type: "respondToTracker", id: 1, response: "callJudge" });
  expect(projectMatch(m.state, "p1").trackerAnnouncements![0]).toMatchObject({
    recorded: 1,
    announced: 2,
    judgeCallId: 1,
  });
  m.reject("p1", { type: "gameAction", action: { type: "endTurn" } }, "paused for a judge");
  judge(m, { type: "resolveJudgeCall", callId: 1, authority: "floorJudge", durationMs: 30000 });
  expect(m.state.game).toEqual(before);
  end(m);
  expect(m.state.game!.turnPlayer).toBe("p2");
});

it("a confirmed missed point ends elimination sudden death below the normal victory score", () => {
  const m = new Match();
  m.start();
  fixture(m, { points: 2 }, { points: 2 });
  judge(m, { type: "roundTime", mode: "elimination" });
  for (let turn = 0; turn < 4; turn++) end(m);
  expect(m.state.game!.winOnNextPoint).toBe(true);
  judge(m, {
    type: "correctMissedScore",
    incidentId: "first-hold",
    method: "hold",
    gameNumber: 1,
    incidentTurn: m.state.game!.turn,
    player: "p1",
    confirmedTotal: 3,
  });
  expect(m.state).toMatchObject({ phase: "finished", winner: "p1", wins: { p1: 1, p2: 0 } });
});

it("both players can acknowledge the final score change after a natural hold wins the match", () => {
  const m = new Match();
  m.start();
  m.win("p2");
  m.start();
  fixture(m, {}, { points: 7, board: [{ cardId: champion, location: "battlefield:0" }] });
  end(m);
  expect(m.state.phase).toBe("finished");
  for (const viewer of ["p1", "p2"] as const) {
    expect(projectMatch(m.state, viewer).scoreChanges).toMatchObject([
      { id: 1, gameNumber: 2, player: "p2", previous: 7, total: 8 },
    ]);
    m.act(viewer, { type: "acknowledgeScoreChange", id: 1 });
  }
  expect(projectMatch(m.state, "p1").scoreChanges![0].acknowledgedBy).toEqual(["p1", "p2"]);
  m.reject("p1", { type: "acknowledgeScoreChange", id: 1 }, "unacknowledged");
});

it("both seats can reconcile Daughter's spell-only Power and see its immediate payment without disclosing a hidden card", () => {
  const m = new Match();
  m.start();
  fixture(m, {
    legend: "ogn-247-298",
    hand: ["ogn-050-298"],
    board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-042-298" }, { cardId: "ogn-042-298" }],
  });
  const instance = (cardId: string) =>
    Object.values(m.state.game!.cards).find((c) => c.cardId === cardId && c.zone !== "deck")!.id;
  m.act("p1", {
    type: "gameAction",
    action: { type: "activate", card: instance("ogn-247-298"), ability: 0 },
  });
  m.act("p2", {
    type: "announceTracker",
    subject: "p1",
    tracker: "universal",
    pool: "spell",
    value: 1,
  });
  m.act("p1", { type: "respondToTracker", id: 1, response: "acknowledgeRecorded" });
  m.reject(
    "p1",
    { type: "announceTracker", subject: "p1", tracker: "energy", pool: "gear", value: 1 },
    "Unknown Energy pool",
  );
  for (const rune of Object.values(m.state.game!.cards).filter((c) => c.cardId === "ogn-042-298")) {
    m.act("p1", { type: "gameAction", action: { type: "rune", card: rune.id, mode: "energy" } });
  }
  m.act("p1", {
    type: "gameAction",
    action: { type: "play", card: instance("ogn-050-298"), targets: [[instance("ogn-219-298")]] },
  });
  for (const viewer of ["p1", "p2"] as const) {
    const view = projectMatch(m.state, viewer);
    expect(view.trackerAnnouncements?.[0]).toMatchObject({
      pool: "spell",
      tracker: "universal",
      recorded: 1,
      response: "acknowledged",
    });
    expect(view.game!.moveLog.at(-1)?.public.text).toContain(
      "Spent 2 energy and 1 universal power (spells only)",
    );
    expect(view.game!.players.p1.spellPower.universal).toBe(0);
    expect(view.game!.events.filter((e) => e.type === "resourcesSpent")).toEqual([
      {
        type: "resourcesSpent",
        sequence: expect.any(Number),
        player: "p1",
        payment: [
          { pool: "general", resource: "energy", amount: 2 },
          { pool: "spell", resource: "universal", amount: 1 },
        ],
      },
    ]);
  }
});

it("Butcher converts two Power into unit-only Energy and both players can trace the next unit's payment", () => {
  const m = new Match();
  m.start();
  fixture(m, {
    legend: "ven-141-166",
    hand: ["ogn-136-298"],
    board: [{ cardId: "ogn-126-298" }, { cardId: "ogn-126-298" }],
  });
  const game = m.state.game!;
  for (const rune of Object.values(game.cards).filter(
    (c) => c.zone === "board" && c.cardId === "ogn-126-298",
  ))
    m.act("p1", { type: "gameAction", action: { type: "rune", card: rune.id, mode: "power" } });
  m.act("p1", {
    type: "gameAction",
    action: {
      type: "activate",
      card: Object.values(game.cards).find((c) => c.zone === "legend")!.id,
      ability: 0,
    },
  });
  m.act("p1", {
    type: "announceTracker",
    subject: "p1",
    tracker: "energy",
    pool: "unit",
    value: 2,
  });
  m.act("p2", { type: "respondToTracker", id: 1, response: "acknowledgeRecorded" });
  m.act("p1", {
    type: "gameAction",
    action: { type: "play", card: game.players.p1.hand[0], location: "p1:base" },
  });
  for (const viewer of ["p1", "p2"] as const) {
    const view = projectMatch(m.state, viewer);
    expect(view.trackerAnnouncements![0]).toMatchObject({ recorded: 2, pool: "unit" });
    expect(
      view.game!.events.filter((e) => e.type === "resourcesSpent").map((e) => e.payment),
    ).toEqual([
      [{ pool: "general", resource: "body", amount: 2 }],
      [{ pool: "unit", resource: "energy", amount: 2 }],
    ]);
    expect(view.game!.players.p1.unitEnergy).toBe(0);
  }
});

describe("702.4 missed draws", () => {
  const report = {
    type: "correctMissedDraws",
    incidentId: "missed-effect",
    incidentTurn: 1,
    gameNumber: 1,
    player: "p1",
    confirmedCount: 2,
  } as const;
  it("draws the confirmed cards privately once during the opponent's turn", () => {
    const m = new Match();
    m.start();
    fixture(m, { deck: [champion, alternateChampion, champion] });
    end(m);
    const deck = [...m.state.game!.players.p1.deck];
    const hand = [...m.state.game!.players.p1.hand];
    judge(m, report);
    const game = m.state.game!;
    expect(game.players.p1.hand).toEqual([...hand, ...deck.slice(0, 2)]);
    expect(game.players.p1.deck).toEqual(deck.slice(2));
    expect(game.players.p1.cardsDrawnThisTurn).toBe(2);
    expect(game.events.slice(-2)).toEqual([
      expect.objectContaining({ type: "draw", player: "p1" }),
      expect.objectContaining({ type: "draw", player: "p1" }),
    ]);
    for (const id of deck.slice(0, 2))
      expect(JSON.stringify(projectMatch(m.state, "p2"))).not.toContain('"' + id + '"');
    refuse(m, report, "new draw incident");
  });
  it("opens Zero Point Inflection's target choice after restoring a draw batch", () => {
    const m = new Match();
    m.start();
    fixture(m, { hand: Array(9).fill(champion), board: [{ cardId: "rad-069-167" }] });
    const forged = JSON.parse('{"type":"restoreMissedDraws","count":2}');
    m.reject("p1", { type: "gameAction", action: forged }, "Only a judge");
    judge(m, report);
    expect(m.state.game!.players.p1.hand).toHaveLength(11);
    expect(m.state.game!.prompt).toMatchObject({ type: "targets", player: "p1" });
    m.act("p1", { type: "gameAction", action: { type: "chooseTargets", targets: [["p2"]] } });
    settle(m);
    expect(m.state.game!.players.p1.hand).toHaveLength(0);
    expect(m.state.game!.players.p2.points).toBe(1);
  });
  it("leaves the hand alone for an uncertain count or a completed remedy cycle", () => {
    const m = new Match();
    m.start();
    fixture(m);
    const original = structuredClone(m.state.game);
    judge(m, { ...report, confirmedCount: null });
    expect(m.state.game).toEqual(original);
    end(m);
    end(m);
    const late = structuredClone(m.state.game);
    judge(m, { ...report, incidentId: "late" });
    expect(m.state.game).toEqual(late);
    expect(m.state.drawCorrections?.map((r) => r.outcome)).toEqual(["continued", "continued"]);
  });
  it("recycles trash for a missed draw and awards the opponent the winning burnout point", () => {
    const m = new Match();
    m.start();
    fixture(m, { deck: [], trash: [champion] }, { points: 7 });
    const recycled = m.state.game!.players.p1.trash[0];
    judge(m, { ...report, confirmedCount: 1 });
    expect(m.state.game!.players.p1.hand).toContain(recycled);
    expect(m.state.game!.players.p2.points).toBe(8);
    expect(m.state.results).toMatchObject([{ winner: "p2" }]);
  });
});

describe("702.7 channeling too few runes", () => {
  const report = {
    type: "correctMissedRunes",
    incidentId: "short-channel",
    gameNumber: 1,
    incidentTurn: 1,
    player: "p1",
    ready: 1,
    exhausted: 1,
  } as const;
  const rune = "ogn-089-298";
  it("restores the missing ready and exhausted runes without applying Seraphic Wyvern twice", () => {
    const m = new Match();
    m.start();
    fixture(m, { runeDeck: [rune, rune, rune], board: [{ cardId: "rad-092-167" }] });
    const [first, second, third] = m.state.game!.players.p1.runeDeck;
    m.reject(
      "p1",
      {
        type: "gameAction",
        action: JSON.parse('{"type":"restoreMissedRunes","ready":2,"exhausted":0}'),
      },
      "Only a judge",
    );
    judge(m, report);
    const game = m.state.game!;
    expect(game.players.p1.runeDeck).toEqual([third]);
    expect(game.cards[first]).toMatchObject({ zone: "board", location: "p1:base", ready: true });
    expect(game.cards[second]).toMatchObject({ zone: "board", location: "p1:base", ready: false });
    expect(game.events.filter((e) => e.type === "channel").map((e) => e.card)).toEqual([
      first,
      second,
    ]);
    refuse(m, report, "new rune incident");
    m.act("p1", { type: "gameAction", action: { type: "rune", card: first, mode: "energy" } });
    expect(m.state.game!.players.p1.energy).toBe(1);
  });
  it("channels only available runes during the opponent's turn without causing burnout", () => {
    const m = new Match();
    m.start();
    fixture(m, { runeDeck: [rune] });
    end(m);
    judge(m, { ...report, ready: 0, exhausted: 2 });
    const game = m.state.game!;
    expect(game.players.p1.runeDeck).toHaveLength(0);
    const events = game.events.filter((e) => e.type === "channel" && e.player === "p1");
    expect(events).toHaveLength(1);
    expect(game.cards[events[0].card!].ready).toBe(false);
    expect(game.players.p2.points).toBe(0);
  });
  it("leaves the rune deck unchanged after the incident player's next turn starts", () => {
    const m = new Match();
    m.start();
    fixture(m, { runeDeck: Array(6).fill(rune) });
    refuse(m, { ...report, ready: -1 }, "missing ready and exhausted");
    end(m);
    end(m);
    const game = structuredClone(m.state.game);
    judge(m, report);
    expect(m.state.game).toEqual(game);
    expect(projectMatch(m.state, "p2").runeCorrections).toMatchObject([{ outcome: "continued" }]);
  });
});

it("keeps revealed penalty battlefields unavailable during fourth and fifth game reuse", () => {
  const m = new Match(5);
  const [a, b, c] = fields;
  m.select(a, c);
  judge(m, { type: "gameLoss", loser: "p2" });
  m.start(b, a);
  m.win("p2");
  m.start(c, b);
  m.win("p1");
  m.finishSideboarding();
  expect(projectMatch(m.state, "p1").availableBattlefields).toEqual([b, c]);
  expect(projectMatch(m.state, "p2").availableBattlefields).toEqual([a, b]);
  m.reject("p1", { type: "selectBattlefield", cardId: a }, "not available");
  m.start(b, a);
  m.win("p2");
  m.state = JSON.parse(JSON.stringify(m.state));
  expect(projectMatch(m.state, "p1").availableBattlefields).toEqual([c]);
  expect(projectMatch(m.state, "p2").availableBattlefields).toEqual([b]);
  m.start(c, b);
  m.win("p1");
  expect(m.state.winner).toBe("p1");
});

describe("703.4.b missing chosen champion", () => {
  const report = {
    type: "missingChosenChampion",
    gameNumber: 1,
    player: "p1",
    knownTop: 1,
    knownBottom: 1,
  } as const;
  const ordinary = "ogn-219-298";
  function missing(level: "casual" | "competitive" | "professional", p1: PlayerFixture) {
    const m = new Match();
    m.start();
    fixture(m, p1);
    m.state.level = level;
    return m;
  }
  it("lets only the casual player choose a legal sideboard champion and preserves ordered deck ends", () => {
    const m = missing("casual", {
      deck: [champion, ordinary, ordinary, champion],
      hand: [champion],
      sideboard: [alternateChampion, ordinary],
    });
    const before = m.state.game!.players.p1;
    judge(m, report);
    const search = projectMatch(m.state, "p1").championSearch;
    expect(search?.options?.map((c) => c.zone)).toEqual(["hand", "sideboard"]);
    expect(projectMatch(m.state, "p2").championSearch).toEqual({ player: "p1" });
    m.reject("p2", { type: "selectMissingChampion", option: 1 }, "No champion search");
    m.reject("p1", { type: "gameAction", action: { type: "endTurn" } }, "champion search");
    m.state = JSON.parse(JSON.stringify(m.state));
    m.act("p1", { type: "selectMissingChampion", option: 1 });
    const game = m.state.game!,
      p = game.players.p1;
    expect(game.cards[p.chosenChampion!]).toMatchObject({
      zone: "champion",
      cardId: alternateChampion,
    });
    expect(p.sideboard).toEqual([ordinary]);
    expect(p.hand).toEqual(before.hand);
    expect([p.deck[0], p.deck.at(-1)]).toEqual([before.deck[0], before.deck.at(-1)]);
    refuse(m, report, "already accounted");
  });
  it("uses the registered game-one champion at Competitive and draws a replacement for a hand copy", () => {
    const m = missing("competitive", {
      deck: [ordinary, alternateChampion, ordinary],
      hand: [champion],
      sideboard: [champion],
    });
    m.state.decks.p1.champion = alternateChampion;
    const p = m.state.game!.players.p1;
    const nextDraw = p.deck[0],
      expected = p.hand[0];
    judge(m, report);
    const game = m.state.game!;
    expect(game.players.p1.chosenChampion).toBe(expected);
    expect(game.players.p1.hand).toEqual([nextDraw]);
    expect(game.events.filter((e) => e.type === "draw")).toHaveLength(1);
    expect(game.players.p1.sideboard).toEqual([champion]);
    expect(m.state.championPresentations).toMatchObject([
      { outcome: "restored", penalty: "warning" },
    ]);
  });
  it("moves the Casual player's selected deck instance to the champion zone and shuffles only the remainder", () => {
    const m = missing("casual", {
      deck: [ordinary, alternateChampion, ordinary, ordinary, ordinary],
      hand: [ordinary],
    });
    const original = structuredClone(m.state.game!);
    judge(m, report);
    const opts = projectMatch(m.state, "p1").championSearch?.options;
    expect(opts).toEqual([
      { zone: "deck", card: original.players.p1.deck[1], cardId: alternateChampion },
    ]);
    m.act("p1", { type: "selectMissingChampion", option: 0 });
    const game = m.state.game!,
      p = game.players.p1;
    expect(p.chosenChampion).toBe(original.players.p1.deck[1]);
    expect(p.deck[0]).toBe(original.players.p1.deck[0]);
    expect(p.deck.at(-1)).toBe(original.players.p1.deck.at(-1));
    expect([...p.deck.slice(1, -1)].sort()).toEqual(original.players.p1.deck.slice(2, -1).sort());
    expect(game.rng).not.toBe(original.rng);
    expect(p.hand).toEqual(original.players.p1.hand);
  });
  it("continues empty when Competitive finds the registered champion only outside searchable zones", () => {
    const m = missing("competitive", {
      deck: [champion, ordinary, champion],
      hand: [alternateChampion],
      sideboard: [champion],
    });
    judge(m, report);
    expect(m.state.game!.players.p1.chosenChampion).toBeUndefined();
    expect(m.state.championPresentations).toMatchObject([{ outcome: "empty" }]);
  });
  it("lets a Competitive judge select the hand copy when another registered copy is in the randomized deck", () => {
    const m = missing("competitive", { deck: [ordinary, champion, ordinary], hand: [champion] });
    const p = m.state.game!.players.p1;
    refuse(m, { ...report, judgeCard: p.deck[0] }, "eligible judge");
    judge(m, { ...report, judgeCard: p.hand[0] });
    expect(m.state.game!.players.p1.hand).toEqual([p.deck[0]]);
    expect(m.state.game!.players.p1.chosenChampion).toBe(p.hand[0]);
  });
  it("continues with the zone empty when Casual finds no legal champion", () => {
    const m = missing("casual", { deck: [champion, ordinary, champion], sideboard: [ordinary] });
    judge(m, report);
    expect(m.state.championSearch).toBeUndefined();
    expect(m.state.game!.players.p1.chosenChampion).toBeUndefined();
    expect(m.state.championPresentations).toMatchObject([{ outcome: "empty" }]);
  });
  it("leaves the game untouched at Professional even when the registered champion is in hand", () => {
    const m = missing("professional", { deck: [ordinary, ordinary], hand: [champion] });
    const game = structuredClone(m.state.game);
    judge(m, report);
    expect(m.state.game).toEqual(game);
    expect(m.state.championPresentations).toMatchObject([{ outcome: "empty", penalty: "warning" }]);
    refuse(m, report, "already accounted");
  });
  it("restores the selected champion before the first turn even at Professional", () => {
    const m = new Match();
    m.start();
    m.state.level = "professional";
    const game = m.state.game!,
      p = game.players.p1,
      omitted = p.chosenChampion!;
    delete p.chosenChampion;
    game.cards[omitted].zone = "deck";
    p.deck.push(omitted);
    judge(m, { ...report, knownTop: 0, knownBottom: 1, judgeCard: omitted });
    expect(m.state.game!.players.p1.chosenChampion).toBe(omitted);
    m.act("p1", { type: "gameAction", action: { type: "mulligan", cards: [] } });
    m.act("p2", { type: "gameAction", action: { type: "mulligan", cards: [] } });
    expect(m.state.game!.turn).toBe(1);
  });
});

for (const ruling of ["gameLoss", "roundTime"] as const) {
  it(`a fourth-game ${ruling} preserves battlefield secrecy until both players have revealed`, () => {
    for (const earlyDraw of [true, false]) {
      for (const revealed of [false, true]) {
        const m = new Match(5);
        const [a, b, c] = fields;
        m.start(a, c);
        if (earlyDraw) {
          m.draw();
          m.start(a, c);
        } else {
          m.win("p2");
          m.start(c, b);
        }
        m.win("p1");
        m.start(b, a);
        m.win("p1");
        m.finishSideboarding();
        expect(projectMatch(m.state, "p1").availableBattlefields).toEqual(earlyDraw ? [c] : fields);
        expect(projectMatch(m.state, "p2").availableBattlefields).toEqual(earlyDraw ? [b] : fields);
        m.act("p2", { type: "selectBattlefield", cardId: b });
        if (revealed) m.act("p1", { type: "selectBattlefield", cardId: c });
        judge(
          m,
          ruling === "gameLoss"
            ? { type: "gameLoss", loser: "p2" }
            : { type: "roundTime", mode: "swiss" },
        );
        m.state = JSON.parse(JSON.stringify(m.state));
        const view = projectMatch(m.state, "p1");
        expect(view.phase).toBe("finished");
        expect(view.winner).toBe("p1");
        expect(view.selected.p2).toBe(revealed ? b : undefined);
        expect(view.results).toHaveLength(ruling === "gameLoss" ? 4 : 3);
        if (ruling === "gameLoss")
          expect(view.results.at(-1)?.battlefields).toEqual(
            revealed ? { p1: c, p2: b } : undefined,
          );
      }
    }
  });
}
