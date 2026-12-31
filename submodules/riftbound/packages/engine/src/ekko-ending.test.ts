import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions, might } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const ekko = "rad-139-167",
  alternate = "rad-168-167",
  armory = "ogn-023-298",
  unit = "rad-038-167",
  discard = "ogn-219-298",
  gear = "sfd-095-221",
  consult = "ogn-083-298";
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
function setup(
  player: PlayerId,
  printing = ekko,
  own: PlayerFixture = {},
  enemy: PlayerFixture = {},
) {
  const opponent = player === "p1" ? "p2" : "p1",
    resources = () => runes.flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  const g = new RiftboundTestEngine(
    {
      [player]: { ...own, legend: printing, board: [...resources(), ...(own.board ?? [])] },
      [opponent]: { ...enemy, board: [...resources(), ...(enemy.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  if (player === "p2") g.act("p1", { type: "endTurn" });
  return g;
}
function settle(g: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = g.state;
    if (s.prompt?.type === "orderTriggers")
      g.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else g.pass();
  }
  throw new Error("Unsettled");
}
function fund(g: RiftboundTestEngine, p: PlayerId, card: string) {
  const c = getGameplayCard(card).cost;
  g.energy(p, c.energy);
  if (c.power)
    g.power(p, runes.find((id) => getGameplayCard(id).domains.includes(c.domains[0]))!, c.power);
}
function offer(player: PlayerId, printing = ekko, own: PlayerFixture = {}) {
  const g = setup(player, printing, own),
    source = g.id(player, printing, "legend");
  g.energy(player, 1);
  g.act(player, { type: "activate", card: source, ability: g.abilityId(source, "empower") });
  expect(g.state.cards[source].ready).toBe(false);
  expect(g.state.cards[source].empowermentCount ?? 0).toBe(0);
  settle(g);
  expect(g.state.cards[source].empowermentCount).toBe(1);
  g.act(player, { type: "endTurn" });
  g.act(player === "p1" ? "p2" : "p1", { type: "endTurn" });
  settle(g);
  expect(g.state.cards[source].ready).toBe(true);
  const action = { type: "activate" as const, card: source, ability: 1, costs: [[source]] };
  expect([...suggestedActions(g.state, player)]).toContainEqual(expect.objectContaining(action));
  g.act(player, action);
  expect(g.state.cards[source]).toMatchObject({ ready: false, empowermentCount: 0 });
  expect(g.state.players[player].nextUnitPlays ?? []).toHaveLength(0);
  settle(g);
  expect(g.state.players[player].nextUnitPlays).toHaveLength(1);
  return { g, source };
}
function playDiscounted(g: RiftboundTestEngine, p: PlayerId, card = unit) {
  const id = g.id(p, card, "hand"),
    cost = getGameplayCard(card).cost;
  g.energy(p, Math.max(0, cost.energy - 2));
  if (cost.power > 1)
    g.power(
      p,
      runes.find((id) => getGameplayCard(id).domains.includes(cost.domains[0]))!,
      cost.power - 1,
    );
  const action = { type: "play" as const, card: id };
  const saved = applyAction(JSON.parse(JSON.stringify(g.state)), p, action);
  expect(saved.ok).toBe(true);
  g.act(p, action);
  if (saved.ok)
    expect(JSON.parse(JSON.stringify(saved.state))).toEqual(JSON.parse(JSON.stringify(g.state)));
  return id;
}

describe("Ekko's linked next-unit discount and end-of-this-turn text", () => {
  for (const printing of [ekko, alternate])
    for (const player of ["p1", "p2"] as const) {
      it(`${player}'s ${printing} discounts Energy and Power and kills the unit at the end of this turn`, () => {
        const { g } = offer(player, printing, { hand: [unit] });
        const id = playDiscounted(g, player);
        expect(g.state.players[player].energy).toBe(0);
        expect(g.state.players[player].nextUnitPlays ?? []).toEqual([]);
        expect(g.state.cards[id]).toMatchObject({ zone: "board", ready: false });
        expect(g.state.cards[id].grantedTriggers).toHaveLength(1);
        expect(might(g.state, g.state.cards[id])).toBe(4);
        g.act(player, { type: "endTurn" });
        settle(g);
        expect(g.state.cards[id].zone).toBe("trash");
        expect(g.state.events.filter((e) => e.type === "killed" && e.card === id)).toHaveLength(1);
        expect(g.state.turnPlayer).not.toBe(player);
      });
      it(`${player}'s ${printing} plus Unlicensed Armory saves the unit without another kill next turn`, () => {
        const { g } = offer(player, printing, {
          hand: [unit, discard],
          board: [{ cardId: armory }],
        });
        const id = playDiscounted(g, player);
        g.act(player, {
          type: "activate",
          card: g.id(player, armory, "board"),
          ability: 0,
          costs: [[g.id(player, discard, "hand")]],
          targets: [[id]],
        });
        settle(g);
        g.act(player, { type: "endTurn" });
        settle(g);
        expect(g.state.prompt).toMatchObject({ type: "replacementPayment", player, unit: id });
        g.power(player, runes[0]);
        g.act(player, { type: "payDeathReplacement", pay: true });
        settle(g);
        expect(g.state.cards[id]).toMatchObject({
          zone: "board",
          location: `${player}:base`,
          ready: false,
        });
        expect(g.state.cards[id].grantedTriggers).toEqual([]);
        g.act(player === "p1" ? "p2" : "p1", { type: "endTurn" });
        settle(g);
        g.act(player, { type: "endTurn" });
        settle(g);
        expect(g.state.cards[id].zone).toBe("board");
        expect(
          g.state.events.filter((e) => e.type === "deathReplaced" && e.card === id),
        ).toHaveLength(1);
        expect(g.state.events.filter((e) => e.type === "killed" && e.card === id)).toHaveLength(0);
      });
    }
  it("cannot activate the disempower ability while unempowered, or after Empower exhausted the legend", () => {
    const g = setup("p1"),
      source = g.id("p1", ekko, "legend"),
      action = { type: "activate" as const, card: source, ability: 1 },
      before = g.state;
    expect(g.attempt("p1", action).ok).toBe(false);
    expect(g.state).toEqual(before);
    g.energy("p1", 1);
    g.act("p1", { type: "activate", card: source, ability: g.abilityId(source, "empower") });
    settle(g);
    const exhausted = g.state;
    expect(g.attempt("p1", action).ok).toBe(false);
    expect(g.state).toEqual(exhausted);
  });
  it("failed unit payment preserves the discount and never grants the kill text", () => {
    const { g } = offer("p1", ekko, { hand: [unit] }),
      id = g.id("p1", unit, "hand");
    g.energy("p1", 1);
    const before = g.state;
    expect(g.attempt("p1", { type: "play", card: id }).ok).toBe(false);
    expect(g.state).toEqual(before);
    g.energy("p1", 1);
    g.act("p1", { type: "play", card: id });
    expect(g.state.cards[id].grantedTriggers).toHaveLength(1);
    expect(g.state.players.p1.nextUnitPlays ?? []).toEqual([]);
  });
  it("gear, spells, and activated abilities do not consume a next-unit discount", () => {
    const { g } = offer("p1", ekko, {
      hand: [unit, gear, consult],
      board: [{ cardId: gear }, { cardId: discard }],
    });
    const sourceGear = g.id("p1", gear, "board"),
      target = g.id("p1", discard, "board");
    g.power("p1", runes[3]);
    g.act("p1", { type: "activate", card: sourceGear, ability: 0, targets: [[target]] });
    settle(g);
    for (const card of [gear, consult]) {
      fund(g, "p1", card);
      g.act("p1", { type: "play", card: g.id("p1", card, "hand") });
      settle(g);
      expect(g.state.players.p1.nextUnitPlays).toHaveLength(1);
    }
    const id = playDiscounted(g, "p1");
    expect(g.state.cards[id].grantedTriggers).toHaveLength(1);
  });
  it("only the first unit consumes the discount and receives the end kill", () => {
    const { g } = offer("p1", ekko, { hand: [unit, unit] });
    const first = playDiscounted(g, "p1"),
      second = g.id("p1", unit, "hand");
    fund(g, "p1", unit);
    g.act("p1", { type: "play", card: second });
    g.act("p1", { type: "endTurn" });
    settle(g);
    expect(g.state.cards[first].zone).toBe("trash");
    expect(g.state.cards[second].zone).toBe("board");
  });
  it("the unused discount expires instead of attaching a kill to a later turn's unit", () => {
    const { g } = offer("p1", ekko, { hand: [unit] });
    g.act("p1", { type: "endTurn" });
    g.act("p2", { type: "endTurn" });
    settle(g);
    const id = g.id("p1", unit, "hand");
    fund(g, "p1", unit);
    g.act("p1", { type: "play", card: id });
    g.act("p1", { type: "endTurn" });
    settle(g);
    expect(g.state.cards[id].zone).toBe("board");
    expect(g.state.cards[id].grantedTriggers).toEqual([]);
  });
  it("returning and replaying the discounted unit removes its old grant", () => {
    const retreat = "ogn-104-298",
      { g } = offer("p1", ekko, { hand: [unit, retreat] });
    const id = playDiscounted(g, "p1");
    fund(g, "p1", retreat);
    g.act("p1", { type: "play", card: g.id("p1", retreat, "hand"), targets: [[id]] });
    settle(g);
    expect(g.state.cards[id].grantedTriggers).toEqual([]);
    fund(g, "p1", unit);
    g.act("p1", { type: "play", card: id });
    g.act("p1", { type: "endTurn" });
    settle(g);
    expect(g.state.cards[id].zone).toBe("board");
  });
  it("a unit played from a pending effect also receives the linked discount and text", () => {
    const rush = "sfd-188-221",
      { g } = offer("p1", ekko, { hand: [rush], deck: [discard, unit, discard] });
    const id = g.state.players.p1.deck[0];
    expect(g.state.cards[id].cardId).toBe(unit);
    fund(g, "p1", rush);
    g.act("p1", { type: "play", card: g.id("p1", rush, "hand") });
    settle(g);
    g.act("p1", { type: "chooseCards", cards: [id] });
    expect(g.state.prompt?.type).toBe("finalizePlay");
    const action = { type: "play" as const, card: id, location: "p1:base" as const };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[id].grantedTriggers).toHaveLength(1);
    g.act("p1", { type: "endTurn" });
    settle(g);
    expect(g.state.cards[id].zone).toBe("trash");
  });
  it("a directly played token is the next unit and only the first token receives the kill", () => {
    const display = "rad-127-167",
      { g } = offer("p1", ekko, { hand: [display] });
    fund(g, "p1", display);
    g.act("p1", { type: "play", card: g.id("p1", display, "hand") });
    settle(g);
    const tokens = g.ids("p1", "ogn-271-298", "board");
    expect(tokens).toHaveLength(2);
    expect(tokens.map((id) => g.state.cards[id].grantedTriggers?.length ?? 0)).toEqual([1, 0]);
    expect(g.state.players.p1.nextUnitPlays ?? []).toEqual([]);
    g.act("p1", { type: "endTurn" });
    settle(g);
    expect(g.ids("p1", "ogn-271-298", "board")).toHaveLength(1);
  });
});

for (const player of ["p1", "p2"] as const) {
  it(`${player}'s end kills a granted unit controlled by the other player, returning it to its owner`, () => {
    const opponent = player === "p1" ? "p2" : "p1";
    const g = setup(player, ekko, {}, { board: [{ cardId: unit, owner: player }] });
    const id = g.id(opponent, unit, "board");
    // Arrange a unit stolen earlier this turn; retain the exact printed Ekko grant.
    const effect = getGameplayCard(ekko).behavior?.activated?.[1].effects[0];
    if (effect?.type !== "nextUnit" || !effect.trigger) throw new Error("Missing Ekko grant");
    let state = g.state;
    state.cards[id].grantedTriggers = [structuredClone(effect.trigger)];
    const end = applyAction(state, player, { type: "endTurn" });
    expect(end.ok).toBe(true);
    if (!end.ok) throw new Error(end.error);
    state = end.state;
    expect(state.chain).toHaveLength(1);
    for (let i = 0; i < 2; i++) {
      const pass = applyAction(state, state.priority, { type: "pass" });
      if (!pass.ok) throw new Error(pass.error);
      state = pass.state;
    }
    expect(state.cards[id]).toMatchObject({ zone: "trash", owner: player, controller: player });
    expect(state.players[player].trash).toContain(id);
    expect(state.players[opponent].trash).not.toContain(id);
    expect(state.events.filter((e) => e.type === "killed" && e.card === id)).toHaveLength(1);
    expect(state.turnPlayer).toBe(opponent);
  });
}

for (const player of ["p1", "p2"] as const) {
  it(`${player}'s pending token plays consume the next-unit grant exactly once`, () => {
    const display = "rad-127-167",
      breacher = "sfd-029-221";
    const { g } = offer(player, ekko, { hand: [display], board: [{ cardId: breacher }] });
    fund(g, player, display);
    g.act(player, { type: "play", card: g.id(player, display, "hand") });
    settle(g);
    expect(g.state.prompt?.type).toBe("finalizePlay");
    expect(g.state.pendingPlays).toHaveLength(2);
    const ids: string[] = [];
    for (let i = 0; i < 2; i++) {
      const prompt = g.state.prompt;
      if (prompt?.type !== "finalizePlay") throw new Error("Missing pending token");
      const id = prompt.pending.card;
      ids.push(id);
      g.act(player, { type: "play", card: id });
      settle(g);
      expect(g.state.cards[id].grantedTriggers).toHaveLength(i === 0 ? 1 : 0);
      expect(g.state.players[player].nextUnitPlays ?? []).toEqual([]);
    }
    g.act(player, { type: "endTurn" });
    settle(g);
    expect(g.state.cards[ids[0]].zone).toBe("removed");
    expect(g.state.cards[ids[1]].zone).toBe("board");
  });
}
