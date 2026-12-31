import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
const innovator = "rad-105-167",
  stuff = "rad-106-167",
  stranger = "rad-107-167",
  unit = "ogn-219-298",
  rune = "ogn-166-298",
  gold = "unl-t05";
const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));

describe("Reckless Innovator", () => {
  it.each([false, true])("Accelerate ready entry does not trigger exhaustion: %s", (accelerate) => {
    const g = new RiftboundTestEngine({ p1: { hand: [innovator], board: resources() } });
    g.playerOne.energy(accelerate ? 4 : 3);
    if (accelerate) g.playerOne.power(rune, 1);
    g.playerOne.play(g.id("p1", innovator, "hand"), { accelerate });
    g.settle();
    expect(g.card(g.id("p1", innovator, "board")).ready).toBe(accelerate);
    expect(g.state.prompt).toBeUndefined();
    expect(g.ids("p1", gold, "board")).toHaveLength(0);
  });
  it("can choose an exhausted Gold when it actually exhausts", () => {
    const g = new RiftboundTestEngine({ p1: { board: [{ cardId: innovator }] } });
    g.playerOne.move([g.id("p1", innovator, "board")], "battlefield:0");
    g.settle();
    g.playerOne.chooseTargets([], { modes: [0] });
    g.settle();
    const ids = g.ids("p1", gold, "board");
    expect(ids).toHaveLength(1);
    expect(g.card(ids[0])).toMatchObject({ location: "p1:base", ready: false });
  });
  it.each([false, true])("pays for the draw during resolution, or declines: %s", (pay) => {
    const g = new RiftboundTestEngine({ p1: { board: [...resources(), { cardId: innovator }] } });
    g.playerOne.move([g.id("p1", innovator, "board")], "battlefield:0");
    g.settle();
    g.playerOne.chooseTargets([], { modes: [1] });
    g.settle();
    expect(g.state.prompt?.type).toBe("effectPayment");
    if (pay) {
      g.playerOne.expectFailure({ type: "payEffect", pay: true });
      g.playerOne.power(rune, 1);
    }
    const action = { type: "payEffect" as const, pay };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.playerOne.state.hand).toHaveLength(pay ? 1 : 0);
    expect(g.ids("p1", gold, "board")).toHaveLength(0);
  });
});
describe("The Good Stuff", () => {
  it("Deploys, discards before drawing three, and returns on its controller's hold", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [stuff, unit],
          board: [...resources(), { cardId: unit, location: "battlefield:0" }],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const card = g.id("p1", stuff, "hand"),
      discard = g.id("p1", unit, "hand"),
      tops = g.playerOne.state.deck.slice(0, 3);
    g.playerOne.energy(3);
    g.playerOne.power(rune, 1);
    g.playerOne.expectFailure({ type: "play", card, location: "p1:base" });
    g.playerOne.play(card, { location: "battlefield:0" });
    g.settle();
    expect(g.playerOne.state.hand).toEqual([discard]);
    expect(g.playerOne.state.deck.slice(0, 3)).toEqual(tops);
    g.playerOne.chooseCards([discard]);
    g.settle();
    expect(g.card(discard).zone).toBe("trash");
    expect(g.playerOne.state.hand).toEqual(tops);
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    g.settle();
    expect(g.card(card).zone).toBe("hand");
  });
  it("still draws three when there is no card to discard", () => {
    const g = new RiftboundTestEngine({ p1: { hand: [stuff], board: resources() } });
    g.playerOne.energy(3);
    g.playerOne.power(rune, 1);
    g.playerOne.play(g.id("p1", stuff, "hand"), { location: "battlefield:0" });
    g.settle();
    expect(g.playerOne.state.hand).toHaveLength(3);
    expect(g.state.prompt).toBeUndefined();
  });
  it("dies to Deploy when the opponent holds its battlefield", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: stuff, location: "battlefield:0" }] },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const card = g.id("p1", stuff, "board");
    g.playerOne.endTurn();
    g.settle();
    expect(g.card(card).zone).toBe("trash");
  });
});
describe("Bedeviling Stranger", () => {
  it("chooses its return target before responses and checks the threshold on resolution", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [stranger], board: resources() },
        p2: {
          hand: ["ogn-104-298"],
          board: [
            ...resources(),
            ...Array.from({ length: 4 }, () => ({
              cardId: unit,
              location: "battlefield:0" as const,
            })),
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const [target, other] = g.ids("p2", unit, "board");
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", stranger, "hand"));
    g.settle();
    g.playerOne.chooseTargets([["battlefield:0"], [target]]);
    if (g.state.priority !== "p2") g.pass();
    g.playerTwo.energy(1);
    g.playerTwo.play(g.id("p2", "ogn-104-298", "hand"), { targets: [[other]] });
    g.settle();
    expect(g.card(other).zone).toBe("hand");
    expect(g.card(target).zone).toBe("board");
    expect(g.state.prompt).toBeUndefined();
  });

  it("counts both players' units when played from Hidden during a showdown", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [stranger],
          board: [...resources(), { cardId: unit, location: "battlefield:0" }],
        },
        p2: { board: Array.from({ length: 3 }, () => ({ cardId: unit })) },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const card = g.id("p1", stranger, "hand"),
      moving = g.ids("p2", unit, "board"),
      enemy = moving[0];
    g.playerOne.power(rune, 1);
    g.playerOne.hide(card, "battlefield:0");
    g.playerOne.endTurn();
    g.settle();
    g.playerTwo.move(moving, "battlefield:0");
    g.settle();
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.play(card);
    g.settle();
    g.playerOne.chooseTargets([["battlefield:0"], [enemy]]);
    g.settle();
    expect(g.card(enemy).zone).toBe("hand");
  });

  it.each([3, 4, 5])("offers a local enemy return only with at least four units: %s", (count) => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [stranger], board: resources() },
        p2: {
          board: [
            ...Array.from({ length: count }, () => ({
              cardId: unit,
              location: "battlefield:0" as const,
            })),
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const enemy = g.ids("p2", unit, "board").find((id) => g.card(id).location === "battlefield:0")!,
      distant = g.ids("p2", unit, "board").find((id) => g.card(id).location === "battlefield:1")!;
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", stranger, "hand"));
    g.settle();
    const action = { type: "chooseTargets" as const, targets: [["battlefield:0"], [enemy]] };
    g.playerOne.expectFailure({ ...action, targets: [["battlefield:0"], [distant]] });
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.card(enemy).zone).toBe(count >= 4 ? "hand" : "board");
  });
  it("can decline the return after choosing a qualifying battlefield", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [stranger], board: resources() },
        p2: {
          board: Array.from({ length: 4 }, () => ({
            cardId: unit,
            location: "battlefield:0" as const,
          })),
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", stranger, "hand"));
    g.settle();
    g.playerOne.chooseTargets([["battlefield:0"], []]);
    g.settle();
    expect(g.ids("p2", unit, "board")).toHaveLength(4);
  });
});
