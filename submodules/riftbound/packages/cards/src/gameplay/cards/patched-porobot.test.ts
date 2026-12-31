import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  keyword,
  suggestedActions,
} from "../../../../engine/src/index.ts";
const porobot = "ven-058-166",
  gear = "ogn-090-298",
  rune = "ogn-007-298";
const fields = ["ogn-278-298", "ogn-297-298"];

describe("Patched Porobot: Unit Gear", () => {
  it.each([2, 3])("draws only with three other friendly gear, with %i present", (count) => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [porobot],
          board: [
            ...Array.from({ length: count }, () => ({ cardId: gear })),
            { cardId: rune },
            { cardId: rune },
          ],
        },
        p2: { board: [{ cardId: gear }] },
      },
      fields,
    );
    const id = g.id("p1", porobot, "hand"),
      deck = g.playerOne.state.deck.length;
    g.playerOne.energy(2);
    g.playerOne.play(id);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id)).toMatchObject({ zone: "board", ready: false, location: "p1:base" });
    expect(g.might(id)).toBe(2);
    expect(g.playerOne.state.deck.length).toBe(deck - (count === 3 ? 1 : 0));
    expect(g.playerOne.state.finalizedKinds).toEqual(expect.arrayContaining(["unit", "gear"]));
    expect(g.playerOne.state.finalized).toBe(1);
    expect(g.playerOne.state.nonTokenGearPlayedThisTurn).toBe(1);
  });
  it("can be readied by a gear ability and then move to and remain at a battlefield", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { legend: "ven-149-166", board: [{ cardId: porobot, ready: false }, { cardId: rune }] },
      },
      fields,
    );
    const id = g.id("p1", porobot, "board");
    g.playerOne.energy(1);
    const action = {
      type: "activate" as const,
      card: g.id("p1", "ven-149-166", "legend"),
      ability: 1,
      targets: [[id]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).ready).toBe(true);
    g.playerOne.move([id], "battlefield:0");
    while (g.state.showdown) g.pass();
    expect(g.card(id).location).toBe("battlefield:0");
    expect(g.state.battlefields[0].controller).toBe("p1");
  });
  it("can be killed by a spell that chooses gear", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: ["ven-003-166"], board: Array.from({ length: 3 }, () => ({ cardId: rune })) },
        p2: { board: [{ cardId: porobot }] },
      },
      fields,
    );
    g.playerOne.energy(2);
    g.playerOne.power(rune);
    const id = g.id("p2", porobot, "board");
    g.playerOne.play(g.id("p1", "ven-003-166", "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("trash");
  });
  it("pays a discard-gear cost and appears among suggested payments", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [porobot], board: [{ cardId: "ven-060-166" }, { cardId: rune }] },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const id = g.id("p1", porobot, "hand"),
      source = g.id("p1", "ven-060-166", "board"),
      target = g.id("p2", "ogn-219-298", "board");
    g.playerOne.energy(1);
    expect(
      Array.from(suggestedActions(g.state, "p1")).some(
        (a) =>
          a.type === "activate" &&
          a.card === source &&
          a.costs?.some((group) => group.includes(id)),
      ),
    ).toBe(true);
    g.playerOne.activate(source, 0, { targets: [[target]], costs: [[id]] });
    expect(g.card(id).zone).toBe("trash");
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).zone).toBe("trash");
  });
  it("counts toward gear-based Assault and Energy discounts", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ven-064-166"],
          board: [
            { cardId: porobot },
            { cardId: "ven-076-166" },
            ...Array.from({ length: 9 }, () => ({ cardId: rune })),
          ],
        },
      },
      fields,
    );
    expect(keyword(g.state, g.card(g.id("p1", "ven-076-166", "board")), "assault")).toBe(1);
    g.playerOne.energy(9);
    g.playerOne.play(g.id("p1", "ven-064-166", "hand"));
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("is selected by a gear-only deck inspection", () => {
    const g = new RiftboundTestEngine(
      { p1: { deck: [porobot], board: [{ cardId: "sfd-041-221" }] } },
      fields,
    );
    const id = g.id("p1", porobot, "deck");
    g.playerOne.move([g.id("p1", "sfd-041-221", "board")], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("hand");
  });
  it("deals and receives combat damage as a unit", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: porobot }] },
        p2: { board: [{ cardId: "ogn-044-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const id = g.id("p1", porobot, "board"),
      enemy = g.id("p2", "ogn-044-298", "board");
    g.playerOne.move([id], "battlefield:0");
    for (let i = 0; i < 20 && g.state.showdown; i++) {
      const prompt = g.state.prompt;
      if (prompt?.type === "damage") g.asPlayer(prompt.player).assignDamage(prompt.targets);
      else g.pass();
    }
    expect(g.state.showdown).toBeUndefined();
    expect(g.card(id).zone).toBe("trash");
    expect(g.card(enemy).zone).toBe("trash");
  });
  it("triggers friendly gear-play listeners and counts another Porobot as gear", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [porobot],
          board: [
            { cardId: porobot },
            { cardId: gear },
            { cardId: gear },
            { cardId: "ogn-091-298", ready: false },
            { cardId: rune },
            { cardId: rune },
          ],
        },
      },
      fields,
    );
    const deck = g.playerOne.state.deck.length,
      watcher = g.id("p1", "ogn-091-298", "board");
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", porobot, "hand"));
    g.settle({ triggerOrder: "listed" });
    expect(g.card(watcher).ready).toBe(true);
    expect(g.playerOne.state.deck.length).toBe(deck - 1);
  });
});
