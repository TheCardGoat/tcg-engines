import { afterEach, describe, expect, it, vi } from "vitest";
import * as definitions from "@tcg/riftbound-cards/gameplay";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { CardBehavior, GameplayCard } from "@tcg/riftbound-types";
import { RiftboundTestEngine, adjudicateMatch, applyMatchAction, projectMatch } from "./index.ts";
import type { Action, MatchAdjudication, PlayerFixture, PlayerId } from "./index.ts";
import { Match } from "./match-test-helpers.ts";
const discipline = "ogn-058-298",
  merchant = "ogn-185-298",
  poro = "ogn-013-298",
  unit = "ogn-219-298",
  gear = "sfd-095-221",
  brittle = "ven-003-166";
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");
function setup(
  p: PlayerId,
  own: PlayerFixture = {},
  enemy: PlayerFixture = {},
  fields = ["ogn-278-298", "ogn-278-298"],
) {
  const resources = () => runes.flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  const g = new Match();
  g.start();
  const game = new RiftboundTestEngine(
    {
      [p]: { ...own, board: [...resources(), ...(own.board ?? [])] },
      [other(p)]: { ...enemy, board: [...resources(), ...(enemy.board ?? [])] },
    },
    fields,
  ).state;
  game.turnPlayer = p;
  game.priority = p;
  g.state.game = game;
  return g;
}
function act(g: Match, p: PlayerId, action: Action) {
  g.act(p, { type: "gameAction", action });
}
function id(g: Match, p: PlayerId, card: string, zone = "board") {
  const value = Object.values(g.state.game!.cards).find(
    (c) => c.controller === p && c.cardId === card && c.zone === zone,
  )?.id;
  if (!value) throw Error(`Missing ${card}`);
  return value;
}
function energy(g: Match, p: PlayerId, count: number) {
  const ids = Object.values(g.state.game!.cards)
    .filter(
      (c) =>
        c.controller === p &&
        c.zone === "board" &&
        c.ready &&
        getGameplayCard(c.cardId).kind === "rune",
    )
    .map((c) => c.id);
  for (const rune of ids.slice(0, count)) act(g, p, { type: "rune", card: rune, mode: "energy" });
}
function judge(g: Match, command: MatchAdjudication) {
  const before = structuredClone(g.state),
    r = adjudicateMatch(g.state, command);
  expect(g.state).toEqual(before);
  if (!r.ok) throw Error(r.error);
  g.state = r.state;
}
function change(
  g: Match,
  p: PlayerId,
  extra: Partial<Extract<MatchAdjudication, { type: "changeDecision" }>> = {},
) {
  judge(g, {
    type: "changeDecision",
    player: p,
    level: "competitive",
    immediate: true,
    information: "none",
    ...extra,
  });
}
function refuse(
  g: Match,
  p: PlayerId,
  text: string,
  extra: Partial<Extract<MatchAdjudication, { type: "changeDecision" }>> = {},
) {
  const before = structuredClone(g.state),
    r = adjudicateMatch(g.state, {
      type: "changeDecision",
      player: p,
      level: "competitive",
      immediate: true,
      information: "none",
      ...extra,
    });
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.error).toContain(text);
  expect(r.state).toEqual(before);
  expect(g.state).toEqual(before);
}
const original = definitions.getGameplayCard,
  overrides = new Map<string, GameplayCard>();
