import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, runeBoard } from "../../../../engine/src/index.ts";
import type { Location } from "../../../../engine/src/index.ts";
const breach = "ven-066-166",
  unit = "ogn-219-298",
  rune = "ogn-089-298";
function setup(location: Location = "battlefield:0", stolen = false, cardId = unit) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [breach],
        board: [
          { cardId, location, owner: stolen ? "p2" : "p1", buff: 1, damage: 1 },
          ...Array.from({ length: 8 }, () => ({ cardId: rune })),
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function cast(g: RiftboundTestEngine, id: string) {
  const c = getGameplayCard(breach).cost;
  g.playerOne.energy(c.energy);
  if (c.power) g.playerOne.power(rune, c.power);
  g.playerOne.play(g.id("p1", breach, "hand"), { targets: [[id]] });
  g.settle();
}
describe("Temporal Breach", () => {
  it.each(["p1:base", "battlefield:0"] as const)(
    "replays without base cost at %s and clears the previous incarnation",
    (location) => {
      const g = setup(location);
      const id = g.id("p1", unit, "board"),
        version = g.card(id).version;
      cast(g, id);
      expect(g.state.prompt?.type).toBe("finalizePlay");
      g.playerOne.expectFailure({ type: "cancelPlay" });
      g.playerOne.expectFailure({
        type: "play",
        card: id,
        location: location === "p1:base" ? "battlefield:0" : "p1:base",
      });
      const a = { type: "play" as const, card: id, location };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
      g.act("p1", a);
      g.settle();
      expect(g.card(id)).toMatchObject({
        zone: "board",
        location,
        buff: 0,
        damage: 0,
        ready: false,
      });
      expect(g.card(id).version).toBeGreaterThan(version);
    },
  );
  it("returns a stolen unit to its owner at the same battlefield", () => {
    const g = setup("battlefield:0", true);
    const id = g.id("p1", unit, "board");
    cast(g, id);
    expect(g.state.prompt?.player).toBe("p2");
    g.playerTwo.play(id, { location: "battlefield:0" });
    g.settle();
    expect(g.card(id)).toMatchObject({
      controller: "p2",
      owner: "p2",
      zone: "board",
      location: "battlefield:0",
    });
  });
  it("banishes the opponent's unit without starting its replay under Brynhir Thundersong", () => {
    const brynhir = getGameplayCard("ogn-026-298");
    const targetUnit = getGameplayCard(unit);
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [brynhir, breach], board: runeBoard(8, ["mind"]) },
        p2: { board: [{ cardId: targetUnit }] },
      },
      ["ogn-280-298", "ogn-297-298"],
    );
    const target = g.playerTwo.id(targetUnit, "board");
    g.playerOne.energy(6).play(brynhir);
    expect(g.settle()).toEqual({ reason: "idle" });

    // Core Rules 054.1 and 420.3.c: the prohibition prevents starting the play.
    cast(g, target);

    expect(g.card(target)).toMatchObject({ zone: "banished", owner: "p2" });
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.events).toContainEqual(
      expect.objectContaining({ type: "banished", card: target }),
    );
    expect(g.state.events).not.toContainEqual(
      expect.objectContaining({ type: "playPending", card: target }),
    );
  });
  it("automatically cancels the pending replay at Rockfall Path", () => {
    const rockfall = getGameplayCard("sfd-216-221");
    const targetUnit = getGameplayCard(unit);
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [breach], board: runeBoard(2, ["mind"]) },
        p2: { board: [{ cardId: targetUnit, location: "battlefield:0" }] },
      },
      [rockfall.id, "ogn-297-298"],
    );
    const target = g.playerTwo.id(targetUnit, "board");

    // Core Rules 354.3, 355.17.b, and 358.5: the location blocks finalization.
    cast(g, target);

    expect(g.state.prompt).toBeUndefined();
    expect(g.state.pendingPlays).toEqual([]);
    expect(g.card(target)).toMatchObject({ zone: "banished", owner: "p2" });
    expect(
      g.state.events
        .filter(
          (event) =>
            event.card === target &&
            ["banished", "playPending", "playCancelled"].includes(event.type),
        )
        .map((event) => event.type),
    ).toEqual(["banished", "playPending", "playCancelled"]);
  });
  it("allows the owner to pay for Dragon Roost when Rockfall Path blocks the original location", () => {
    const rockfall = getGameplayCard("sfd-216-221");
    const roost = getGameplayCard("ven-157-166");
    const dragon = getGameplayCard("ogn-001-298");
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [breach], board: runeBoard(2, ["mind"]) },
        p2: { board: [{ cardId: dragon, location: "battlefield:0" }, ...runeBoard(2, ["mind"])] },
      },
      [rockfall.id, roost.id],
    );
    const target = g.playerTwo.id(dragon, "board");

    cast(g, target);

    expect(g.state.prompt).toMatchObject({
      type: "finalizePlay",
      player: "p2",
      pending: { card: target, location: "battlefield:0", original: { zone: "banished" } },
    });
    g.playerTwo.expectFailure({ type: "play", card: target, location: "battlefield:0" });
    g.playerTwo.expectFailure({ type: "play", card: target, location: "p2:base" });
    g.playerTwo.power(rune, 2).play(target, {
      dragonRoost: "battlefield:1",
      location: "battlefield:1",
    });

    g.settle();
    expect(g.card(target)).toMatchObject({ zone: "board", location: "battlefield:1", owner: "p2" });
  });
  it("leaves a stolen unit banished when its owner cannot play it to the other base", () => {
    const g = setup("p1:base", true);
    const id = g.id("p1", unit, "board");
    cast(g, id);
    g.playerTwo.expectFailure({ type: "play", card: id, location: "p1:base" });
    g.playerTwo.expectFailure({ type: "play", card: id, location: "p2:base" });
    g.playerTwo.cancelPlay();
    g.settle();
    expect(g.card(id)).toMatchObject({ zone: "banished", controller: "p2" });
  });
  it("does not replay a token that ceases to exist", () => {
    const g = setup("p1:base", false, "token:tentacle"),
      id = g.id("p1", "token:tentacle", "board");
    cast(g, id);
    expect(g.state.prompt).toBeUndefined();
    expect(g.card(id).zone).toBe("removed");
  });
  it("can be played from Hidden for zero Energy and replays locally", () => {
    const g = setup(),
      id = g.id("p1", unit, "board"),
      spell = g.id("p1", breach, "hand");
    g.playerOne.power(rune);
    g.playerOne.hide(spell, "battlefield:0");
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    g.playerOne.play(spell, { targets: [[id]] });
    g.settle();
    g.playerOne.play(id, { location: "battlefield:0" });
    g.settle();
    expect(g.card(id).location).toBe("battlefield:0");
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("triggers entry abilities on the replayed unit", () => {
    const mel = "ven-069-166",
      g = setup("p1:base", false, mel),
      id = g.id("p1", mel, "board");
    cast(g, id);
    g.playerOne.play(id, { location: "p1:base" });
    g.settle();
    expect(g.playerOne.state.hand).toHaveLength(1);
  });
});
