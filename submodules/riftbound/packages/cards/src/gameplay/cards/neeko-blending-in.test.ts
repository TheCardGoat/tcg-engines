import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
  createTestGame,
  deckIssues,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, DeckList } from "../../../../engine/src/index.ts";
const neeko = "rad-167-167",
  monk = "ogn-257-298",
  bounty = "ogn-267-298",
  jinx = "ogn-251-298",
  unit = "ogn-219-298",
  retreat = "ogn-104-298",
  kill = "ogn-229-298";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [neeko],
        legend: "ogs-023-024",
        additionalLegends: [monk, bounty, jinx],
        ...p1,
        board: [...resources(), ...(p1.board ?? [])],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
function fund(g: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  if (g.state.priority !== player) g.pass();
  const c = getGameplayCard(cardId).cost;
  g.energy(player, c.energy);
  if (c.power) g.power(player, runes[c.domains[0] ?? "mind"], c.power);
}
function play(g: RiftboundTestEngine, cardId = neeko, targets: string[][] = []) {
  fund(g, cardId);
  const id = g.id("p1", cardId, "hand");
  g.playerOne.play(id, { targets });
  settle(g);
  return id;
}
function choose(g: RiftboundTestEngine, cardId = monk) {
  const p = g.state.prompt;
  if (p?.type !== "choice") throw new Error(`No legend choice: ${p?.type}`);
  const option = p.options.findIndex((o) => o.label === getGameplayCard(cardId).name);
  expect(option).toBeGreaterThanOrEqual(0);
  const action = { type: "chooseOption" as const, option };
  expect([...suggestedActions(g.state, "p1")]).toContainEqual(action);
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  settle(g);
  return g.id("p1", cardId, "legend");
}
function deck(extra: Partial<DeckList> = {}): DeckList {
  return {
    legend: "ogs-023-024",
    champion: "ogs-007-024",
    main: [neeko, ...Array(4).fill(unit)],
    runes: [runes.body],
    battlefields: ["ogn-278-298"],
    ...extra,
  };
}
describe("Neeko, Blending In registration", () => {
  it.each(
    [[], [monk], [monk, bounty], [monk, bounty, jinx]].map((additionalLegends) => ({
      additionalLegends,
    })),
  )("accepts the errata's zero-to-three legend choices: %j", ({ additionalLegends }) => {
    expect(deckIssues(deck({ additionalLegends }), false)).toEqual([]);
  });
  it("accepts a sideboard Neeko without putting its choices or sideboard cards in any zone", () => {
    const d = deck({
      main: Array(4).fill(unit),
      sideboard: [neeko],
      additionalLegends: [monk, jinx],
    });
    expect(deckIssues(d, false)).toEqual([]);
    const s = createTestGame({ players: [d, d], seed: 1 });
    expect(s.players.p1.additionalLegends).toEqual([monk, jinx]);
    expect(Object.values(s.cards).some((c) => [monk, jinx, neeko].includes(c.cardId))).toBe(false);
    expect(projectGame(s, "p1").players.p1.additionalLegends).toEqual([monk, jinx]);
    expect(projectGame(s, "p2").players.p1.additionalLegends).toBeUndefined();
    expect(projectGame(s).players.p1.additionalLegends).toBeUndefined();
  });
  it("rejects choices without a registered Neeko, excess, duplicate names, wrong types and unknown cards", () => {
    expect(
      deckIssues(deck({ main: Array(4).fill(unit), additionalLegends: [monk] }), false),
    ).toContain("Deck permits at most 0 extra legends");
    expect(
      deckIssues(deck({ additionalLegends: [monk, bounty, jinx, "ogn-253-298"] }), false),
    ).toContain("Deck permits at most 3 extra legends");
    for (const additionalLegends of [[monk, monk], [monk, "ogn-304-298"], ["ogs-023-024"]])
      expect(deckIssues(deck({ additionalLegends }), false)).toContain(
        "Extra legends must have different names, including the starting legend",
      );
    expect(deckIssues(deck({ additionalLegends: [unit] }), false)).toContain(
      `Extra choice must be a non-token legend: ${unit}`,
    );
    expect(deckIssues(deck({ additionalLegends: ["missing"] }), false)).toContain(
      "Unknown extra legend: missing",
    );
  });
  it("does not expand the main deck's domain identity through additional legends", () => {
    expect(deckIssues(deck({ additionalLegends: [jinx] }), false)).toEqual([]);
    expect(
      deckIssues(deck({ additionalLegends: [jinx], main: [neeko, "ogn-007-298"] }), false),
    ).toContain("Outside legend domain identity: ogn-007-298");
  });
});
describe("Neeko's created legends", () => {
  it("privately chooses on resolution and creates a ready non-token legend with ordinary abilities", () => {
    const g = setup();
    expect(Object.values(g.state.cards).some((c) => c.cardId === monk)).toBe(false);
    const source = play(g);
    expect(projectGame(g.state, "p2").prompt).toEqual({ type: "choice", player: "p1" });
    const id = choose(g);
    expect(g.state.players.p1.played).toBe(1);
    expect(g.state.cards[id]).toMatchObject({
      zone: "legend",
      owner: "p1",
      controller: "p1",
      ready: true,
      createdBy: { id: source, version: g.state.cards[source].version },
    });
    g.energy("p1", 1);
    g.playerOne.activate(id, 0, { targets: [[source]] });
    settle(g);
    expect(g.state.cards[source].buff).toBe(1);
    expect(g.state.cards[id].ready).toBe(false);
    expect(g.ids("p1", "ogs-023-024", "legend")).toHaveLength(1);
  });
  it("allows a friendly-legend target to ready one created legend without readying the others", () => {
    const ward = "rad-040-167",
      g = setup({ hand: [neeko, neeko, ward] }),
      first = play(g),
      a = choose(g);
    play(g);
    const b = choose(g, bounty);
    g.energy("p1", 1);
    g.playerOne.activate(a, 0, { targets: [[first]] });
    settle(g);
    g.playerOne.activate(b, 0, { targets: [[first]] });
    settle(g);
    play(g, ward);
    expect(g.state.prompt?.type).toBe("targets");
    g.playerOne.chooseTargets([[a]]);
    settle(g);
    expect(g.state.cards[a].ready).toBe(true);
    expect(g.state.cards[b].ready).toBe(false);
  });
  it("shares choices between copies, omits existing legends and cannot create a fourth", () => {
    const g = setup({ hand: [neeko, neeko, neeko, neeko] });
    const sources: string[] = [];
    for (const legend of [monk, bounty, jinx]) {
      sources.push(play(g));
      const p = g.state.prompt;
      if (p?.type !== "choice") throw new Error("Missing choice");
      expect(p.options).toHaveLength(3 - sources.length + 1);
      choose(g, legend);
    }
    play(g);
    expect(g.state.prompt).toBeUndefined();
    expect(Object.values(g.state.cards).filter((c) => c.zone === "legend")).toHaveLength(4);
  });
  it.each([retreat, kill])(
    "ceases the exact created legend when its Neeko leaves via %s",
    (removal) => {
      const g = setup({ hand: [neeko, removal] }),
        source = play(g),
        legend = choose(g);
      play(g, removal, [[source]]);
      expect(g.state.cards[legend].zone).toBe("removed");
      expect(g.ids("p1", "ogs-023-024", "legend")).toHaveLength(1);
      expect(g.state.events.some((e) => e.type === "killed" && e.card === legend)).toBe(false);
    },
  );
  it("leaves another Neeko's legend in play and makes the departed one's choice available again", () => {
    const g = setup({ hand: [neeko, neeko, retreat] }),
      first = play(g),
      a = choose(g),
      second = play(g),
      b = choose(g, bounty);
    play(g, retreat, [[first]]);
    expect(g.state.cards[a].zone).toBe("removed");
    expect(g.state.cards[b]).toMatchObject({ zone: "legend", createdBy: { id: second } });
    play(g);
    const replacement = choose(g);
    expect(replacement).not.toBe(a);
    expect(g.state.cards[replacement].createdBy?.version).toBe(g.state.cards[first].version);
  });
  it("does not create a legend if Neeko leaves before the play effect resolves", () => {
    const g = setup({ hand: [neeko, retreat] });
    fund(g, neeko);
    const source = g.id("p1", neeko, "hand");
    g.playerOne.play(source);
    play(g, retreat, [[source]]);
    expect(g.state.prompt).toBeUndefined();
    expect(Object.values(g.state.cards).filter((c) => c.createdBy)).toHaveLength(0);
  });
  it("keeps the original player's legend when Neeko changes control, then removes it on departure", () => {
    const ready = "rad-010-167",
      possess = "ogn-203-298",
      g = setup({ hand: [neeko, ready] }, { hand: [possess, retreat] }),
      source = play(g),
      legend = choose(g);
    play(g, ready, [[source]]);
    g.playerOne.move([source], "battlefield:0");
    settle(g);
    g.pass();
    g.pass();
    settle(g);
    g.playerOne.endTurn();
    settle(g);
    fund(g, possess, "p2");
    g.playerTwo.play(g.id("p2", possess, "hand"), { targets: [[source]] });
    settle(g);
    expect(g.state.cards[source]).toMatchObject({ controller: "p2", zone: "board" });
    expect(g.state.cards[legend]).toMatchObject({ controller: "p1", owner: "p1", zone: "legend" });
    fund(g, retreat, "p2");
    g.playerTwo.play(g.id("p2", retreat, "hand"), { targets: [[source]] });
    settle(g);
    expect(g.state.cards[legend].zone).toBe("removed");
  });
  it("does nothing with an empty registered pool", () => {
    const g = setup({ additionalLegends: [] });
    play(g);
    expect(g.state.prompt).toBeUndefined();
    expect(Object.values(g.state.cards).filter((c) => c.createdBy)).toHaveLength(0);
  });
  it("rejects another player's or out-of-range legend choice and rolls back", () => {
    const g = setup();
    play(g);
    const before = g.state;
    g.playerTwo.expectFailure({ type: "chooseOption", option: 0 });
    g.playerOne.expectFailure({ type: "chooseOption", option: 3 });
    expect(g.state).toEqual(before);
    choose(g);
  });
  it.each([false, true])(
    "a Kharox-borrowed Neeko uses only its controller's registration: %s",
    (registered) => {
      const kharox = "ven-114-166",
        g = setup(
          { hand: [], additionalLegends: registered ? [bounty] : [], board: [{ cardId: kharox }] },
          { trash: [neeko], additionalLegends: [monk] },
        );
      g.energy("p1", 6);
      g.power("p1", runes.chaos, 2);
      g.playerOne.activate(g.id("p1", kharox, "board"), 0);
      settle(g);
      g.playerOne.chooseTargets([["p2"]]);
      settle(g);
      const source = g.id("p2", neeko, "trash");
      g.playerOne.chooseTargets([[source]]);
      settle(g);
      g.playerOne.play(source);
      settle(g);
      expect(g.state.cards[source]).toMatchObject({ owner: "p2", controller: "p1", zone: "board" });
      if (registered) {
        const legend = choose(g, bounty);
        expect(g.state.cards[legend].owner).toBe("p1");
      } else expect(g.state.prompt).toBeUndefined();
      expect(g.ids("p1", monk, "legend")).toHaveLength(0);
    },
  );
});