function hypothetical(id: string, behavior: CardBehavior) {
  overrides.set(id, { ...original(id), behavior });
  vi.spyOn(definitions, "getGameplayCard").mockImplementation(
    (id) => overrides.get(id) ?? original(id),
  );
}
afterEach(() => {
  vi.restoreAllMocks();
  overrides.clear();
});
// October Tournament Rules 509.3–7, 701.5.b.2–3. Changes use the trusted match API.
describe("most recent gameplay decisions and rune refunds", () => {
  for (const p of ["p1", "p2"] as const) {
    for (const refundResources of [false, true])
      it(`${p} changes Discipline's target with rune refunds ${refundResources}`, () => {
        const g = setup(p, { hand: [discipline], board: [{ cardId: unit }, { cardId: unit }] });
        const spell = id(g, p, discipline, "hand"),
          targets = Object.values(g.state.game!.cards)
            .filter((c) => c.cardId === unit && c.controller === p && c.zone === "board")
            .map((c) => c.id);
        const beforeResources = structuredClone(g.state.game);
        energy(g, p, 2);
        const beforePlay = structuredClone(g.state.game);
        act(g, p, { type: "play", card: spell, targets: [[targets[0]]] });
        expect(g.state.game!.cards[spell].zone).toBe("chain");
        expect(g.state.game!.players[p].energy).toBe(0);
        change(g, p, { refundResources });
        expect(g.state.game).toEqual(refundResources ? beforeResources : beforePlay);
        expect(g.state.decision).toBeUndefined();
        if (refundResources) energy(g, p, 2);
        act(g, p, { type: "play", card: spell, targets: [[targets[1]]] });
        expect(g.state.game!.chain.at(-1)?.targets[0][0].id).toBe(targets[1]);
        expect(g.state.game!.players[p].finalized).toBe(1);
      });
    it(`${p} refunds both exhausted Energy runes and the recycled Power rune`, () => {
      const g = setup(p, { hand: [brittle] }, { board: [{ cardId: gear }] });
      const spell = id(g, p, brittle, "hand"),
        target = id(g, other(p), gear);
      const before = structuredClone(g.state.game);
      energy(g, p, 2);
      const power = Object.values(g.state.game!.cards).find(
        (c) => c.cardId === runes[0] && c.controller === p && c.zone === "board" && c.ready,
      )!.id;
      act(g, p, { type: "rune", card: power, mode: "power" });
      expect(g.state.game!.cards[power].zone).toBe("runeDeck");
      act(g, p, { type: "play", card: spell, targets: [[target]] });
      change(g, p, { refundResources: true });
      expect(g.state.game).toEqual(before);
      expect(g.state.game!.cards[power]).toMatchObject({ zone: "board", ready: true });
      expect(g.state.game!.players[p].power).toEqual({});
    });
    for (const level of ["casual", "competitive", "professional"] as const)
      it(`${p} may undo an uninterrupted rune conversion at ${level} without an immediacy requirement`, () => {
        const g = setup(p),
          rune = id(g, p, runes[0]),
          before = structuredClone(g.state.game);
        act(g, p, { type: "rune", card: rune, mode: "power" });
        change(g, p, { level, immediate: false });
        expect(g.state.game).toEqual(before);
      });
    for (const level of ["casual", "competitive", "professional"] as const)
      it(`${p}'s delayed permanent decision at ${level} follows the correct immediacy rule`, () => {
        const g = setup(p, { hand: [poro] });
        energy(g, p, 2);
        const before = structuredClone(g.state.game),
          card = id(g, p, poro, "hand");
        act(g, p, { type: "play", card });
        if (level === "casual") {
          change(g, p, { level, immediate: false });
          expect(g.state.game).toEqual(before);
        } else refuse(g, p, "must be immediate", { level, immediate: false });
      });
    it(`${p} changes Traveling Merchant's location immediately after playing it`, () => {
      const g = setup(p, {
        hand: [merchant],
        board: [{ cardId: unit, location: "battlefield:0" }],
      });
      energy(g, p, 2);
      const card = id(g, p, merchant, "hand"),
        before = structuredClone(g.state.game);
      act(g, p, { type: "play", card, location: "battlefield:0" });
      expect(g.state.game!.cards[card].location).toBe("battlefield:0");
      change(g, p);
      expect(g.state.game).toEqual(before);
      act(g, p, { type: "play", card });
      expect(g.state.game!.cards[card].location).toBe(`${p}:base`);
    });
    it(`${p} can add a second Pouty Poro to the same standard movement after changing the decision`, () => {
      const g = setup(p, { board: [{ cardId: poro }, { cardId: poro }] });
      const units = Object.values(g.state.game!.cards)
          .filter((c) => c.cardId === poro && c.controller === p && c.zone === "board")
          .map((c) => c.id),
        before = structuredClone(g.state.game);
      act(g, p, { type: "move", cards: [units[0]], destination: "battlefield:0" });
      change(g, p);
      expect(g.state.game).toEqual(before);
      act(g, p, { type: "move", cards: units, destination: "battlefield:0" });
      for (const card of units)
        expect(g.state.game!.cards[card]).toMatchObject({
          location: "battlefield:0",
          ready: false,
        });
    });
    it(`${p}'s passed focus closes the movement decision even before another game action`, () => {
      const g = setup(
        p,
        { board: [{ cardId: unit }] },
        { board: [{ cardId: poro, location: "battlefield:0" }] },
      );
      const card = id(g, p, unit);
      act(g, p, { type: "move", cards: [card], destination: "battlefield:0" });
      act(g, p, { type: "pass" });
      refuse(g, p, "No most recent decision");
    });
    for (const information of ["opponentReaction", "other"] as const)
      it(`${p} cannot reverse a move in response to ${information}`, () => {
        const g = setup(p, { board: [{ cardId: unit }] });
        act(g, p, { type: "move", cards: [id(g, p, unit)], destination: "battlefield:0" });
        refuse(g, p, "new information", { information });
      });
    it(`${p}'s head judge may allow a corrected-public-information decision; a floor judge may not`, () => {
      const g = setup(p, { board: [{ cardId: unit }] });
      const before = structuredClone(g.state.game);
      act(g, p, { type: "move", cards: [id(g, p, unit)], destination: "battlefield:0" });
      refuse(g, p, "new information", {
        information: "correctedPublicInformation",
        authority: "floorJudge",
        immediate: false,
      });
      change(g, p, {
        information: "correctedPublicInformation",
        authority: "headJudge",
        immediate: false,
      });
      expect(g.state.game).toEqual(before);
    });
    it(`${p}'s rejected action does not close the latest valid decision window`, () => {
      const g = setup(p, { board: [{ cardId: unit }] });
      const card = id(g, p, unit),
        before = structuredClone(g.state.game);
      act(g, p, { type: "move", cards: [card], destination: "battlefield:0" });
      const rejected = applyMatchAction(g.state, p, {
        type: "gameAction",
        action: { type: "move", cards: [card], destination: "battlefield:1" },
      });
      expect(rejected.ok).toBe(false);
      change(g, p);
      expect(g.state.game).toEqual(before);
    });
    it(`${p}'s later action and its reversal never reopen an earlier decision`, () => {
      const g = setup(p, { hand: [discipline], board: [{ cardId: unit }] });
      energy(g, p, 2);
      act(g, p, { type: "play", card: id(g, p, discipline, "hand"), targets: [[id(g, p, unit)]] });
      const afterSpell = structuredClone(g.state.game),
        rune = Object.values(g.state.game!.cards).find(
          (c) => c.controller === p && c.cardId === runes[0] && c.zone === "board" && c.ready,
        )!.id;
      act(g, p, { type: "rune", card: rune, mode: "energy" });
      change(g, p);
      expect(g.state.game).toEqual(afterSpell);
      refuse(g, p, "No most recent decision");
    });
    it(`${p}'s decision checkpoint round-trips privately and preserves an external clock announcement`, () => {
      const g = setup(p, { hand: [poro] });
      const before = structuredClone(g.state.game);
      energy(g, p, 2);
      act(g, p, { type: "play", card: id(g, p, poro, "hand") });
      judge(g, { type: "roundTime", mode: "swiss" });
      for (const viewer of [p, other(p)])
        expect(projectMatch(g.state, viewer)).not.toHaveProperty("decision");
      const command = {
        type: "changeDecision" as const,
        player: p,
        level: "competitive" as const,
        immediate: true,
        information: "none" as const,
        refundResources: true,
      };
      const json = adjudicateMatch(JSON.parse(JSON.stringify(g.state)), command);
      expect(json.ok).toBe(true);
      judge(g, command);
      if (json.ok) expect(json.state).toEqual(g.state);
      expect(g.state.game!.roundEnd).toMatchObject({ remainingTurns: 4 });
      expect(g.state.roundEnd).toEqual({ mode: "swiss" });
      expect(g.state.game!.players[p].hand).toEqual(before!.players[p].hand);
      expect(g.state.game!.players[p].energy).toBe(0);
    });
    it(`${p} can reverse Kennen before Burn's trigger resolves, but not after passing to resolve it`, () => {
      const kennen = "ven-113-166",
        g = setup(p, { hand: [kennen] });
      energy(g, p, 3);
      act(g, p, { type: "rune", card: id(g, p, runes[4]), mode: "power" });
      const card = id(g, p, kennen, "hand"),
        before = structuredClone(g.state.game);
      act(g, p, { type: "play", card });
      expect(g.state.game!.players[p].burnedThisTurn ?? 0).toBe(0);
      expect(g.state.game!.chain).toHaveLength(1);
      change(g, p);
      expect(g.state.game).toEqual(before);
      act(g, p, { type: "play", card });
      while (g.state.game!.chain.length) act(g, g.state.game!.priority, { type: "pass" });
      expect(g.state.game!.players[p].burnedThisTurn).toBe(2);
      refuse(g, p, "No most recent decision");
    });
    it(`${p}'s draw during a unit's execution requires a general remedy rather than a hidden-card rollback`, () => {
      hypothetical(unit, { effects: [{ type: "draw", amount: 1 }] });
      const g = setup(p, { hand: [unit] });
      energy(g, p, getGameplayCard(unit).cost.energy);
      act(g, p, { type: "play", card: id(g, p, unit, "hand") });
      refuse(g, p, "new information");
    });
    it(`${p}'s decision may not reverse a random recycle outcome`, () => {
      hypothetical(unit, { effects: [{ type: "recycle", from: "trash", amount: 2 }] });
      const g = setup(p, { hand: [unit], trash: [poro, gear] });
      energy(g, p, getGameplayCard(unit).cost.energy);
      act(g, p, { type: "play", card: id(g, p, unit, "hand") });
      expect(g.state.game!.prompt?.type).toBe("cards");
      const cards = [...g.state.game!.players[p].trash];
      act(g, p, { type: "chooseCards", cards });
      refuse(g, p, "random outcome");
    });
  }
});

