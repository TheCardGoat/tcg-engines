import { describe, expect, it } from "vitest";
import { expectTankAssignment } from "../testing/keywords.ts";

import { RiftboundTestEngine, applyAction, keyword, might } from "../../../../engine/src/index.ts";
import { jarvan, unit, resources, settle } from "../testing/radiance-royal-heir-anthem-fallen.ts";

describe("Jarvan IV, Royal Heir", () => {
  it("must be assigned combat damage before a non-Tank ally", () => {
    expectTankAssignment(jarvan);
  });
  it("gets Assault while attacking", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: jarvan }, { cardId: unit }] },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = g.id("p1", jarvan, "board");
    const before = might(g.state, g.state.cards[source]);
    g.playerOne.move([source], "battlefield:0");
    settle(g);
    g.playerOne.chooseTargets([], { payCost: false });
    settle(g);
    expect(might(g.state, g.state.cards[source])).toBe(before + 1);
  });
  it.each([jarvan, "rad-133a-167"])("moves a friendly unit into his attack: %s", (printing) => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: printing }, { cardId: unit }] },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = g.id("p1", printing),
      ally = g.id("p1", unit),
      enemy = g.id("p2", unit);
    g.playerOne.move([source], "battlefield:0");
    settle(g);
    expect(g.state.prompt?.type).toBe("targets");
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[enemy]] });
    const action = { type: "chooseTargets" as const, targets: [[ally]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[ally].location).toBe("battlefield:0");
    expect(g.state.cards[ally].ready).toBe(true);
    expect(keyword(g.state, g.state.cards[source], "tank")).toBe(1);
    expect(keyword(g.state, g.state.cards[source], "assault")).toBe(1);
  });
  it("does not move the chosen unit if Jarvan leaves before resolution", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...resources(), { cardId: jarvan }, { cardId: unit, ready: false }],
        },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = g.id("p1", jarvan),
      ally = g.id("p1", unit);
    g.playerOne.move([source], "battlefield:0");
    settle(g);
    g.playerOne.chooseTargets([[ally]]);
    g.energy("p1", 1);
    g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), { targets: [[source]] });
    settle(g);
    expect(g.state.cards[source].zone).toBe("hand");
    expect(g.state.cards[ally]).toMatchObject({ location: "p1:base", ready: false });
  });
  it("allows declining the attack movement", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: jarvan }, { cardId: unit }] },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const ally = g.id("p1", unit);
    g.playerOne.move([g.id("p1", jarvan)], "battlefield:0");
    settle(g);
    g.playerOne.chooseTargets([], { payCost: false });
    settle(g);
    expect(g.state.cards[ally].location).toBe("p1:base");
  });
});
