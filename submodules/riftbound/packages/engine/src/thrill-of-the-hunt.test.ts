import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, suggestedActions } from "./index.ts";
import type { PlayerId, PlayerFixture } from "./index.ts";
const thrill = "unl-184-219",
  unit = "ogn-219-298",
  token = "ogn-271-298",
  retreat = "ogn-104-298";
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
function setup(player: PlayerId, own: PlayerFixture = {}, enemy: PlayerFixture = {}) {
  const opponent = player === "p1" ? "p2" : "p1";
  const resources = () => runes.flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  const g = new RiftboundTestEngine(
    {
      [player]: {
        ...own,
        hand: [thrill, ...(own.hand ?? [])],
        board: [...resources(), ...(own.board ?? [])],
      },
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
function cast(g: RiftboundTestEngine, player: PlayerId, card: string, id: string) {
  const c = getGameplayCard(card).cost;
  g.energy(player, c.energy);
  if (c.power)
    g.power(player, runes.find((r) => getGameplayCard(r).domains.includes(c.domains[0]))!, c.power);
  g.act(player, { type: "play", card: g.id(player, card, "hand"), targets: [[id]] });
}
// Official Core 355.17, 356.1.b, 359.3.e.16 and imported Riot card text.
describe("Thrill of the Hunt's instructed play", () => {
  for (const player of ["p1", "p2"] as const) {
    it(`${player} chooses any battlefield on unit finalization, ignores its base cost, and cannot choose base`, () => {
      const g = setup(
        player,
        { board: [{ cardId: unit, buff: 1, damage: 1 }] },
        { board: [{ cardId: unit, location: "battlefield:1" }] },
      );
      const id = g.id(player, unit, "board"),
        version = g.state.cards[id].version;
      cast(g, player, thrill, id);
      settle(g);
      expect(g.state.prompt).toMatchObject({ type: "finalizePlay", player });
      expect(g.state.cards[id]).toMatchObject({ zone: "chain", buff: 0, damage: 0 });
      const actions = [...suggestedActions(g.state, player)];
      for (const location of ["battlefield:0", "battlefield:1"])
        expect(actions).toContainEqual(
          expect.objectContaining({ type: "play", card: id, location }),
        );
      const before = g.state;
      expect(g.attempt(player, { type: "play", card: id, location: `${player}:base` }).ok).toBe(
        false,
      );
      expect(g.state).toEqual(before);
      g.act(player, { type: "play", card: id, location: "battlefield:1" });
      settle(g);
      expect(g.state.cards[id]).toMatchObject({
        zone: "board",
        controller: player,
        location: "battlefield:1",
        ready: false,
      });
      expect(g.state.cards[id].version).toBeGreaterThan(version);
      expect(g.state.players[player].energy).toBe(0);
      expect(g.state.events.filter((e) => e.type === "banished" && e.card === id)).toHaveLength(1);
    });
    it(`${player}'s borrowed unit is replayed by its owner without granting that play to the caster`, () => {
      const owner = player === "p1" ? "p2" : "p1";
      const g = setup(player, { board: [{ cardId: unit, owner }] });
      const id = g.id(player, unit, "board");
      cast(g, player, thrill, id);
      settle(g);
      expect(g.state.prompt).toMatchObject({ type: "finalizePlay", player: owner });
      expect(g.attempt(player, { type: "play", card: id, location: "battlefield:1" }).ok).toBe(
        false,
      );
      g.act(owner, { type: "play", card: id, location: "battlefield:1" });
      settle(g);
      expect(g.state.cards[id]).toMatchObject({
        zone: "board",
        controller: owner,
        owner,
        location: "battlefield:1",
      });
      expect(g.state.players[owner].energy).toBe(0);
    });
    it(`${player} cannot target an enemy unit, preserving payment and the spell on failure`, () => {
      const opponent = player === "p1" ? "p2" : "p1";
      const g = setup(player, {}, { board: [{ cardId: unit }] });
      const id = g.id(opponent, unit, "board"),
        before = g.state;
      expect(
        g.attempt(player, { type: "play", card: g.id(player, thrill, "hand"), targets: [[id]] }).ok,
      ).toBe(false);
      expect(g.state).toEqual(before);
    });
    it(`${player}'s banished unit token ceases to exist instead of being replayed`, () => {
      const g = setup(player, { board: [{ cardId: token }] }),
        id = g.id(player, token, "board");
      cast(g, player, thrill, id);
      settle(g);
      expect(g.state.cards[id].zone).toBe("removed");
      expect(g.state.prompt).toBeUndefined();
      expect(g.state.pendingPlays ?? []).toEqual([]);
      expect(g.state.events.filter((e) => e.type === "played" && e.card === id)).toEqual([]);
    });
  }
  it("a returned target mistargets instead of being banished from hand", () => {
    const g = setup("p1", { hand: [retreat], board: [{ cardId: unit }] }),
      id = g.id("p1", unit, "board");
    cast(g, "p1", thrill, id);
    cast(g, "p1", retreat, id);
    settle(g);
    expect(g.state.cards[id].zone).toBe("hand");
    expect(g.state.pendingPlays ?? []).toEqual([]);
    expect(g.state.events.filter((e) => e.type === "banished" && e.card === id)).toEqual([]);
  });
  it("Mageseeker Warden's prohibition overrides the any-battlefield permission", () => {
    const g = setup(
      "p1",
      { board: [{ cardId: unit }] },
      { board: [{ cardId: "ogn-070-298", location: "battlefield:0" }] },
    );
    const id = g.id("p1", unit, "board");
    cast(g, "p1", thrill, id);
    settle(g);
    expect([...suggestedActions(g.state, "p1")].filter((a) => a.type === "play")).toEqual([]);
    for (const location of ["p1:base", "battlefield:0", "battlefield:1"] as const)
      expect(g.attempt("p1", { type: "play", card: id, location }).ok).toBe(false);
    g.act("p1", { type: "cancelPlay" });
    settle(g);
    expect(g.state.cards[id].zone).toBe("banished");
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.pendingPlays ?? []).toEqual([]);
  });
});
