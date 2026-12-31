import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
  keyword,
  deckIssues,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, Location } from "../../../../engine/src/index.ts";
const baron = "unl-147-219",
  pit = "unl-t01",
  unit = "ogn-219-298",
  retreat = "ogn-104-298",
  kill = "ogn-229-298",
  riven = "rad-149-167",
  circle = "rad-163-167";
const runes = testRunes;
function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  fields = ["ogn-278-298", "ogn-278-298"],
) {
  const resources = () => runeBoard(18);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}

function close(g: RiftboundTestEngine) {
  for (let i = 0; i < 30 && g.state.showdown; i++) {
    if (g.state.winner) return;
    if (g.state.prompt) throw new Error("Unexpected prompt");
    g.pass();
    g.settle({ triggerOrder: "listed" });
  }
  expect(g.state.showdown).toBeUndefined();
}
function suggestsMove(
  g: RiftboundTestEngine,
  player: PlayerId,
  card: string,
  destination: Location,
) {
  for (const action of suggestedActions(g.state, player))
    if (
      action.type === "move" &&
      action.destination === destination &&
      action.cards.length === 1 &&
      action.cards[0] === card
    )
      return true;
  return false;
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
  location?: Location,
) {
  const card = g.id(player, id, "hand");
  fund(g, id, player);
  const action = { type: "play" as const, card, targets, ...(location ? { location } : {}) };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), player, action).ok).toBe(true);
  g.act(player, action);
  g.settle({ triggerOrder: "listed" });
  return card;
}
function pitLocation(g: RiftboundTestEngine) {
  const field = g.state.battlefields.find((f) => f.cardId === pit);
  if (!field) throw new Error("Missing Baron Pit");
  return field.id;
}
function end(g: RiftboundTestEngine) {
  g.asPlayer(g.state.turnPlayer).endTurn();
  g.settle({ triggerOrder: "listed" });
}
describe("Baron Nashor and Baron Pit", () => {
  it("requires scoring the new Pit as well as both starting fields for a final conquer point", () => {
    const g = setup({ points: 6, hand: [baron], board: [{ cardId: unit }, { cardId: unit }] });
    cast(g, baron);
    close(g);
    expect(g.state.players.p1.points).toBe(7);
    const movers = g.ids("p1", unit, "board");
    g.playerOne.move([movers[0]!], "battlefield:0");
    close(g);
    expect(g.state.winner).toBeUndefined();
    g.playerOne.move([movers[1]!], "battlefield:1");
    close(g);
    expect(g.state.winner).toBe("p1");
    expect(g.playerOne.state.scored).toEqual(
      expect.arrayContaining(["battlefield:0", "battlefield:1", "battlefield:2"]),
    );
  });
  it("draws instead of winning when the new Pit is the only field scored at seven points", () => {
    const g = setup({ points: 7, hand: [baron] });
    const deckCount = g.playerOne.state.deck.length;
    cast(g, baron);
    close(g);
    expect(g.playerOne.state.points).toBe(7);
    expect(g.state.winner).toBeUndefined();
    expect(g.playerOne.state.deck).toHaveLength(deckCount - 1);
    expect(g.playerOne.state.scored).toContain(pitLocation(g));
  });
  it.each([baron, "unl-147a-219", "unl-238-219"])(
    "%s adds one extra battlefield and enters there after paying its printed cost",
    (id) => {
      const g = setup({ hand: [id] }),
        fields = g.state.battlefields;
      const source = cast(g, id),
        location = pitLocation(g);
      expect(location).toBe("battlefield:2");
      expect(g.state.battlefields).toHaveLength(3);
      expect(g.state.battlefields.slice(0, 2)).toEqual(fields);
      expect(g.card(source)).toMatchObject({ zone: "board", ready: false, location });
      expect(g.might(source)).toBe(12);
      expect(g.playerOne.state.energy).toBe(0);
      expect(g.playerOne.state.power.chaos ?? 0).toBe(0);
      expect(g.state.events.filter((e) => e.type === "battlefieldCreated")).toHaveLength(1);
      expect(projectGame(g.state, "p2").battlefields).toContainEqual(
        expect.objectContaining({ id: location, cardId: pit }),
      );
      close(g);
      expect(g.state.battlefields.find((f) => f.id === location)?.controller).toBe("p1");
      expect(g.playerOne.state.points).toBe(1);
    },
  );
  it("failed payment does not create a battlefield or relocate Baron", () => {
    const g = setup({ hand: [baron] }),
      source = g.id("p1", baron, "hand"),
      before = g.state;
    g.playerOne.expectFailure({ type: "play", card: source });
    expect(g.state).toEqual(before);
  });
  it("does not redirect entry or add another Pit when the token already exists", () => {
    const g = setup({ hand: [baron] }, {}, [pit, "ogn-278-298"]),
      source = cast(g, baron);
    expect(g.state.battlefields).toHaveLength(2);
    expect(g.card(source).location).toBe("p1:base");
    expect(g.state.events.some((e) => e.type === "battlefieldCreated")).toBe(false);
  });
  it("shares a single persistent Pit across successive Barons controlled by either player", () => {
    const g = setup({ hand: [baron, retreat] }, { hand: [baron] }),
      first = cast(g, baron),
      location = pitLocation(g);
    close(g);
    cast(g, retreat, [[first]]);
    expect(g.card(first).zone).toBe("hand");
    expect(pitLocation(g)).toBe(location);
    end(g);
    const second = cast(g, baron, [], "p2");
    expect(g.card(second).location).toBe("p2:base");
    expect(g.state.battlefields).toHaveLength(3);
  });
  it("uses Hunters' Circle's chosen location for the discount before replacing entry", () => {
    const g = setup({ hand: [baron], board: [{ cardId: unit, location: "battlefield:0" }] }, {}, [
        circle,
        "ogn-278-298",
      ]),
      source = g.id("p1", baron, "hand");
    g.playerOne.energy(9);
    g.playerOne.power(runes.chaos, 3);
    g.playerOne.play(source, { location: "battlefield:0" });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(source).location).toBe(pitLocation(g));
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.playerOne.state.unitOrGearFinalizationLocations).toEqual(["battlefield:0"]);
  });
  it("retains Riven's ready-entry replacement from the controlled chosen battlefield", () => {
    const g = setup({
        legend: riven,
        hand: [baron],
        board: [{ cardId: unit, location: "battlefield:0" }],
      }),
      source = cast(g, baron, [], "p1", "battlefield:0");
    expect(g.card(source)).toMatchObject({ location: pitLocation(g), ready: true });
    expect(g.state.events.some((e) => e.type === "readied" && e.card === source)).toBe(false);
  });
  it("lets a non-Ganking unit standard move from another battlefield to the Pit", () => {
    const g = setup({ hand: [baron], board: [{ cardId: unit, location: "battlefield:0" }] }),
      source = cast(g, baron),
      location = pitLocation(g),
      mover = g.id("p1", unit, "board");
    close(g);
    expect(keyword(g.state, g.card(mover), "ganking")).toBe(0);
    const action = { type: "move" as const, cards: [mover], destination: location };
    expect(suggestsMove(g, "p1", mover, location)).toBe(true);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.card(mover)).toMatchObject({ location, ready: false });
    expect(g.card(source).location).toBe(location);
  });
  it("does not grant the reverse battlefield movement permission", () => {
    const g = setup({
        hand: [baron],
        legend: riven,
        board: [{ cardId: unit, location: "battlefield:0" }],
      }),
      source = cast(g, baron, [], "p1", "battlefield:0");
    close(g);
    g.playerOne.expectFailure({ type: "move", cards: [source], destination: "battlefield:1" });
    expect(g.attempt("p1", { type: "move", cards: [source], destination: "p1:base" }).ok).toBe(
      true,
    );
  });
  it("allows the opponent to move from another battlefield to the same Pit", () => {
    const g = setup({ hand: [baron] }, { board: [{ cardId: unit, location: "battlefield:1" }] }),
      source = cast(g, baron),
      location = pitLocation(g);
    close(g);
    end(g);
    const mover = g.id("p2", unit, "board"),
      action = { type: "move" as const, cards: [mover], destination: location };
    expect(suggestsMove(g, "p2", mover, location)).toBe(true);
    g.act("p2", action);
    expect(g.card(mover).location).toBe(location);
    expect(g.state.showdown).toMatchObject({ location, combat: true });
    expect(g.card(source).location).toBe(location);
  });
  it("blocks enemy targeting without spending costs and permits an area kill", () => {
    const wipe = "unl-180-219",
      g = setup({ hand: [baron] }, { hand: [kill, wipe] }),
      source = cast(g, baron),
      location = pitLocation(g);
    close(g);
    end(g);
    fund(g, kill, "p2");
    const before = g.state;
    g.playerTwo.expectFailure({
      type: "play",
      card: g.id("p2", kill, "hand"),
      targets: [[source]],
    });
    expect(g.state).toEqual(before);
    cast(g, wipe, [], "p2");
    expect(g.card(source).zone).toBe("trash");
    expect(pitLocation(g)).toBe(location);
    expect(g.state.battlefields.find((f) => f.id === location)?.controller).toBeUndefined();
  });
  it("gives other friendly units +2 Might across locations and removes the aura on return", () => {
    const g = setup(
        {
          hand: [baron, retreat],
          board: [
            { cardId: unit },
            { cardId: unit, location: "battlefield:0" },
            { cardId: "rad-150-167" },
          ],
        },
        { board: [{ cardId: unit, location: "battlefield:1" }] },
      ),
      source = cast(g, baron);
    close(g);
    for (const id of g.ids("p1", unit, "board")) expect(g.might(id)).toBe(6);
    expect(g.might(g.id("p2", unit, "board"))).toBe(4);
    expect(g.might(source)).toBe(12);
    cast(g, retreat, [[source]]);
    for (const id of g.ids("p1", unit, "board")) expect(g.might(id)).toBe(4);
  });
  it("supports hold scoring, hiding, and a hidden token spell at the created location", () => {
    const burst = "ogn-094-298",
      g = setup({ hand: [baron, burst] }),
      source = cast(g, baron),
      location = pitLocation(g);
    close(g);
    g.playerOne.power(runes.mind, 1);
    const hidden = g.id("p1", burst, "hand");
    g.playerOne.hide(hidden, location);
    end(g);
    end(g);
    expect(g.playerOne.state.points).toBe(2);
    g.playerOne.play(hidden);
    g.settle({ triggerOrder: "listed" });
    const token = g.id("p1", "ogn-274-298", "board");
    expect(g.card(token)).toMatchObject({ location, ready: true });
    expect(g.card(source).location).toBe(location);
  });
  it("keeps normal readiness and movement prohibitions when moving to the Pit", () => {
    const hunker = "rad-034-167",
      g = setup({
        hand: [baron, hunker],
        board: [{ cardId: unit, ready: false, location: "battlefield:0" }],
      }),
      source = cast(g, baron),
      location = pitLocation(g),
      mover = g.id("p1", unit, "board");
    close(g);
    g.playerOne.expectFailure({ type: "move", cards: [mover], destination: location });
    cast(g, hunker, [[mover]]);
    expect(g.card(mover).ready).toBe(true);
    g.playerOne.expectFailure({ type: "move", cards: [mover], destination: location });
    expect(g.card(source).location).toBe(location);
  });
  it("copies the protection and aura without adding another battlefield retroactively", () => {
    const mirror = "unl-200-219",
      g = setup({ hand: [baron, mirror], board: [{ cardId: unit }] }),
      source = cast(g, baron);
    close(g);
    cast(g, mirror, [[source]]);
    const copy = g.id("p1", "unl-t06", "board");
    expect(g.state.battlefields).toHaveLength(3);
    expect(g.state.events.filter((e) => e.type === "battlefieldCreated")).toHaveLength(1);
    expect(g.might(source)).toBe(14);
    expect(g.might(copy)).toBe(14);
    expect(g.might(g.id("p1", unit, "board"))).toBe(8);
  });
  it("creates the Pit for the controller of an effect-driven stolen Baron play", () => {
    const steal = "ogn-025-298",
      g = setup({ hand: [steal] }, { deck: [baron, unit, unit, unit] });
    cast(g, steal);
    const p = g.state.prompt;
    if (p?.type !== "finalizePlay") throw new Error("Expected stolen play");
    const source = p.pending.card;
    g.playerOne.play(source);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(source)).toMatchObject({
      owner: "p2",
      controller: "p1",
      location: pitLocation(g),
    });
    expect(g.state.battlefields.find((f) => f.cardId === pit)?.owner).toBe("p1");
  });
  it("rejects token battlefields in an otherwise valid deck setup", () => {
    const deck = {
      legend: "ogn-267-298",
      champion: "ogn-162-298",
      main: Array<string>(4).fill("ogn-162-298"),
      runes: [runes.body],
      battlefields: ["ogn-278-298"],
    };
    expect(deckIssues(deck, false)).toEqual([]);
    expect(deckIssues({ ...deck, battlefields: [pit] }, false)).toEqual([
      "Battlefields must be non-token battlefield cards",
    ]);
  });
  it("recognizes an existing Pit at an additional numeric location", () => {
    const g = setup({ hand: [baron] }, {}, ["ogn-278-298", "ogn-297-298", pit]);
    expect(g.state.battlefields.map((f) => f.id)).toEqual([
      "battlefield:0",
      "battlefield:1",
      "battlefield:2",
    ]);
    const source = cast(g, baron);
    expect(g.state.battlefields).toHaveLength(3);
    expect(pitLocation(g)).toBe("battlefield:2");
    expect(g.card(source).location).toBe("p1:base");
  });
});
