import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
const siren = "rad-097-167",
  song = "rad-098-167",
  suave = "rad-099-167",
  wage = "rad-100-167",
  gold = "unl-t05",
  unit = "ogn-219-298",
  rune = "ogn-166-298",
  discipline = "ogn-058-298";
const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));

function fight(g: RiftboundTestEngine) {
  for (let i = 0; i < 80 && g.state.showdown; i++) {
    const p = g.state.prompt;
    if (p?.type === "damage") g.asPlayer(p.player).assignDamage(p.targets);
    else if (p) throw new Error(p.type);
    else g.pass();
    g.settle();
  }
}
it("Siren of the Shallows is a unit with Ganking and Disarm", () => {
  const g = new RiftboundTestEngine(
    {
      p1: { hand: [siren], board: resources() },
      p2: { board: [{ cardId: unit, location: "battlefield:1" }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  g.playerOne.energy(2);
  const id = g.id("p1", siren, "hand");
  g.playerOne.play(id);
  g.settle();
  expect(g.card(id).zone).toBe("board");
  g.playerOne.endTurn();
  g.playerTwo.endTurn();
  g.playerOne.move([id], "battlefield:0");
  g.settle();
  fight(g);
  g.playerOne.endTurn();
  g.playerTwo.endTurn();
  g.playerOne.move([id], "battlefield:1");
  g.settle();
  const enemy = g.id("p2", unit, "board");
  g.playerOne.chooseTargets([[enemy]]);
  g.settle();
  expect(g.might(enemy)).toBe(3);
});
it("Siren's Song reacts to a moved enemy, preserves exhaustion, and loses eligibility next turn", () => {
  const g = new RiftboundTestEngine(
    {
      p1: { hand: [song, song], board: resources() },
      p2: { board: [{ cardId: unit }, { cardId: "ogn-049-298" }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  const enemy = g.id("p2", unit, "board"),
    stationary = g.id("p2", "ogn-049-298", "board"),
    card = g.id("p1", song, "hand");
  g.playerOne.energy(2);
  g.playerOne.expectFailure({
    type: "play",
    card,
    targets: [[enemy]],
    destinations: ["battlefield:0"],
  });
  g.playerOne.endTurn();
  g.playerTwo.move([enemy], "battlefield:0");
  g.settle();
  if (g.state.priority !== "p1") g.pass();
  g.playerOne.energy(2);
  const action = {
    type: "play" as const,
    card,
    targets: [[enemy]],
    destinations: ["battlefield:1" as const],
  };
  g.playerOne.expectFailure({ ...action, targets: [[stationary]] });
  expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle();
  fight(g);
  expect(g.card(enemy)).toMatchObject({ location: "battlefield:1", ready: false });
  g.playerTwo.endTurn();
  g.settle();
  g.playerOne.energy(2);
  g.playerOne.expectFailure({
    ...action,
    card: g.id("p1", song, "hand"),
    destinations: ["battlefield:0"],
  });
});
it("Suave Negotiator requires the opponent choice and draws for both players", () => {
  const g = new RiftboundTestEngine({
    p1: { hand: [suave], deck: [unit], board: resources() },
    p2: { deck: ["ogn-049-298"] },
  });
  const tops = [g.playerOne.state.deck[0], g.playerTwo.state.deck[0]];
  g.playerOne.energy(3);
  g.playerOne.play(g.id("p1", suave, "hand"));
  g.settle();
  g.playerOne.expectFailure({ type: "chooseTargets", targets: [["p1"]] });
  const action = { type: "chooseTargets" as const, targets: [["p2"]] };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle();
  expect(g.playerOne.state.hand).toEqual([tops[0]]);
  expect(g.playerTwo.state.hand).toEqual([tops[1]]);
});
describe("The Waters' Wage", () => {
  it.each(["hand", "ownHidden", "opponentHidden"] as const)(
    "creates the printed Gold amount/readiness from %s",
    (origin) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [wage],
            board: [...resources(), { cardId: unit, location: "battlefield:0" }],
          },
          p2: { hand: [discipline], board: [...resources(), { cardId: unit }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const card = g.id("p1", wage, "hand");
      if (origin === "hand") g.playerOne.energy(1);
      else {
        g.playerOne.power(rune, 1);
        g.playerOne.hide(card, "battlefield:0");
        g.playerOne.endTurn();
        g.settle();
        if (origin === "ownHidden") {
          g.playerTwo.endTurn();
          g.settle();
        } else {
          g.playerTwo.energy(2);
          g.playerTwo.play(g.id("p2", discipline, "hand"), {
            targets: [[g.id("p2", unit, "board")]],
          });
          if (g.state.priority !== "p1") g.pass();
        }
      }
      const action = { type: "play" as const, card };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      const ids = g.ids("p1", gold, "board"),
        ready = origin === "ownHidden";
      expect(ids).toHaveLength(ready ? 3 : 1);
      for (const id of ids) expect(g.card(id)).toMatchObject({ location: "p1:base", ready });
      if (ready) {
        const before = g.playerOne.state.power.universal ?? 0;
        for (const id of ids) g.playerOne.activate(id, 0, { costs: [[id]] });
        expect(g.playerOne.state.power.universal).toBe(before + 3);
        expect(g.ids("p1", gold, "board")).toHaveLength(0);
      }
    },
  );
});
