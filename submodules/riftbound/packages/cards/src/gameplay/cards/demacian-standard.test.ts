import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions, might } from "../../../../engine/src/index.ts";

import {
  standard,
  unit,
  setup,
  settle,
  fund,
  play,
} from "../testing/exemplar-demacian-standard.ts";

describe("Demacian Standard", () => {
  it("pays universal Power to Deploy at either battlefield and rejects base entry", () => {
    const g = setup({ hand: [standard] });
    const card = g.id("p1", standard, "hand");
    fund(g, standard);
    const before = g.state;
    g.playerOne.expectFailure({ type: "play", card });
    expect(g.state).toEqual(before);
    const choices = [...suggestedActions(g.state, "p1")];
    for (const location of ["battlefield:0", "battlefield:1"] as const)
      expect(choices).toContainEqual(expect.objectContaining({ type: "play", card, location }));
    g.playerOne.play(card, { location: "battlefield:1" });
    settle(g);
    expect(g.state.cards[card]).toMatchObject({ zone: "board", location: "battlefield:1" });
    expect(g.state.players.p1.power.fury).toBe(0);
    expect(g.state.players.p1.energy).toBe(0);
  });

  it("triggers once for a group and gives only one of those attackers +2 Might", () => {
    const g = setup(
      {
        board: [
          { cardId: standard, location: "battlefield:0" },
          { cardId: unit },
          { cardId: unit },
          { cardId: unit },
        ],
      },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const [first, second, other] = g.ids("p1", unit, "board"),
      enemy = g.id("p2", unit, "board");
    g.playerOne.move([first, second], "battlefield:0");
    settle(g);
    expect(g.state.prompt).toMatchObject({ type: "targets", candidates: [[first, second]] });
    const before = g.state;
    for (const target of [other, enemy])
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]] });
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[first, second]] });
    expect(g.state).toEqual(before);
    const action = { type: "chooseTargets" as const, targets: [[second]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(might(g.state, g.state.cards[first])).toBe(4);
    expect(might(g.state, g.state.cards[second])).toBe(6);
    expect(g.state.prompt?.type).not.toBe("targets");
    expect(g.state.chain).toHaveLength(0);
  });
  it("preserves each unit's individual attack trigger within the same group", () => {
    const expert = "rad-093-167";
    const g = setup(
      {
        board: [
          { cardId: standard, location: "battlefield:0" },
          { cardId: expert },
          { cardId: expert },
        ],
      },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const attackers = g.ids("p1", expert, "board"),
      gear = g.id("p1", standard, "board");
    g.playerOne.move(attackers, "battlefield:0");
    expect(g.state.triggers.filter((t) => t.source.id === gear)).toHaveLength(1);
    for (const card of attackers)
      expect(g.state.triggers.filter((t) => t.source.id === card)).toHaveLength(1);
    settle(g);
    g.playerOne.chooseTargets([[attackers[0]]]);
    settle(g);
    const enemy = g.id("p2", unit, "board");
    for (let i = 0; i < 2; i++) {
      expect(g.state.prompt?.type).toBe("targets");
      g.playerOne.chooseTargets([[enemy]]);
      settle(g);
    }
    expect(might(g.state, g.state.cards[enemy])).toBe(0);
    expect(g.state.cards[attackers[0]].modifiers).toContainEqual({ amount: 2 });
    expect(g.state.prompt?.type).not.toBe("targets");
  });
  it("a later joining unit triggers again and cannot choose an earlier attacker", () => {
    const g = setup(
      {
        hand: ["sfd-025-221"],
        board: [{ cardId: standard, location: "battlefield:0" }, { cardId: unit }],
      },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const first = g.id("p1", unit, "board");
    g.playerOne.move([first], "battlefield:0");
    settle(g);
    g.playerOne.chooseTargets([[first]]);
    settle(g);
    // Rengar has Ambush and can enter the attacking friendly-occupied battlefield.
    const joined = play(g, "sfd-025-221", "battlefield:0");
    expect(g.state.prompt).toMatchObject({ type: "targets", candidates: [[joined]] });
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[first]] });
    g.playerOne.chooseTargets([[joined]]);
    settle(g);
    expect(g.state.cards[joined].modifiers).toEqual([{ amount: 2 }]);
    expect(might(g.state, g.state.cards[first])).toBe(6);
  });
  it("does not trigger when defending, attacking elsewhere, or entering an empty battlefield", () => {
    for (const situation of ["defend", "elsewhere", "empty"] as const) {
      const g = setup(
        {
          board: [
            { cardId: standard, location: "battlefield:0" },
            {
              cardId: unit,
              ...(situation === "defend" ? { location: "battlefield:0" as const } : {}),
            },
          ],
        },
        {
          board: [
            {
              cardId: unit,
              ...(situation === "defend" ? {} : { location: "battlefield:1" as const }),
            },
          ],
        },
      );
      if (situation === "defend") {
        g.playerOne.endTurn();
        settle(g);
        g.playerTwo.move([g.id("p2", unit, "board")], "battlefield:0");
      } else
        g.playerOne.move(
          [g.id("p1", unit, "board")],
          situation === "empty" ? "battlefield:0" : "battlefield:1",
        );
      settle(g);
      expect(g.state.prompt?.type).not.toBe("targets");
    }
  });
  it.each([false, true])("may return on its controller's hold, choice %s", (accept) => {
    const g = setup({
      board: [
        { cardId: standard, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    const card = g.id("p1", standard, "board");
    g.playerOne.endTurn();
    settle(g);
    g.playerTwo.endTurn();
    settle(g);
    expect(g.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    g.playerOne.chooseTargets([], { payCost: accept });
    settle(g);
    expect(g.state.cards[card].zone).toBe(accept ? "hand" : "board");
  });
  it("returns borrowed gear to its owner's hand on its controller's hold", () => {
    const g = setup({
      board: [
        { cardId: standard, owner: "p2", location: "battlefield:0" },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    const card = g.id("p1", standard, "board");
    g.playerOne.endTurn();
    settle(g);
    g.playerTwo.endTurn();
    settle(g);
    g.playerOne.chooseTargets([], { payCost: true });
    settle(g);
    expect(g.state.cards[card]).toMatchObject({ zone: "hand", owner: "p2", controller: "p2" });
    expect(g.state.players.p2.hand).toContain(card);
    expect(g.state.players.p1.hand).not.toContain(card);
  });
  it("removes its temporary Might at the end of the turn", () => {
    const g = setup(
      { board: [{ cardId: standard, location: "battlefield:0" }, { cardId: unit }] },
      { board: [{ cardId: "ogn-044-298", location: "battlefield:0" }] },
    );
    const card = g.id("p1", unit, "board");
    g.playerOne.move([card], "battlefield:0");
    settle(g);
    g.playerOne.chooseTargets([[card]]);
    settle(g);
    for (let i = 0; i < 30 && g.state.showdown; i++) {
      const prompt = g.state.prompt;
      if (prompt?.type === "damage") g.asPlayer(prompt.player).assignDamage(prompt.targets);
      else g.pass();
      settle(g);
    }
    expect(g.state.cards[card].zone).toBe("board");
    expect(might(g.state, g.state.cards[card])).toBe(6);
    g.playerOne.endTurn();
    settle(g);
    expect(might(g.state, g.state.cards[card])).toBe(4);
  });
  it("is killed by Deploy when the opponent holds its battlefield", () => {
    const g = setup(
      { board: [{ cardId: standard, location: "battlefield:0" }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const card = g.id("p1", standard, "board");
    g.playerOne.endTurn();
    settle(g);
    expect(g.state.cards[card].zone).toBe("trash");
  });
});