describe("outside-note timing is public match policy", () => {
  it("notes are unavailable until initial battlefield reveal and stop before mulligans", () => {
    const g = new Match();
    expect(projectMatch(g.state, "p1").mayConsultOutsideNotes).toBe(false);
    g.act("p1", { type: "selectBattlefield", cardId: g.state.registered.p1.battlefields[0] });
    expect(projectMatch(g.state, "p1").mayConsultOutsideNotes).toBe(false);
    g.act("p2", { type: "selectBattlefield", cardId: g.state.registered.p2.battlefields[0] });
    for (const p of ["p1", "p2"] as const)
      expect(projectMatch(g.state, p).mayConsultOutsideNotes).toBe(true);
    g.act("p1", { type: "chooseFirstPlayer", player: "p1" });
    g.act("p1", { type: "confirmPreparation" });
    expect(projectMatch(g.state, "p1").mayConsultOutsideNotes).toBe(true);
    g.act("p2", { type: "confirmPreparation" });
    expect(g.state.game!.phase).toBe("mulligan");
    for (const p of ["p1", "p2"] as const)
      expect(projectMatch(g.state, p).mayConsultOutsideNotes).toBe(false);
  });
  it("notes are available between games, including sideboarding and revealed-field preparation", () => {
    const g = new Match();
    g.start();
    g.win("p1");
    expect(projectMatch(g.state, "p1").mayConsultOutsideNotes).toBe(true);
    g.select();
    expect(projectMatch(g.state, "p1").mayConsultOutsideNotes).toBe(true);
    g.begin("p2");
    expect(projectMatch(g.state, "p1").mayConsultOutsideNotes).toBe(false);
  });
  it("Core-policy matches do not claim tournament note restrictions", () => {
    const g = new Match(3, "core");
    expect(projectMatch(g.state, "p1")).not.toHaveProperty("mayConsultOutsideNotes");
  });
});

