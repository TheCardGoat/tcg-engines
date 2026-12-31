import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  definition,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const raider = "rad-019-167",
  unit = "ogn-219-298",
  gear = "rad-150-167",
  retreat = "ogn-104-298",
  encore = "rad-152-167";
const runes = testRunes;
const resources = () => runeBoard(12);
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(g: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const c = getGameplayCard(id).cost;
  g.asPlayer(player).energy(c.energy);
  if (c.power) g.asPlayer(player).power(runes[c.domains[0] ?? "fury"], c.power);
}
function cast(
  g: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(g, id, player);
  const card = g.id(player, id, "hand");
  g.asPlayer(player).play(card, { targets });
  g.settle({ triggerOrder: "listed" });
  return card;
}
function end(g: RiftboundTestEngine) {
  g.asPlayer(g.state.turnPlayer).endTurn();
  g.settle({ triggerOrder: "listed" });
}
describe("Firebrand Raider", () => {
  it("enters ready, then readies only enemy units through its separate play trigger", () => {
    const g = setup(
      {
        hand: [raider],
        board: [
          { cardId: unit, ready: false },
          { cardId: gear, ready: false },
        ],
      },
      {
        board: [
          { cardId: unit, ready: false },
          { cardId: unit, ready: false, location: "battlefield:1" },
          { cardId: unit },
          { cardId: gear, ready: false },
        ],
      },
    );
    const enemies = g.ids("p2", unit, "board"),
      source = g.id("p1", raider, "hand"),
      friendly = g.id("p1", unit, "board");
    fund(g, raider);
    const action = { type: "play" as const, card: source };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.card(source).ready).toBe(true);
    expect(g.state.chain).toHaveLength(1);
    expect(g.card(enemies[0]).ready).toBe(false);
    g.settle({ triggerOrder: "listed" });
    for (const card of enemies) expect(g.card(card).ready).toBe(true);
    expect(g.card(friendly).ready).toBe(false);
    expect(g.card(g.id("p2", gear, "board")).ready).toBe(false);
    expect(
      g.state.events.filter((e) => e.type === "readied" && enemies.includes(e.card ?? "")),
    ).toHaveLength(2);
    expect(g.state.events.some((e) => e.type === "readied" && e.card === source)).toBe(false);
  });
  it.each(["p1", "p2"] as const)(
    "makes a later %s unit enter ready without a ready event",
    (player) => {
      const g = setup(
        { hand: player === "p1" ? [unit] : [], board: [{ cardId: raider }] },
        { hand: player === "p2" ? [unit] : [] },
      );
      if (player === "p2") end(g);
      const card = cast(g, unit, [], player);
      expect(g.card(card).ready).toBe(true);
      expect(g.state.events.some((e) => e.type === "readied" && e.card === card)).toBe(false);
    },
  );
  it("makes unit tokens enter ready while exhausted Gold remains exhausted", () => {
    const g = setup({ hand: [encore, "rad-100-167"], board: [{ cardId: raider }] });
    fund(g, encore);
    g.playerOne.play(g.id("p1", encore, "hand"), { modes: [1, 2], targets: [[]] });
    g.settle({ triggerOrder: "listed" });
    for (let i = 0; i < 2; i++) {
      g.playerOne.chooseLocation("p1:base");
      g.settle({ triggerOrder: "listed" });
    }
    const tokens = g.ids("p1", "ven-t04", "board");
    expect(tokens).toHaveLength(2);
    for (const id of tokens) expect(g.card(id).ready).toBe(true);
    cast(g, "rad-100-167");
    const gold = g.id("p1", "unl-t05", "board");
    expect(g.card(gold).ready).toBe(false);
  });
  it("prevents both players' units from Awakening while runes, gear, and legends still ready", () => {
    const iron = "rad-143-167";
    const g = setup(
      {
        legend: iron,
        trash: [unit],
        board: [
          { cardId: raider, ready: false },
          { cardId: unit, ready: false },
          { cardId: gear, ready: false },
          { cardId: runes.calm, ready: false },
        ],
      },
      {
        board: [
          { cardId: unit, ready: false },
          { cardId: gear, ready: false },
          { cardId: runes.calm, ready: false },
        ],
      },
    );
    const source = g.id("p1", raider, "board"),
      own = g.id("p1", unit, "board"),
      enemy = g.id("p2", unit, "board"),
      legend = g.id("p1", iron, "legend");
    g.playerOne.activate(legend, 0, { costs: [[g.id("p1", unit, "trash")]] });
    expect(g.card(legend).ready).toBe(false);
    end(g);
    expect(g.card(enemy).ready).toBe(false);
    expect(g.card(g.id("p2", gear, "board")).ready).toBe(true);
    for (const id of g.ids("p2", runes.calm, "board")) expect(g.card(id).ready).toBe(true);
    end(g);
    for (const id of [source, own]) expect(g.card(id).ready).toBe(false);
    expect(g.card(g.id("p1", gear, "board")).ready).toBe(true);
    expect(g.card(legend).ready).toBe(true);
    for (const id of g.ids("p1", runes.calm, "board")) expect(g.card(id).ready).toBe(true);
  });
  it("restores ordinary entry and Awakening after the last source leaves the board", () => {
    const g = setup({
      hand: [retreat, unit],
      board: [
        { cardId: raider, ready: false },
        { cardId: unit, ready: false },
      ],
    });
    const source = g.id("p1", raider, "board"),
      old = g.id("p1", unit, "board");
    cast(g, retreat, [[source]]);
    const fresh = cast(g, unit);
    expect(g.card(fresh).ready).toBe(false);
    end(g);
    end(g);
    expect(g.card(old).ready).toBe(true);
    expect(g.card(fresh).ready).toBe(true);
  });
  it("keeps active rules from a Reflection after the original Raider leaves", () => {
    const mirror = "unl-200-219";
    const g = setup(
      { hand: [mirror, retreat, unit], board: [{ cardId: raider }] },
      { board: [{ cardId: unit, ready: false }] },
    );
    const original = g.id("p1", raider, "board"),
      enemy = g.id("p2", unit, "board");
    cast(g, mirror, [[original]]);
    const copy = g.id("p1", "unl-t06", "board");
    expect(definition(g.card(copy)).id).toBe(raider);
    cast(g, retreat, [[original]]);
    const fresh = cast(g, unit);
    expect(g.card(fresh).ready).toBe(true);
    end(g);
    expect(g.card(enemy).ready).toBe(false);
  });
  it("allows explicit ready effects outside the Awaken Phase", () => {
    const g = setup({
      hand: ["rad-034-167"],
      board: [{ cardId: raider }, { cardId: unit, ready: false }],
    });
    const card = g.id("p1", unit, "board");
    cast(g, "rad-034-167", [[card]]);
    expect(g.card(card).ready).toBe(true);
  });
  it("respects Warden for ready effects while still granting enemy ready entry", () => {
    const g = setup(
      { hand: [raider], board: [{ cardId: "ogn-070-298", location: "battlefield:0" }] },
      { hand: [unit], board: [{ cardId: unit, ready: false }] },
    );
    const old = g.id("p2", unit, "board");
    cast(g, raider);
    expect(g.card(old).ready).toBe(false);
    end(g);
    const fresh = cast(g, unit, [], "p2");
    expect(g.card(fresh).ready).toBe(true);
    expect(g.card(old).ready).toBe(false);
  });
  it("retains the finalized play trigger after Raider returns in response, while its aura ends", () => {
    const g = setup({ hand: [raider, retreat, unit] }, { board: [{ cardId: unit, ready: false }] });
    fund(g, raider);
    const source = g.id("p1", raider, "hand"),
      enemy = g.id("p2", unit, "board");
    g.playerOne.play(source);
    cast(g, retreat, [[source]]);
    expect(g.card(source).zone).toBe("hand");
    expect(g.card(enemy).ready).toBe(true);
    const fresh = cast(g, unit);
    expect(g.card(fresh).ready).toBe(false);
  });
  it("does not grant ready entry if it was sacrificed to pay the entering unit's costs", () => {
    const atakhan = "unl-170-219";
    const g = setup({ hand: [atakhan], board: [{ cardId: raider }] });
    const source = g.id("p1", raider, "board"),
      card = g.id("p1", atakhan, "hand");
    g.playerOne.energy(4);
    g.playerOne.power(runes.order, 2);
    g.playerOne.play(card, { costs: [[source]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(source).zone).toBe("trash");
    expect(g.card(card).ready).toBe(false);
  });
});
