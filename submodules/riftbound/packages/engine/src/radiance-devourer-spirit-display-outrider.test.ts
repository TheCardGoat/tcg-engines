import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "./index.ts";
const devourer = "rad-125-167",
  spirit = "rad-126-167",
  display = "rad-127-167",
  outrider = "rad-128-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  rune = "ogn-214-298",
  portal = "rad-087-167",
  recruit = "ogn-271-298",
  kill = "ogn-229-298";
const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));

describe("Dune Devourer", () => {
  it.each([false, true])(
    "optional sacrifice reduces only Energy and triggers the sacrificed Dog's Deathknell: %s",
    (pay) => {
      const g = new RiftboundTestEngine({
        p1: { hand: [devourer], board: [...resources(), { cardId: "rad-119-167" }] },
        p2: { board: [{ cardId: unit }] },
      });
      const payment = g.id("p1", "rad-119-167", "board"),
        card = g.id("p1", devourer, "hand"),
        costs = pay ? [[payment]] : [];
      g.playerOne.energy(pay ? 5 : 7);
      g.playerOne.expectFailure({ type: "play", card, costs });
      g.playerOne.power(rune, 1);
      g.playerOne.expectFailure({ type: "play", card, costs: [[g.id("p2", unit, "board")]] });
      const action = { type: "play" as const, card, costs };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      expect(g.card(payment).zone).toBe(pay ? "trash" : "board");
      expect(g.ids("p1", "unl-t02", "board")).toHaveLength(pay ? 1 : 0);
      expect(keyword(g.state, g.card(card), "deflect")).toBe(1);
      expect(g.playerOne.state.energy).toBe(0);
    },
  );
});
describe("Mournful Spirit", () => {
  it.each(["unit", "gear", "decline"] as const)(
    "kills an optional unit or gear at its former battlefield: %s",
    (choice) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [kill],
            board: [
              ...resources(),
              { cardId: spirit, location: "battlefield:0" },
              { cardId: unit, location: "battlefield:0" },
            ],
          },
          p2: {
            board: [
              { cardId: portal, location: "battlefield:0" },
              { cardId: unit, location: "battlefield:1" },
            ],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const source = g.id("p1", spirit, "board"),
        localUnit = g.id("p1", unit, "board"),
        localGear = g.id("p2", portal, "board");
      g.playerOne.energy(4);
      g.playerOne.power(rune, 2);
      g.playerOne.play(g.id("p1", kill, "hand"), { targets: [[source]] });
      g.settle();
      expect(g.card(source).zone).toBe("trash");
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[g.id("p2", unit, "board")]] });
      const action =
        choice === "decline"
          ? { type: "chooseTargets" as const, targets: [], payCost: false }
          : {
              type: "chooseTargets" as const,
              targets: [[choice === "unit" ? localUnit : localGear]],
            };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      expect(g.card(localUnit).zone).toBe(choice === "unit" ? "trash" : "board");
      expect(g.card(localGear).zone).toBe(choice === "gear" ? "trash" : "board");
    },
  );
});
describe("Rousing Display", () => {
  it.each(["decline", "hand", "board"] as const)(
    "plays two or four exhausted Recruits according to Show Off: %s",
    (origin) => {
      const g = new RiftboundTestEngine({
        p1: { hand: [display, big, "rad-115-167"], board: [...resources(), { cardId: big }] },
        p2: { board: [{ cardId: big }] },
      });
      const card = g.id("p1", display, "hand"),
        showOff = origin === "decline" ? undefined : g.id("p1", big, origin);
      g.energy("p1", 5);
      const action = { type: "play" as const, card, showOff: showOff ? [[showOff]] : undefined };
      expect(
        g.attempt("p1", { ...action, showOff: [[g.id("p1", "rad-115-167", "hand")]] }).ok,
      ).toBe(false);
      expect(g.attempt("p1", { ...action, showOff: [[g.id("p2", big, "board")]] }).ok).toBe(false);
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      const ids = g.ids("p1", recruit, "board");
      expect(ids).toHaveLength(showOff ? 4 : 2);
      for (const id of ids) expect(g.card(id)).toMatchObject({ location: "p1:base", ready: false });
      if (showOff)
        expect(g.state.events.some((e) => e.type === "revealed" && e.card === showOff)).toBe(
          origin === "hand",
        );
    },
  );
});
describe("Steadfast Outrider", () => {
  it.each(["none", "one", "twoUnits", "unitGear", "twoGear", "base", "enemyGear"] as const)(
    "counts only two other friendly units/gear at its battlefield: %s",
    (kind) => {
      const location = kind === "base" ? ("p1:base" as const) : ("battlefield:0" as const),
        allies =
          kind === "twoUnits" || kind === "base"
            ? [
                { cardId: unit, location },
                { cardId: recruit, location },
              ]
            : kind === "one"
              ? [{ cardId: unit, location }]
              : kind === "unitGear"
                ? [
                    { cardId: unit, location },
                    { cardId: portal, location },
                  ]
                : kind === "twoGear"
                  ? [
                      { cardId: portal, location },
                      { cardId: portal, location },
                    ]
                  : [];
      const g = new RiftboundTestEngine(
          {
            p1: { board: [...resources(), { cardId: outrider, location }, ...allies] },
            p2: {
              board:
                kind === "enemyGear"
                  ? [
                      { cardId: portal, location: "battlefield:0" },
                      { cardId: portal, location: "battlefield:0" },
                    ]
                  : [],
            },
          },
          ["ogn-278-298", "ogn-278-298"],
        ),
        source = g.id("p1", outrider, "board");
      expect(keyword(g.state, g.card(source), "tank")).toBe(1);
      expect(g.might(source)).toBe(["twoUnits", "unitGear", "twoGear"].includes(kind) ? 5 : 3);
    },
  );
  it("loses the bonus as soon as one of its two qualifying allies leaves", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: ["rad-101-167"],
          board: [
            ...resources(),
            { cardId: outrider, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:0" },
            { cardId: portal, location: "battlefield:0" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = g.id("p1", outrider, "board");
    expect(g.might(source)).toBe(5);
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", "rad-101-167", "hand"), {
      targets: [[g.id("p1", portal, "board")]],
    });
    g.settle();
    expect(g.might(source)).toBe(3);
  });
});