for (const p of ["p1", "p2"] as const) {
  it(`${p}'s pure priority pass retains the immediate spell decision while no new action occurs`, () => {
    const g = setup(p, { hand: [discipline], board: [{ cardId: unit }] });
    energy(g, p, 2);
    const before = structuredClone(g.state.game);
    act(g, p, { type: "play", card: id(g, p, discipline, "hand"), targets: [[id(g, p, unit)]] });
    act(g, p, { type: "pass" });
    expect(g.state.game!.priority).toBe(other(p));
    expect(g.state.game!.chain).toHaveLength(1);
    change(g, p);
    expect(g.state.game).toEqual(before);
  });
  it(`${p}'s rune conversion can be reversed after passing priority while retaining showdown focus`, () => {
    const g = setup(
      p,
      { hand: [discipline], board: [{ cardId: unit }] },
      { board: [{ cardId: poro, location: "battlefield:0" }] },
    );
    const target = id(g, p, unit);
    act(g, p, { type: "move", cards: [target], destination: "battlefield:0" });
    energy(g, p, 2);
    act(g, p, { type: "play", card: id(g, p, discipline, "hand"), targets: [[target]] });
    const before = structuredClone(g.state.game),
      rune = Object.values(g.state.game!.cards).find(
        (c) => c.controller === p && c.zone === "board" && c.ready && c.cardId === runes[0],
      )!.id;
    act(g, p, { type: "rune", card: rune, mode: "energy" });
    act(g, p, { type: "pass" });
    expect(g.state.game!.showdown?.focus).toBe(p);
    expect(g.state.game!.priority).toBe(other(p));
    change(g, p, { immediate: false });
    expect(g.state.game).toEqual(before);
    expect(g.state.game!.cards[rune].ready).toBe(true);
  });
}

