import { describe, expect, it } from "vitest";

import { applyAction } from "../../../../engine/src/index.ts";

import {
  gunslinger,
  purifier,
  unit,
  big,
  dirk,
  setup,
  settle,
  cast,
  equip,
  move,
  assault,
  strength,
  chooseTarget,
  close,
} from "../testing/spiritforged-assault.ts";

describe("Lucian, Gunslinger", () => {
  it("deals Assault rather than total Might, using a chosen enemy at his battlefield", () => {
    const game = setup(
      { board: [{ cardId: gunslinger, buff: 1 }] },
      {
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    );
    const lucian = game.id("p1", gunslinger),
      target = game.id("p2", big);
    move(game, lucian);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[game.id("p2", unit)]] });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[lucian]] });
    chooseTarget(game, target);
    expect(game.state.cards[target].damage).toBe(0);
    settle(game);
    expect(strength(game, lucian)).toBe(4);
    expect(game.state.cards[target].damage).toBe(1);
  });
  it("sums printed, spell-granted, Equipment and Purifier Assault", () => {
    const game = setup(
      {
        legend: purifier,
        hand: ["ogn-004-298"],
        board: [{ cardId: gunslinger }, { cardId: dirk }],
      },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const lucian = game.id("p1", gunslinger),
      target = game.id("p2", big);
    equip(game, game.id("p1", dirk), lucian);
    cast(game, "ogn-004-298", [[lucian]]);
    expect(assault(game, lucian)).toBe(7);
    move(game, lucian);
    chooseTarget(game, target);
    settle(game);
    expect(game.state.cards[target].damage).toBe(7);
    expect(strength(game, lucian)).toBe(9);
  });
  it.each([false, true])(
    "rechecks Assault when Equipment is attached or detached in response (initially %s)",
    (attached) => {
      const game = setup(
        { legend: purifier, board: [{ cardId: gunslinger }, { cardId: dirk }] },
        { hand: ["sfd-011-221"], board: [{ cardId: big, location: "battlefield:0" }] },
      );
      const lucian = game.id("p1", gunslinger),
        gear = game.id("p1", dirk),
        target = game.id("p2", big);
      if (attached) equip(game, gear, lucian);
      move(game, lucian);
      chooseTarget(game, target);
      cast(game, "sfd-011-221", [[lucian], [gear]], "p2");
      game.playerTwo.chooseOption(attached ? 1 : 0);
      settle(game);
      expect(game.state.cards[gear].attachedTo?.id).toBe(attached ? undefined : lucian);
      expect(game.state.cards[target].damage).toBe(attached ? 1 : 4);
    },
  );
  it.each(["source", "target"] as const)(
    "does not deal damage when the %s leaves before resolution",
    (which) => {
      const game = setup(
        { hand: ["ogn-104-298"], board: [{ cardId: gunslinger }] },
        { hand: ["ogn-104-298"], board: [{ cardId: big, location: "battlefield:0" }] },
      );
      const lucian = game.id("p1", gunslinger),
        target = game.id("p2", big);
      move(game, lucian);
      chooseTarget(game, target);
      cast(
        game,
        "ogn-104-298",
        [[which === "source" ? lucian : target]],
        which === "source" ? "p1" : "p2",
      );
      expect(game.state.events.filter((e) => e.type === "damage")).toEqual([]);
      expect(game.state.cards[target].damage).toBe(0);
    },
  );
  it("does not trigger when defending or conquering an open battlefield", () => {
    const defense = setup(
      { board: [{ cardId: big }] },
      { board: [{ cardId: gunslinger, location: "battlefield:0" }] },
    );
    move(defense, defense.id("p1", big));
    expect(defense.state.chain).toEqual([]);
    expect(defense.state.prompt).toBeUndefined();
    const open = setup({ board: [{ cardId: gunslinger }] });
    move(open, open.id("p1", gunslinger));
    close(open);
    expect(open.state.events.filter((e) => e.type === "damage")).toEqual([]);
  });
  it("serializes a pending keyword-based damage effect exactly", () => {
    const game = setup(
      { board: [{ cardId: gunslinger }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    move(game, game.id("p1", gunslinger));
    chooseTarget(game, game.id("p2", big));
    game.pass();
    const action = { type: "pass" as const },
      player = game.state.priority;
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), player, action);
    game.act(player, action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
});
