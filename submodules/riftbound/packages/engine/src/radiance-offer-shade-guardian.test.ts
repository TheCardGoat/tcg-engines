import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword, suggestedActions } from "./index.ts";
const offer = "rad-101-167",
  shade = "rad-102-167",
  guardian = "rad-103-167",
  stalker = "rad-104-167",
  unit = "ogn-219-298",
  gear = "sfd-095-221",
  gold = "unl-t05",
  hidden = "rad-095-167",
  rune = "ogn-166-298";
const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));

describe("An Offer You Can't Refuse", () => {
  it.each(["own", "enemy", "borrowed"] as const)(
    "compensates the destroyed %s gear's controller",
    (kind) => {
      const g = new RiftboundTestEngine({
        p1: {
          hand: [offer],
          board: [
            ...resources(),
            ...(kind !== "enemy"
              ? [{ cardId: gear, owner: kind === "borrowed" ? ("p2" as const) : ("p1" as const) }]
              : []),
          ],
        },
        p2: { board: kind === "enemy" ? [{ cardId: gear }] : [] },
      });
      const controller = kind === "enemy" ? "p2" : "p1",
        target = g.id(controller, gear, "board");
      g.playerOne.energy(2);
      const action = {
        type: "play" as const,
        card: g.id("p1", offer, "hand"),
        targets: [[target]],
      };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      expect(g.card(target).zone).toBe("trash");
      const ids = g.ids(controller, gold, "board");
      expect(ids).toHaveLength(1);
      expect(g.card(ids[0])).toMatchObject({
        owner: controller,
        controller,
        location: `${controller}:base`,
        ready: false,
      });
      expect(g.ids(controller === "p1" ? "p2" : "p1", gold, "board")).toHaveLength(0);
    },
  );
  it("does not compensate a gear that leaves before resolution", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [offer], board: resources() },
      p2: { board: [{ cardId: gold }] },
    });
    const target = g.id("p2", gold, "board");
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", offer, "hand"), { targets: [[target]] });
    if (g.state.priority !== "p2") g.pass();
    g.playerTwo.activate(target, 0, { costs: [[target]] });
    g.settle();
    expect(g.ids("p2", gold, "board")).toHaveLength(0);
  });
});
describe("Demon Shade", () => {
  it("moves its friendly target only to an open battlefield", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [shade], board: [...resources(), { cardId: unit }] },
        p2: { board: [{ cardId: unit, location: "battlefield:1" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = g.id("p1", unit, "board");
    g.playerOne.energy(3);
    const action = {
      type: "play" as const,
      card: g.id("p1", shade, "hand"),
      modes: [0],
      targets: [[id]],
      destinations: ["battlefield:0" as const],
    };
    g.playerOne.expectFailure({ ...action, destinations: ["battlefield:1"] });
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.card(id)).toMatchObject({ location: "battlefield:0", ready: true });
  });
  it.each([false, true])(
    "grants temporary Ganking only with no open battlefields: %s",
    (closed) => {
      const g = new RiftboundTestEngine(
        {
          p1: { hand: [shade], board: [...resources(), { cardId: unit }] },
          p2: {
            board: closed
              ? [
                  { cardId: unit, location: "battlefield:0" },
                  { cardId: unit, location: "battlefield:1" },
                ]
              : [],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const id = g.id("p1", unit, "board");
      g.playerOne.energy(3);
      g.playerOne.play(g.id("p1", shade, "hand"), { modes: [1], targets: [[id]] });
      g.settle();
      expect(keyword(g.state, g.card(id), "ganking")).toBe(closed ? 1 : 0);
      g.playerOne.endTurn();
      g.settle();
      expect(keyword(g.state, g.card(id), "ganking")).toBe(0);
    },
  );
});
describe("Gutter Guardian", () => {
  it.each(["decline", "hand", "board"] as const)(
    "adds universal Power after Show Off: %s",
    (origin) => {
      const g = new RiftboundTestEngine({
        p1: { hand: [guardian, hidden, unit], board: [...resources(), { cardId: hidden }] },
        p2: { board: [{ cardId: hidden }] },
      });
      const card = g.id("p1", guardian, "hand"),
        shown = origin === "decline" ? undefined : g.id("p1", hidden, origin),
        before = g.state.players.p1.power.universal ?? 0;
      g.energy("p1", 3);
      const action = { type: "play" as const, card, showOff: [shown ? [shown] : []] };
      expect(g.attempt("p1", { ...action, showOff: [[g.id("p1", unit, "hand")]] }).ok).toBe(false);
      expect(g.attempt("p1", { ...action, showOff: [[g.id("p2", hidden, "board")]] }).ok).toBe(
        false,
      );
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      expect(g.playerOne.state.power.universal ?? 0).toBe(before + (shown ? 1 : 0));
      if (shown)
        expect(g.state.events.some((e) => e.type === "revealed" && e.card === shown)).toBe(
          origin === "hand",
        );
    },
  );
});
it("Pitiless Stalker exhausts to stun only an enemy unit", () => {
  const g = new RiftboundTestEngine({
    p1: { board: [{ cardId: stalker }, { cardId: unit }] },
    p2: { board: [{ cardId: unit }] },
  });
  const card = g.id("p1", stalker, "board"),
    enemy = g.id("p2", unit, "board"),
    action = { type: "activate" as const, card, ability: 0, targets: [[enemy]] };
  g.playerOne.expectFailure({ ...action, targets: [[g.id("p1", unit, "board")]] });
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle();
  expect(g.card(card).ready).toBe(false);
  expect(g.card(enemy).stunned).toBe(true);
  g.playerOne.expectFailure(action);
  g.playerOne.endTurn();
  g.settle();
  expect(g.card(enemy).stunned).toBeFalsy();
});