for (const player of ["p1", "p2"] as const) {
  it(`a judge restores ${player}'s spent Energy and Power runes to before the play and preserves earlier banked Energy`, () => {
    const g = setup(player, { hand: [brittle] }, { board: [{ cardId: gear }] });
    const source = id(g, player, brittle, "hand"),
      target = id(g, other(player), gear);
    energy(g, player, 1);
    const banked = structuredClone(g.state.game!);
    const ready = Object.values(banked.cards).filter(
      (c) => c.controller === player && c.cardId === runes[0] && c.ready && c.zone === "board",
    );
    const payment = [
      { type: "rune", card: ready[0].id, mode: "energy" },
      { type: "rune", card: ready[1].id, mode: "power" },
    ] as const;
    for (const action of payment) act(g, player, action);
    act(g, player, { type: "play", card: source, targets: [[target]] });
    expect(g.state.game!.cards[source].zone).toBe("chain");
    const command = { type: "rewindPaidAction", player, source, payment } as const;
    for (const invalid of [
      { ...command, player: other(player) },
      { ...command, source: target },
      { ...command, payment: [...payment].reverse() },
    ]) {
      const result = adjudicateMatch(g.state, invalid);
      expect(result.ok).toBe(false);
      expect(result.state).toBe(g.state);
    }
    judge(g, { type: "roundTime", mode: "swiss" });
    const restored = adjudicateMatch(JSON.parse(JSON.stringify(g.state)), command);
    judge(g, command);
    expect(restored.state.game).toEqual(g.state.game);
    expect(g.state.game!.roundEnd).toMatchObject({ remainingTurns: 4 });
    expect(g.state.game!.players).toEqual(banked.players);
    expect(g.state.game!.cards).toEqual(banked.cards);
    expect(g.state.game!.chain).toEqual([]);
    expect(g.state.decision).toBeUndefined();
    for (const action of payment) act(g, player, action);
    act(g, player, { type: "play", card: source, targets: [[target]] });
    expect(g.state.game!.cards[source].zone).toBe("chain");
  });
}

