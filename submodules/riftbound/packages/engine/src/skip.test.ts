import { afterEach, describe, expect, it, vi } from "vitest";
import * as definitions from "@tcg/riftbound-cards/gameplay";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { CardBehavior, GameplayCard } from "@tcg/riftbound-types";
import { RiftboundTestEngine, applyAction, projectGame } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const consult = "ogn-083-298",
  blade = "ven-002-166",
  unit = "ogn-219-298",
  gear = "sfd-095-221";
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");
function setup(p: PlayerId, own: PlayerFixture = {}, enemy: PlayerFixture = {}) {
  const resources = () => runes.flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
  const g = new RiftboundTestEngine(
    {
      [p]: { ...own, board: [...resources(), ...(own.board ?? [])] },
      [other(p)]: { ...enemy, board: [...resources(), ...(enemy.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  if (p === "p2") {
    g.act("p1", { type: "endTurn" });
    settle(g);
  }
  return g;
}
function settle(g: RiftboundTestEngine) {
  for (let n = 0; n < 100; n++) {
    const s = g.state;
    if (s.prompt?.type === "orderTriggers")
      g.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else g.pass();
  }
  throw Error("Unsettled");
}
function close(g: RiftboundTestEngine) {
  settle(g);
  for (let n = 0; n < 15 && g.state.showdown && !g.state.showdown.combat && !g.state.prompt; n++) {
    g.pass();
    settle(g);
  }
}
function fund(g: RiftboundTestEngine, p: PlayerId, id: string) {
  const cost = getGameplayCard(id).cost;
  g.energy(p, cost.energy);
  if (cost.power)
    g.power(
      p,
      runes.find((r) => getGameplayCard(r).domains.includes(cost.domains[0]))!,
      cost.power,
    );
}
function play(g: RiftboundTestEngine, p: PlayerId, id: string, targets: string[][]) {
  fund(g, p, id);
  g.act(p, { type: "play", card: g.id(p, id, "hand"), targets });
  settle(g);
}
const originalCard = definitions.getGameplayCard,
  hypotheticalCards = new Map<string, GameplayCard>();
function hypothetical(id: string, behavior: CardBehavior) {
  hypotheticalCards.set(id, { ...originalCard(id), behavior });
  vi.spyOn(definitions, "getGameplayCard").mockImplementation(
    (id) => hypotheticalCards.get(id) ?? originalCard(id),
  );
}
afterEach(() => {
  vi.restoreAllMocks();
  hypotheticalCards.clear();
});
// Core 444.1-444.4: isolated definitions reproduce its next-move and conquer-point examples.
// Endless Riches' real, continuous Draw Phase skip has its own printed-card regressions.
describe("Skip replaces a unit's next movement with nothing", () => {
  for (const p of ["p1", "p2"] as const) {
    for (const count of [1, 2])
      it(`${p}'s ${count} independent skips consume one per move, pay standard exhaust, and trigger only on an actual move`, () => {
        hypothetical(consult, {
          timing: "reaction",
          targets: [{ kind: "unit" }],
          effects: Array.from({ length: count }, () => ({
            type: "skipMove" as const,
            to: { target: 0 },
          })),
        });
        hypothetical(gear, {
          effects: [],
          activated: [
            { targets: [{ kind: "unit" }], effects: [{ type: "ready", to: { target: 0 } }] },
          ],
        });
        const g = setup(p, { hand: [consult], board: [{ cardId: blade }, { cardId: gear }] });
        const id = g.id(p, blade, "board"),
          ready = g.id(p, gear, "board");
        play(g, p, consult, [[id]]);
        expect(g.state.cards[id].skipMoves).toHaveLength(count);
        for (let n = 0; n < count; n++) {
          const before = g.state;
          const action = {
            type: "move" as const,
            cards: [id],
            destination: "battlefield:0" as const,
          };
          const json = applyAction(JSON.parse(JSON.stringify(before)), p, action);
          expect(json.ok).toBe(true);
          g.act(p, action);
          if (json.ok) expect(json.state).toEqual(g.state);
          expect(g.state.cards[id]).toMatchObject({
            location: `${p}:base`,
            ready: false,
            movesThisTurn: 0,
          });
          expect(g.state.cards[id].skipMoves).toHaveLength(count - 1 - n);
          expect(g.state.showdown).toBeUndefined();
          expect(g.state.prompt).toBeUndefined();
          expect(g.state.events.filter((e) => e.type === "moved" && e.card === id)).toEqual([]);
          expect(g.state.events.filter((e) => e.type === "burned")).toEqual([]);
          g.act(p, { type: "activate", card: ready, ability: 0, targets: [[id]] });
          settle(g);
        }
        g.act(p, { type: "move", cards: [id], destination: "battlefield:0" });
        expect(g.state.prompt).toMatchObject({ type: "targets", player: p });
        g.act(p, { type: "chooseTargets", targets: [[other(p)]] });
        close(g);
        expect(g.state.players[other(p)].burnedThisTurn).toBe(1);
        expect(g.state.cards[id].movesThisTurn).toBe(1);
      });
    it(`${p}'s skipped forced movement leaves following instructions executable`, () => {
      hypothetical(consult, {
        targets: [{ kind: "unit" }],
        effects: [
          { type: "skipMove", to: { target: 0 } },
          { type: "move", to: { target: 0 }, choice: 0 },
          { type: "draw", amount: 1 },
        ],
      });
      const g = setup(p, { hand: [consult], board: [{ cardId: blade }] });
      const id = g.id(p, blade, "board"),
        before = g.state.players[p].hand.length;
      fund(g, p, consult);
      g.act(p, {
        type: "play",
        card: g.id(p, consult, "hand"),
        targets: [[id]],
        destinations: ["battlefield:0"],
      });
      settle(g);
      expect(g.state.cards[id]).toMatchObject({
        location: `${p}:base`,
        ready: true,
        movesThisTurn: 0,
      });
      expect(g.state.players[p].hand).toHaveLength(before);
      expect(g.state.prompt).toBeUndefined();
      expect(g.state.showdown).toBeUndefined();
      expect(g.state.events.some((e) => e.type === "burned")).toBe(false);
    });
    it(`${p}'s skipped move does not apply the destination's enemy movement tax`, () => {
      hypothetical(consult, {
        targets: [{ kind: "unit" }],
        effects: [{ type: "skipMove", to: { target: 0 } }],
      });
      hypothetical(unit, { effects: [], enemyMoveHereCost: { energy: 3, power: 2, domains: [] } });
      const g = setup(
        p,
        { hand: [consult, "ven-012-166"], board: [{ cardId: blade }] },
        { board: [{ cardId: unit, location: "battlefield:0" }] },
      );
      const id = g.id(p, blade, "board");
      play(g, p, consult, [[id]]);
      g.act(p, { type: "move", cards: [id], destination: "battlefield:0" });
      expect(g.state.prompt).toBeUndefined();
      expect(g.state.cards[id]).toMatchObject({ location: `${p}:base`, ready: false });
      expect(g.state.events.filter((e) => e.type === "movementCostPaid")).toEqual([]);
      // Positive control: after the skip is consumed, the same destination really charges its tax.
      play(g, p, "ven-012-166", [[id]]);
      const before = g.state;
      expect(g.attempt(p, { type: "move", cards: [id], destination: "battlefield:0" }).ok).toBe(
        false,
      );
      expect(g.state).toEqual(before);
      g.energy(p, 3);
      g.power(p, runes[0], 2);
      g.act(p, { type: "move", cards: [id], destination: "battlefield:0" });
      expect(g.state.cards[id]).toMatchObject({ location: "battlefield:0", ready: false });
      expect(g.state.players[p].energy).toBe(0);
      expect(g.state.players[p].power.fury ?? 0).toBe(0);
    });
    it(`${p}'s prohibited move does not consume a skip; both effects expire at turn end`, () => {
      hypothetical(consult, {
        targets: [{ kind: "unit" }],
        effects: [
          { type: "skipMove", to: { target: 0 } },
          { type: "forbidMove", to: { target: 0 }, player: "self" },
          { type: "forbidMove", to: { target: 0 }, player: "opponent" },
        ],
      });
      const g = setup(p, { hand: [consult], board: [{ cardId: unit }] });
      const id = g.id(p, unit, "board");
      play(g, p, consult, [[id]]);
      const before = g.state;
      expect(g.attempt(p, { type: "move", cards: [id], destination: "battlefield:0" }).ok).toBe(
        false,
      );
      expect(g.state).toEqual(before);
      expect(g.state.cards[id].skipMoves).toHaveLength(1);
      g.act(p, { type: "endTurn" });
      settle(g);
      expect(g.state.cards[id].skipMoves).toEqual([]);
      g.act(other(p), { type: "endTurn" });
      settle(g);
      g.act(p, { type: "move", cards: [id], destination: "battlefield:0" });
      close(g);
      expect(g.state.cards[id].location).toBe("battlefield:0");
      expect(g.state.players[p].points).toBe(1);
    });
    it(`${p}'s move skip is lost on zone departure, not restored on replay`, () => {
      hypothetical(consult, {
        targets: [{ kind: "unit" }],
        effects: [
          { type: "skipMove", to: { target: 0 } },
          { type: "return", to: { target: 0 } },
        ],
      });
      const g = setup(p, { hand: [consult], board: [{ cardId: unit }] });
      const id = g.id(p, unit, "board");
      play(g, p, consult, [[id]]);
      expect(g.state.cards[id].zone).toBe("hand");
      expect(g.state.cards[id].skipMoves).toEqual([]);
      fund(g, p, unit);
      g.act(p, { type: "play", card: id });
      settle(g);
      expect(g.state.cards[id].skipMoves).toEqual([]);
    });
    it(`${p}'s grouped move skips one participant and creates triggers only for actual movers`, () => {
      hypothetical(consult, {
        targets: [{ kind: "unit" }],
        effects: [{ type: "skipMove", to: { target: 0 } }],
      });
      const g = setup(p, { hand: [consult], board: [{ cardId: unit }, { cardId: unit }] });
      const [skipped, moved] = g.ids(p, unit, "board");
      play(g, p, consult, [[skipped]]);
      g.act(p, { type: "move", cards: [skipped, moved], destination: "battlefield:0" });
      close(g);
      expect(g.state.cards[skipped]).toMatchObject({
        location: `${p}:base`,
        ready: false,
        movesThisTurn: 0,
      });
      expect(g.state.cards[moved]).toMatchObject({
        location: "battlefield:0",
        ready: false,
        movesThisTurn: 1,
      });
      expect(g.state.events.filter((e) => e.type === "moved").map((e) => e.card)).toEqual([moved]);
      expect(g.state.players[p].points).toBe(1);
    });
  }
});
describe("Skip affects the next conquer point, not conquering itself", () => {
  for (const p of ["p1", "p2"] as const) {
    for (const final of [false, true])
      it(`${p}'s ${final ? "final-point draw" : "normal conquest"} preserves the correct next-point skip`, () => {
        hypothetical(consult, {
          targets: [{ kind: "player" }],
          effects: [{ type: "skipConquerPoint", player: { target: 0 } }],
        });
        hypothetical(gear, {
          effects: [],
          triggers: [
            { event: "conquer", scope: "friendly", effects: [{ type: "draw", amount: 1 }] },
          ],
        });
        const g = setup(p, {
          hand: [consult],
          points: final ? 7 : 0,
          board: [{ cardId: unit }, { cardId: unit }, { cardId: gear }],
        });
        const [one, two] = g.ids(p, unit, "board");
        play(g, p, consult, [[p]]);
        const hand = g.state.players[p].hand.length;
        expect(projectGame(g.state, other(p)).players[p].skipConquerPoints).toHaveLength(1);
        g.act(p, { type: "move", cards: [one], destination: "battlefield:0" });
        close(g);
        expect(g.state.players[p].points).toBe(final ? 7 : 0);
        expect(g.state.players[p].skipConquerPoints).toHaveLength(final ? 1 : 0);
        expect(g.state.players[p].hand).toHaveLength(hand + (final ? 2 : 1));
        expect(g.state.players[p].scored).toEqual(["battlefield:0"]);
        g.act(p, { type: "move", cards: [two], destination: "battlefield:1" });
        close(g);
        expect(g.state.players[p].points).toBe(final ? 7 : 1);
        expect(g.state.players[p].skipConquerPoints).toEqual([]);
        expect(g.state.winner).toBeUndefined();
        expect(g.state.events.filter((e) => e.type === "conquer" && e.player === p)).toHaveLength(
          2,
        );
      });
    it(`${p}'s skip does not prevent other point gains and expires unused at turn end`, () => {
      hypothetical(consult, {
        targets: [{ kind: "player" }],
        effects: [
          { type: "skipConquerPoint", player: { target: 0 } },
          { type: "points", player: { target: 0 }, amount: 1 },
        ],
      });
      const g = setup(p, { hand: [consult] });
      play(g, p, consult, [[p]]);
      expect(g.state.players[p].points).toBe(1);
      expect(g.state.players[p].skipConquerPoints).toHaveLength(1);
      g.act(p, { type: "endTurn" });
      settle(g);
      expect(g.state.players[p].skipConquerPoints).toEqual([]);
    });
    it(`${p}'s holding point is unaffected by an unused conquer-point skip`, () => {
      hypothetical(gear, {
        effects: [],
        triggers: [{ event: "begin", effects: [{ type: "skipConquerPoint" }] }],
      });
      const g = setup(p, {
        board: [{ cardId: gear }, { cardId: unit, location: "battlefield:0" }],
      });
      const prior = g.state.players[p].points;
      g.act(p, { type: "endTurn" });
      settle(g);
      g.act(other(p), { type: "endTurn" });
      settle(g);
      expect(g.state.players[p].points).toBe(prior + 1);
      expect(g.state.players[p].skipConquerPoints).toHaveLength(1);
      expect(g.state.events.some((e) => e.type === "hold" && e.player === p)).toBe(true);
    });
  }
});

for (const p of ["p1", "p2"] as const) {
  it(`${p}'s point prohibition takes precedence without consuming a conquer-point skip`, () => {
    hypothetical(consult, { effects: [{ type: "skipConquerPoint" }] });
    hypothetical(unit, { effects: [], passive: "forbidEnemyPointsAtBattlefield" });
    const g = setup(
      p,
      { hand: [consult], board: [{ cardId: unit }] },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    play(g, p, consult, []);
    g.act(p, { type: "move", cards: [g.id(p, unit, "board")], destination: "battlefield:0" });
    close(g);
    expect(g.state.players[p].points).toBe(0);
    expect(g.state.players[p].skipConquerPoints).toHaveLength(1);
    expect(g.state.events.filter((e) => e.type === "skippedConquerPoint")).toEqual([]);
  });
  it(`${p} can skip the chosen opponent's next conquer point during a forced move`, () => {
    hypothetical(consult, {
      targets: [{ kind: "unit", relation: "enemy" }, { kind: "player" }],
      effects: [
        { type: "skipConquerPoint", player: { target: 1 } },
        { type: "move", to: { target: 0 }, choice: 0 },
      ],
    });
    const g = setup(p, { hand: [consult] }, { board: [{ cardId: unit }] });
    const id = g.id(other(p), unit, "board");
    fund(g, p, consult);
    g.act(p, {
      type: "play",
      card: g.id(p, consult, "hand"),
      targets: [[id], [other(p)]],
      destinations: ["battlefield:0"],
    });
    close(g);
    expect(g.state.cards[id].location).toBe("battlefield:0");
    expect(g.state.players[other(p)].points).toBe(0);
    expect(g.state.players[other(p)].skipConquerPoints).toEqual([]);
    expect(
      g.state.events.some((e) => e.type === "skippedConquerPoint" && e.player === other(p)),
    ).toBe(true);
    expect(g.state.events.some((e) => e.type === "conquer" && e.player === other(p))).toBe(true);
  });
}

it("Mageseeker Investigator counts only actual movers after a group member skips its move", () => {
  hypothetical(consult, {
    targets: [{ kind: "unit" }],
    effects: [{ type: "skipMove", to: { target: 0 } }],
  });
  const g = setup(
    "p1",
    { hand: [consult], board: [{ cardId: unit }, { cardId: unit }, { cardId: unit }] },
    { board: [{ cardId: "unl-163-219", location: "battlefield:0" }] },
  );
  const ids = g.ids("p1", unit, "board"),
    [skipped, ...movers] = ids;
  play(g, "p1", consult, [[skipped]]);
  const action = { type: "move" as const, cards: ids, destination: "battlefield:0" as const };
  const before = g.state;
  expect(g.attempt("p1", action).ok).toBe(false);
  expect(g.state).toEqual(before);
  g.power("p1", runes[0], 1);
  g.act("p1", action);
  expect(g.state.cards[skipped]).toMatchObject({
    ready: false,
    location: "p1:base",
    movesThisTurn: 0,
  });
  expect(g.state.events.filter((e) => e.type === "moved").map((e) => e.card)).toEqual(movers);
  expect(
    g.state.events.filter((e) => e.type === "movementCostPaid").map((e) => e.cost?.power),
  ).toEqual([1]);
  expect(g.state.players.p1.power.fury ?? 0).toBe(0);
});

for (const phase of ["awaken", "beginning", "channel"] as const) {
  it(`skipping the ${phase} phase suppresses only its procedures on the controller's turn`, () => {
    hypothetical(gear, { effects: [], skipStartPhases: [phase] });
    const g = new RiftboundTestEngine(
      {
        p2: {
          turns: 0,
          board: [{ cardId: gear }, { cardId: unit, ready: false, location: "battlefield:0" }],
          runeDeck: [runes[0], runes[1], runes[2]],
        },
      },
      ["ogn-290-298", "ogn-278-298"],
    );
    const before = g.state.players.p2.hand.length;
    g.act("p1", { type: "endTurn" });
    settle(g);
    expect(g.state.phase).toBe("main");
    expect(g.state.cards[g.id("p2", unit, "board")].ready).toBe(phase !== "awaken");
    // The Arena's Greatest and holding its field each award one point.
    expect(g.state.players.p2.points).toBe(phase === "beginning" ? 0 : 2);
    expect(g.state.players.p2.runeDeck.length).toBe(phase === "channel" ? 3 : 0);
    expect(g.state.players.p2.hand.length).toBe(before + 1);
  });
}

it("retains the first Beginning and second player's first Channel bonuses after both phases are skipped", () => {
  hypothetical(gear, { effects: [], skipStartPhases: ["beginning", "channel"] });
  hypothetical(consult, {
    targets: [{ kind: "gear" }],
    effects: [{ type: "kill", to: { target: 0 } }],
  });
  const g = new RiftboundTestEngine(
    {
      p2: {
        turns: 0,
        hand: [consult],
        board: [{ cardId: gear }, ...runes.map((cardId) => ({ cardId }))],
        runeDeck: runes,
      },
    },
    ["ogn-290-298", "ogn-278-298"],
  );
  g.act("p1", { type: "endTurn" });
  settle(g);
  expect(g.state.players.p2.points).toBe(0);
  expect(g.state.players.p2.runeDeck).toHaveLength(6);
  play(g, "p2", consult, [[g.id("p2", gear, "board")]]);
  for (const p of ["p2", "p1"] as const) {
    g.act(p, { type: "endTurn" });
    settle(g);
  }
  expect(g.state.players.p2.turns).toBe(2);
  expect(g.state.players.p2.points).toBe(1);
  expect(g.state.players.p2.runeDeck).toHaveLength(3);
  for (const p of ["p2", "p1"] as const) {
    g.act(p, { type: "endTurn" });
    settle(g);
  }
  expect(g.state.players.p2.points).toBe(1);
  expect(g.state.players.p2.runeDeck).toHaveLength(1);
});

it("skips holding every controlled battlefield while The Arena's Greatest still sees the first Beginning Phase", () => {
  hypothetical(consult, { effects: [{ type: "skipNextScoringStep", player: "opponent" }] });
  const g = new RiftboundTestEngine(
    {
      p1: { hand: [consult], board: runes.map((cardId) => ({ cardId })) },
      p2: {
        turns: 0,
        board: [
          { cardId: "sfd-027-221", location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    },
    ["ogn-290-298", "ogn-278-298"],
  );
  play(g, "p1", consult, []);
  const hand = g.state.players.p2.hand.length;
  g.act("p1", { type: "endTurn" });
  settle(g);
  expect(g.state.players.p2.points).toBe(1);
  expect(g.state.players.p2.hand).toHaveLength(hand + 1);
  expect(g.state.events.filter((e) => e.type === "hold")).toEqual([]);
  expect(g.state.battlefields.map((f) => f.controller)).toEqual(["p2", "p2"]);
  for (const p of ["p2", "p1"] as const) {
    g.act(p, { type: "endTurn" });
    settle(g);
  }
  expect(g.state.players.p2.points).toBe(3);
  expect(g.state.players.p2.hand).toHaveLength(hand + 4);
  expect(g.state.events.filter((e) => e.type === "hold").map((e) => e.location)).toEqual([
    "battlefield:0",
    "battlefield:1",
  ]);
});

it("keeps two pending scoring skips through a skipped Beginning Phase and consumes one per actual Scoring Step", () => {
  hypothetical(gear, { effects: [], skipStartPhases: ["beginning"] });
  hypothetical(consult, {
    effects: [
      { type: "skipNextScoringStep", player: "opponent" },
      { type: "skipNextScoringStep", player: "opponent" },
    ],
  });
  hypothetical(blade, {
    effects: [],
    activated: [{ targets: [{ kind: "gear" }], effects: [{ type: "kill", to: { target: 0 } }] }],
  });
  const g = setup(
    "p1",
    { hand: [consult] },
    { board: [{ cardId: gear }, { cardId: blade, location: "battlefield:0" }] },
  );
  play(g, "p1", consult, []);
  g.act("p1", { type: "endTurn" });
  settle(g);
  expect(g.state.players.p2.pendingScoringSkips).toBe(2);
  g.act("p2", {
    type: "activate",
    card: g.id("p2", blade, "board"),
    ability: 0,
    targets: [[g.id("p2", gear, "board")]],
  });
  settle(g);
  for (const points of [0, 0, 1]) {
    for (const p of ["p2", "p1"] as const) {
      g.act(p, { type: "endTurn" });
      settle(g);
    }
    expect(g.state.players.p2.points).toBe(points);
  }
  expect(
    g.state.events.filter((e) => e.type === "skippedScoringStep").map((e) => e.player),
  ).toEqual(["p2", "p2"]);
});

it("lets a reaction during Beginning skip the imminent empty Scoring Step and leaves later conquest and holding intact", () => {
  hypothetical(consult, { timing: "reaction", effects: [{ type: "skipNextScoringStep" }] });
  const g = new RiftboundTestEngine(
    {
      p2: {
        turns: 0,
        hand: [consult],
        board: [{ cardId: unit }, ...runes.map((cardId) => ({ cardId }))],
      },
    },
    ["ogn-290-298", "ogn-278-298"],
  );
  g.act("p1", { type: "endTurn" });
  expect(g.state.startPhase).toBe("beginning");
  expect(g.state.chain).toHaveLength(1);
  if (g.state.priority !== "p2") g.pass();
  play(g, "p2", consult, []);
  expect(g.state.players.p2.points).toBe(1);
  expect(g.state.phase).toBe("main");
  expect(g.state.events.filter((e) => e.type === "skippedScoringStep")).toHaveLength(1);
  g.act("p2", { type: "move", cards: [g.id("p2", unit, "board")], destination: "battlefield:0" });
  close(g);
  expect(g.state.players.p2.points).toBe(2);
  for (const p of ["p2", "p1"] as const) {
    g.act(p, { type: "endTurn" });
    settle(g);
  }
  expect(g.state.players.p2.points).toBe(3);
  expect(g.state.events.filter((e) => e.type === "hold" && e.player === "p2")).toHaveLength(1);
});

it("skips Main priority and its pool reset but preserves the Ending reaction window and expiration", () => {
  hypothetical(consult, { effects: [{ type: "skipNextMainPhase", player: "opponent" }] });
  hypothetical(gear, {
    effects: [],
    triggers: [
      { event: "drawPhase", effects: [{ type: "add", energy: 2 }] },
      { event: "main", effects: [{ type: "points", amount: 3 }] },
      { event: "end", effects: [{ type: "draw", amount: 1 }] },
    ],
  });
  const g = setup("p1", { hand: [consult] }, { board: [{ cardId: gear }, { cardId: unit }] });
  play(g, "p1", consult, []);
  const initial = g.state.players.p2.hand.length;
  g.act("p1", { type: "endTurn" });
  for (let n = 0; n < 12 && g.state.phase !== "end"; n++) g.pass();
  expect(g.state.phase).toBe("end");
  expect(g.state.turnPlayer).toBe("p2");
  expect(g.state.chain.at(-1)?.source.cardId).toBe(gear);
  expect(g.state.players.p2.hand.length).toBe(initial + 1);
  expect(g.state.players.p2.energy).toBe(2);
  expect(
    g.attempt("p2", {
      type: "move",
      cards: [g.id("p2", unit, "board")],
      destination: "battlefield:0",
    }).ok,
  ).toBe(false);
  settle(g);
  expect(g.state.turnPlayer).toBe("p1");
  expect(g.state.players.p2.energy).toBe(0);
  expect(g.state.players.p2.hand.length).toBe(initial + 2);
  expect(g.state.players.p2.points).toBe(0);
  g.act("p1", { type: "endTurn" });
  settle(g);
  expect(g.state.phase).toBe("main");
  expect(g.state.turnPlayer).toBe("p2");
  expect(g.state.players.p2.points).toBe(3);
  expect(g.state.players.p2.energy).toBe(0);
});

it("skips the Ending Step after a normal Main Phase while expiring resources and preserving the next turn", () => {
  hypothetical(consult, { effects: [{ type: "skipNextEndingStep" }] });
  hypothetical(gear, {
    effects: [],
    triggers: [{ event: "end", effects: [{ type: "points", amount: 1 }] }],
  });
  const g = setup("p1", { hand: [consult], board: [{ cardId: gear }] });
  play(g, "p1", consult, []);
  g.energy("p1", 2);
  g.act("p1", { type: "endTurn" });
  settle(g);
  expect(g.state.turnPlayer).toBe("p2");
  expect(g.state.players.p1.points).toBe(0);
  expect(g.state.players.p1.energy).toBe(0);
  for (const p of ["p2", "p1"] as const) {
    g.act(p, { type: "endTurn" });
    settle(g);
  }
  expect(g.state.players.p1.points).toBe(1);
});

it("uses both skips on a queued additional turn and resumes the ordinary opponent's turn", () => {
  hypothetical(consult, {
    effects: [
      { type: "additionalTurn" },
      { type: "skipNextMainPhase" },
      { type: "skipNextEndingStep" },
      { type: "skipNextEndingStep" },
    ],
  });
  const g = setup("p1", { hand: [consult] });
  play(g, "p1", consult, []);
  const turn = g.state.turn;
  g.act("p1", { type: "endTurn" });
  settle(g);
  expect(g.state.turn).toBe(turn + 2);
  expect(g.state.turnPlayer).toBe("p2");
  expect(g.state.events.filter((e) => e.type === "skippedEndingStep").map((e) => e.player)).toEqual(
    ["p1", "p1"],
  );
  expect(g.state.events.filter((e) => e.type === "skippedMainPhase").map((e) => e.player)).toEqual([
    "p1",
  ]);
});

it("skipping the whole Ending Phase preserves damage and the pending child-step skips for the next Ending Phase", () => {
  hypothetical(consult, {
    effects: [
      { type: "skipNextEndingStep" },
      { type: "skipNextExpirationStep" },
      { type: "skipNextEndingPhase" },
    ],
  });
  hypothetical(gear, {
    effects: [],
    triggers: [{ event: "end", effects: [{ type: "points", amount: 1 }] }],
  });
  const g = setup("p1", {
    hand: [consult],
    board: [{ cardId: gear }, { cardId: unit, damage: 1 }],
  });
  const id = g.id("p1", unit, "board");
  play(g, "p1", consult, []);
  g.act("p1", { type: "endTurn" });
  settle(g);
  expect(g.state.turnPlayer).toBe("p2");
  expect(g.card(id).damage).toBe(1);
  expect(g.state.players.p1.points).toBe(0);
  g.act("p2", { type: "endTurn" });
  settle(g);
  expect(g.card(id).damage).toBe(0);
  g.act("p1", { type: "endTurn" });
  settle(g);
  expect(
    g.state.events
      .filter((e) => e.type.startsWith("skipped") && e.player === "p1")
      .map((e) => e.type),
  ).toEqual(["skippedEndingPhase", "skippedEndingStep", "skippedExpirationStep"]);
  expect(g.state.players.p1.points).toBe(0);
});

it("an Ending Step ability can skip the imminent Expiration Step after the end trigger resolves", () => {
  hypothetical(gear, {
    effects: [],
    triggers: [{ event: "end", effects: [{ type: "skipNextExpirationStep" }] }],
  });
  const g = setup("p1", { board: [{ cardId: gear }, { cardId: unit, damage: 1 }] });
  const id = g.id("p1", unit, "board");
  g.act("p1", { type: "endTurn" });
  expect(g.state.chain.at(-1)?.source.cardId).toBe(gear);
  settle(g);
  expect(g.state.turnPlayer).toBe("p2");
  expect(g.card(id).damage).toBe(1);
  g.act("p2", { type: "endTurn" });
  settle(g);
  expect(g.card(id).damage).toBe(0);
});

it("skips an opponent's standard turn without drawing or consuming their first Channel bonus", () => {
  hypothetical(consult, { effects: [{ type: "skipNextTurn", player: "opponent" }] });
  const g = setup("p1", { hand: [consult] }, { turns: 0, deck: [unit], runeDeck: runes });
  const before = g.state.players.p2;
  play(g, "p1", consult, []);
  g.act("p1", { type: "endTurn" });
  settle(g);
  expect(g.state.turnPlayer).toBe("p1");
  expect(g.state.turn).toBe(2);
  expect(g.state.players.p2.turns).toBe(0);
  expect(g.state.players.p2.hand).toEqual(before.hand);
  expect(g.state.players.p2.runeDeck).toEqual(before.runeDeck);
  expect(projectGame(g.state, "p1").roundCycle).toBe(2);
  g.act("p1", { type: "endTurn" });
  settle(g);
  expect(g.state.turnPlayer).toBe("p2");
  expect(g.state.players.p2.turns).toBe(1);
  expect(g.state.players.p2.runeDeck.length).toBe(before.runeDeck.length - 3);
  expect(g.state.players.p2.hand.length).toBe(before.hand.length + 1);
});

it("skips a Time Warp turn and the next standard slot independently before resuming normal turn order", () => {
  const warp = "ogn-122-298";
  hypothetical(consult, {
    effects: [{ type: "skipNextTurn" }, { type: "skipNextTurn", player: "opponent" }],
  });
  const g = setup("p1", { hand: [consult, warp] }, { turns: 0 });
  play(g, "p1", consult, []);
  play(g, "p1", warp, []);
  expect(g.state.additionalTurns).toEqual(["p1"]);
  g.act("p1", { type: "endTurn" });
  settle(g);
  expect(g.state.events.filter((e) => e.type === "skippedTurn").map((e) => e.player)).toEqual([
    "p1",
    "p2",
  ]);
  expect(g.state.turnPlayer).toBe("p1");
  expect(g.state.turn).toBe(2);
  expect(g.state.resumeTurn).toBeUndefined();
  expect(projectGame(g.state, "p2").roundCycle).toBe(2);
  expect(g.state.players.p2.turns).toBe(0);
  g.act("p1", { type: "endTurn" });
  settle(g);
  expect(g.state.turnPlayer).toBe("p2");
});

for (const caster of ["p1", "p2"] as const) {
  it(`${caster} can skip this combat's damage step while cleanup, recall and the next combat proceed`, () => {
    hypothetical(consult, { timing: "reaction", effects: [{ type: "skipCombatDamageStep" }] });
    const g = setup(
      "p1",
      { hand: caster === "p1" ? [consult] : [], board: [{ cardId: unit }, { cardId: unit }] },
      {
        hand: caster === "p2" ? [consult] : [],
        board: [{ cardId: unit, location: "battlefield:0", damage: 1 }],
      },
    );
    const attackers = Object.values(g.state.cards).filter(
      (card) => card.cardId === unit && card.controller === "p1" && card.zone === "board",
    );
    const defender = g.id("p2", unit, "board");
    const attack = (id: string) =>
      g.act("p1", { type: "move", cards: [id], destination: "battlefield:0" });
    attack(attackers[0].id);
    if (caster === "p2") g.pass();
    play(g, caster, consult, []);
    expect(g.state.cards[defender].damage).toBe(1);
    g.pass();
    const resumed = applyAction(JSON.parse(JSON.stringify(g.state)), g.state.priority, {
      type: "pass",
    });
    g.pass();
    expect(resumed).toEqual({ ok: true, state: g.state });
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.showdown).toBeUndefined();
    expect(g.state.cards[attackers[0].id]).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(g.state.cards[defender]).toMatchObject({ location: "battlefield:0", damage: 0 });
    expect(g.state.battlefields[0].controller).toBe("p2");
    expect(g.state.events.filter((e) => e.type === "combatDamage")).toHaveLength(0);
    expect(g.state.events.filter((e) => e.type === "skippedCombatDamageStep")).toHaveLength(1);

    attack(attackers[1].id);
    g.pass();
    g.pass();
    expect(g.state.prompt).toMatchObject({ type: "damage", player: "p1" });
    g.act("p1", { type: "assignDamage", order: [defender] });
    g.act("p2", { type: "assignDamage", order: [attackers[1].id] });
    expect(g.state.cards[attackers[1].id].zone).toBe("trash");
    expect(g.state.cards[defender].zone).toBe("trash");
  });
}
