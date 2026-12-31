import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, candidates, keyword } from "./index.ts";
const expert = "rad-093-167",
  simian = "rad-094-167",
  companion = "rad-095-167",
  satchel = "rad-096-167",
  unit = "ogn-219-298",
  rune = "ogn-166-298",
  bomb = "token:bomb",
  gear = "sfd-095-221",
  discipline = "ogn-058-298";
const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));

describe("Disposal Expert", () => {
  it.each(["none", "unit", "gear", "enemy"] as const)("ready entry with other %s", (other) => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: [expert],
        board: [
          ...resources(),
          ...(other === "unit" ? [{ cardId: unit }] : other === "gear" ? [{ cardId: gear }] : []),
        ],
      },
      p2: { board: other === "enemy" ? [{ cardId: unit }] : [] },
    });
    g.playerOne.energy(4);
    const id = g.id("p1", expert, "hand");
    g.playerOne.play(id);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).ready).toBe(other !== "unit");
    expect(keyword(g.state, g.card(id), "disarm")).toBe(2);
  });
  it("Disarms a local enemy on attack", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: expert }] },
        p2: {
          board: [
            { cardId: unit, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const enemies = g.ids("p2", unit, "board"),
      target = enemies.find((id) => g.card(id).location === "battlefield:0")!;
    g.playerOne.move([g.id("p1", expert, "board")], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseTargets([[target]]);
    g.settle({ triggerOrder: "listed" });
    expect(g.might(target)).toBe(2);
    expect(g.might(enemies.find((id) => id !== target)!)).toBe(4);
  });
});
describe("Explosimian", () => {
  it.each(["battlefield:0", "battlefield:1"] as const)(
    "plays all three Bombs to one chosen field on hold: %s",
    (location) => {
      const g = new RiftboundTestEngine(
        { p1: { board: [{ cardId: simian, location: "battlefield:0" }] } },
        ["ogn-278-298", "ogn-278-298"],
      );
      g.playerOne.endTurn();
      g.playerTwo.endTurn();
      g.settle({ triggerOrder: "listed" });
      expect(g.state.prompt).toMatchObject({ type: "token", amount: 3 });
      g.playerOne.expectFailure({ type: "chooseLocation", location: "p1:base" });
      const action = { type: "chooseLocation" as const, location };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle({ triggerOrder: "listed" });
      const ids = g.ids("p1", bomb, "board");
      expect(ids).toHaveLength(3);
      for (const id of ids) expect(g.card(id)).toMatchObject({ location, ready: true });
      expect(g.state.prompt).toBeUndefined();
    },
  );
});
describe("Momentary Companion", () => {
  it("stays permanent when played from hand on its controller's turn", () => {
    const g = new RiftboundTestEngine({ p1: { hand: [companion], board: resources() } });
    g.playerOne.energy(4);
    const id = g.id("p1", companion, "hand");
    g.playerOne.play(id);
    g.settle({ triggerOrder: "listed" });
    expect(keyword(g.state, g.card(id), "temporary")).toBe(0);
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("board");
  });
  it.each([false, true])(
    "Hidden play on opponent turn grants Temporary only then: %s",
    (offTurn) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [companion],
            board: [...resources(), { cardId: unit, location: "battlefield:0" }],
          },
          p2: { hand: [discipline], board: [...resources(), { cardId: unit }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const id = g.id("p1", companion, "hand");
      g.playerOne.power(rune, 1);
      g.playerOne.hide(id, "battlefield:0");
      g.playerOne.endTurn();
      g.settle({ triggerOrder: "listed" });
      if (offTurn) {
        g.playerTwo.energy(2);
        g.playerTwo.play(g.id("p2", discipline, "hand"), {
          targets: [[g.id("p2", unit, "board")]],
        });
        if (g.state.priority !== "p1") g.pass();
      } else {
        g.playerTwo.endTurn();
        g.settle({ triggerOrder: "listed" });
      }
      g.playerOne.play(id);
      g.settle({ triggerOrder: "listed" });
      expect(keyword(g.state, g.card(id), "temporary")).toBe(offTurn ? 1 : 0);
      if (offTurn) {
        g.playerTwo.endTurn();
        g.settle({ triggerOrder: "listed" });
        expect(g.card(id).zone).toBe("trash");
      } else expect(g.card(id).zone).toBe("board");
    },
  );
});
it("Satchel Charge moves a friendly unit and separately chooses a Bomb battlefield", () => {
  const g = new RiftboundTestEngine(
    {
      p1: { hand: [satchel], board: [...resources(), { cardId: unit }] },
      p2: { board: [{ cardId: unit }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  const id = g.id("p1", unit, "board");
  g.playerOne.energy(3);
  g.playerOne.power(rune, 1);
  const action = {
    type: "play" as const,
    card: g.id("p1", satchel, "hand"),
    targets: [[id]],
    destinations: ["battlefield:0" as const],
  };
  g.playerOne.expectFailure({ ...action, targets: [[g.id("p2", unit, "board")]] });
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle({ triggerOrder: "listed" });
  expect(g.card(id)).toMatchObject({ location: "battlefield:0", ready: true });
  expect(g.ids("p1", bomb, "board")).toHaveLength(0);
  g.playerOne.chooseLocation("battlefield:1");
  g.settle({ triggerOrder: "listed" });
  expect(g.card(g.id("p1", bomb, "board"))).toMatchObject({
    location: "battlefield:1",
    ready: true,
  });
});

it("Satchel Charge moves Garen into combat before cleanup gives him Assault", () => {
  const garen = "ogs-007-024";
  const g = new RiftboundTestEngine(
    {
      p1: { hand: [satchel], board: [...resources(), { cardId: unit }, { cardId: garen }] },
      p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  const id = g.id("p1", garen, "board");
  const baseMight = g.might(id);
  g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
  g.playerOne.energy(3);
  g.playerOne.power(rune);
  g.playerOne.play(g.id("p1", satchel, "hand"), {
    targets: [[id]],
    destinations: ["battlefield:0"],
  });
  g.settle({ triggerOrder: "listed" });
  expect(g.state.showdown?.combat).toBe(true);
  expect(g.card(id).location).toBe("battlefield:0");
  const inCombat = () => candidates(g.state, { kind: "unit", inCombat: true }, "p1", g.card(id));
  expect(inCombat()).not.toContain(id);
  expect(g.might(id)).toBe(baseMight);
  g.playerOne.chooseLocation("battlefield:1");
  expect(inCombat()).toContain(id);
  expect(g.might(id)).toBe(baseMight + 2);
});

it("Garen loses Assault in cleanup before his marked damage is checked at base", () => {
  const garen = "ogs-007-024";
  const seeker = "ogn-024-298";
  const fury = "ogn-007-298";
  const g = new RiftboundTestEngine(
    {
      p1: {
        hand: [satchel, seeker],
        board: [...resources(), { cardId: fury }, { cardId: garen, damage: 1 }],
      },
      p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  const id = g.id("p1", garen, "board");
  g.playerOne.move([id], "battlefield:0");
  g.playerOne.energy(3);
  g.playerOne.power(fury);
  g.playerOne.play(g.id("p1", seeker, "hand"), { targets: [[id]] });
  g.resolveChain();
  expect(g.card(id)).toMatchObject({ zone: "board", damage: 5 });
  if (g.state.priority !== "p1") g.pass();
  g.playerOne.energy(3);
  g.playerOne.power(rune);
  g.playerOne.play(g.id("p1", satchel, "hand"), {
    targets: [[id]],
    destinations: ["p1:base"],
  });
  g.resolveChain();
  expect(g.card(id)).toMatchObject({ zone: "board", location: "p1:base", damage: 5 });
  expect(candidates(g.state, { kind: "unit", inCombat: true }, "p1", g.card(id))).not.toContain(id);
  expect(g.might(id)).toBe(7);
  g.playerOne.chooseLocation("battlefield:1");
  expect(g.card(id).zone).toBe("trash");
});