it("a judge rewinds The Syren's activation and its payment without forcing the player to activate again", () => {
  const g = setup("p1", {
    board: [{ cardId: "ogn-184-298" }, { cardId: unit, location: "battlefield:0" }],
  });
  const before = structuredClone(g.state.game!);
  const source = id(g, "p1", "ogn-184-298"),
    target = id(g, "p1", unit);
  const payment = [{ type: "rune", card: id(g, "p1", runes[0]), mode: "energy" }] as const;
  act(g, "p1", payment[0]);
  act(g, "p1", { type: "activate", card: source, ability: 0, targets: [[target]] });
  expect(g.state.game!.cards[source].ready).toBe(false);
  expect(g.state.game!.chain.at(-1)?.source.id).toBe(source);
  judge(g, { type: "rewindPaidAction", player: "p1", source, payment });
  expect(g.state.game).toEqual(before);
  act(g, "p1", { type: "endTurn" });
  expect(g.state.game!.cards[target].location).toBe("battlefield:0");
});

it("a simple payment rewind cannot erase a private draw by the opposing player", () => {
  hypothetical(unit, { effects: [{ type: "draw", amount: 1, player: "opponent" }] });
  const g = setup("p1", { hand: [unit] });
  const source = id(g, "p1", unit, "hand");
  energy(g, "p1", getGameplayCard(unit).cost.energy);
  const count = g.state.game!.players.p2.hand.length;
  act(g, "p1", { type: "play", card: source });
  expect(g.state.game!.players.p2.hand).toHaveLength(count + 1);
  const result = adjudicateMatch(g.state, {
    type: "rewindPaidAction",
    player: "p1",
    source,
    payment: [],
  });
  expect(result.ok).toBe(false);
  expect(result.state).toBe(g.state);
});

for (const player of ["p1", "p2"] as const) {
  for (const outcome of ["rewound", "continued"] as const) {
    it(`${player}'s overpayment is ${outcome} without creating floating resources`, () => {
      const g = setup(player, { hand: [discipline], board: [{ cardId: unit }] });
      const source = id(g, player, discipline, "hand");
      const target = id(g, player, unit);
      const before = structuredClone(g.state.game!);
      const payment = Object.values(before.cards)
        .filter((c) => c.controller === player && c.zone === "board" && c.cardId === runes[0])
        .slice(0, 3)
        .map((c) => ({ type: "rune", card: c.id, mode: "energy" }) as const);
      for (const action of payment) act(g, player, action);
      act(g, player, { type: "play", card: source, targets: [[target]] });
      expect(g.state.game!.players[player].energy).toBe(1);
      // A judge receives a table state where the third Energy was wrongly spent.
      g.state.game!.players[player].energy = 0;
      const incident = { type: "overpayment", incidentId: "table-1", player } as const;
      const changed = adjudicateMatch(g.state, { ...incident, assessment: "changedResult" });
      expect(changed.ok).toBe(false);
      if (!changed.ok) expect(changed.error).toContain("General Error");
      expect(changed.state).toBe(g.state);
      if (outcome === "continued") act(g, g.state.game!.priority, { type: "pass" });
      const atRuling = structuredClone(g.state.game);
      const command =
        outcome === "rewound"
          ? ({
              ...incident,
              assessment: "ordinary",
              remedy: { type: "rewind", source, payment },
            } as const)
          : ({
              ...incident,
              assessment: "advantageous",
              remedy: { type: "cannotRewind" },
            } as const);
      judge(g, command);
      expect(g.state.overpayments).toEqual([
        {
          id: incident.incidentId,
          player,
          outcome,
          penalty: outcome === "continued" ? "warning" : "none",
        },
      ]);
      expect(g.state.game).toEqual(outcome === "rewound" ? before : atRuling);
      const retry = adjudicateMatch(g.state, command);
      expect(retry.ok).toBe(false);
      expect(retry.state).toBe(g.state);
      if (outcome === "continued") act(g, g.state.game!.priority, { type: "pass" });
      else energy(g, player, 2);
    });
  }
}
