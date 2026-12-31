import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, keyword, tags } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runeIds[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}

describe("conditional units and Might arithmetic", () => {
  const strength = (game: RiftboundTestEngine, id: string) => game.might(id);
  // Core 478.1.a–b: Hexplate's tag determines whether Rumble's aura enables Fiora's keywords.
  it.each(["before", "after"] as const)(
    "Fiora depends on Rumble entering %s Hexplate is equipped",
    (order) => {
      const fiora = "ogn-232-298",
        rumble = "sfd-089-221",
        plate = "sfd-073-221";
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["ogn-095-298", "ogn-104-298", rumble],
            board: [
              ...runeBoard(8),
              { cardId: fiora, location: "battlefield:0" },
              { cardId: plate },
            ],
          },
        },
        fields,
      );
      const unit = game.id("p1", fiora);
      const gear = game.id("p1", plate);
      const aura = game.id("p1", rumble);
      function check(expectedMight: number, mech: boolean, mighty: boolean) {
        const state = game.state;
        expect(tags(state, state.cards[unit]).includes("Mech")).toBe(mech);
        expect(game.might(unit)).toBe(expectedMight);
        expect(
          game.attempt("p1", { type: "move", cards: [unit], destination: "battlefield:1" }).ok,
        ).toBe(mighty);
        for (const name of ["ganking", "shield", "deflect"] as const)
          expect(keyword(state, state.cards[unit], name)).toBe(mighty ? 1 : 0);
      }
      function equip() {
        game.playerOne.power(runeIds.mind).activate(gear, 0, { targets: [[unit]] });
        game.resolveChain();
      }
      play(game, "ogn-095-298", [[unit]]);
      game.resolveChain();
      check(3, false, false);
      if (order === "before") {
        play(game, rumble);
        check(3, false, false);
        equip();
      } else {
        equip();
        check(4, true, false);
        play(game, rumble);
      }
      check(5, true, true);
      play(game, "ogn-104-298", [[aura]]);
      game.resolveChain();
      check(4, true, false);
    },
  );
  it.each([false, true])(
    "Vayne enters ready only when the opponent controls a battlefield (%s)",
    (occupied) => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: ["ogn-035-298"], board: runeBoard(12) },
          p2: { board: occupied ? [{ cardId: "ogn-219-298", location: "battlefield:0" }] : [] },
        },
        fields,
      );
      play(game, "ogn-035-298");
      expect(game.card(game.id("p1", "ogn-035-298")).ready).toBe(occupied);
    },
  );
  it.each([false, true])("Vayne's conquer return can be declined or paid (%s)", (paid) => {
    const game = new RiftboundTestEngine(
      { p1: { board: [...runeBoard(12), { cardId: "ogn-035-298" }] } },
      fields,
    );
    const vayne = game.id("p1", "ogn-035-298");
    game.playerOne.move([vayne], "battlefield:0");
    game.pass();
    game.pass();
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    if (paid) game.playerOne.energy(1);
    game.playerOne.chooseTargets([], { payCost: paid });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(vayne).zone).toBe(paid ? "hand" : "board");
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("En Garde checks the target's companions when it resolves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-046-298", "ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298" }, { cardId: "ogn-049-298" }],
        },
      },
      fields,
    );
    const target = game.id("p1", "ogn-219-298", "board"),
      companion = game.id("p1", "ogn-049-298");
    play(game, "ogn-046-298", [[target]]);
    play(game, "ogn-104-298", [[companion]]);
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, target)).toBe(6);
  });
  it("En Garde grants just one Might if a companion arrives before resolution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-046-298", "ogs-011-024"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-049-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const target = game.id("p1", "ogn-219-298", "board"),
      companion = game.id("p1", "ogn-049-298");
    play(game, "ogn-046-298", [[target]]);
    play(game, "ogs-011-024", [[companion]]);
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, target)).toBe(5);
  });
  it.each([1, 2])("Mask of Foresight triggers only for a lone attacker (group=%i)", (count) => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: "ogn-060-298" },
            ...Array.from({ length: count }, () => ({ cardId: "ogn-219-298" })),
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const attackers = game.ids("p1", "ogn-219-298", "board");
    game.playerOne.move(attackers, "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    for (const id of attackers) expect(strength(game, id)).toBe(count === 1 ? 5 : 4);
  });
  it("Mask's already-triggered bonus follows its unit when it moves to a shared base", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogs-011-024"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-060-298" },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-049-298" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-219-298", "board");
    game.playerOne.move([attacker], "battlefield:0");
    play(game, "ogs-011-024", [[attacker]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(attacker).location).toBe("p1:base");
    expect(strength(game, attacker)).toBe(5);
  });
  it("Mask buffs a lone defender without targeting or a Deflect payment", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-219-298" }] },
        p2: {
          board: [{ cardId: "ogn-060-298" }, { cardId: "ogn-013-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const defender = game.id("p2", "ogn-013-298");
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, defender)).toBe(3);
    expect(game.playerTwo.state.power).toEqual({});
  });
  it.each([
    { score: 4, field: "ogn-280-298", ready: false },
    { score: 5, field: "ogn-280-298", ready: true },
    { score: 5, field: "ogn-276-298", ready: false },
    { score: 6, field: "ogn-276-298", ready: true },
  ])(
    "Leona compares $score against the current Victory Score ($field)",
    ({ score, field, ready }) => {
      const game = new RiftboundTestEngine(
        { p1: { hand: ["ogn-079-298"], board: runeBoard(12) }, p2: { points: score } },
        [field, "ogn-297-298"],
      );
      play(game, "ogn-079-298");
      expect(game.card(game.id("p1", "ogn-079-298")).ready).toBe(ready);
    },
  );
  it("Leona continuously reduces only stunned enemies here and updates when she leaves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-079-298", location: "battlefield:0" }],
        },
        p2: {
          hand: ["ogn-050-298", "ogn-207-298"],
          board: [...runeBoard(12), { cardId: "ogn-088-298" }, { cardId: "ogn-049-298" }],
        },
      },
      fields,
    );
    const leona = game.id("p1", "ogn-079-298"),
      enemy = game.id("p2", "ogn-088-298");
    game.playerOne.endTurn();
    game.playerTwo.move([enemy], "battlefield:0");
    expect(strength(game, enemy)).toBe(8);
    play(game, "ogn-050-298", [[enemy]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, enemy)).toBe(1);
    if (game.state.priority !== "p2") game.pass();
    play(game, "ogn-207-298", [[enemy]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, enemy)).toBe(3);
    if (game.state.priority !== "p1") game.pass();
    play(game, "ogn-104-298", [[leona]]);
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, enemy)).toBe(11);
    expect(strength(game, game.id("p2", "ogn-049-298"))).toBe(5);
  });
  it.each([false, true])(
    "Solari Chief kills a stunned enemy and otherwise stuns it (%s)",
    (alreadyStunned) => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: ["ogn-225-298", "ogn-050-298"], board: runeBoard(12) },
          p2: { board: [{ cardId: "ogn-219-298" }] },
        },
        fields,
      );
      const enemy = game.id("p2", "ogn-219-298", "board");
      if (alreadyStunned) {
        play(game, "ogn-050-298", [[enemy]]);
        game.settle({ triggerOrder: "listed" });
      }
      play(game, "ogn-225-298");
      game.playerOne.chooseTargets([[enemy]]);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(enemy).zone).toBe(alreadyStunned ? "trash" : "board");
      if (!alreadyStunned) expect(game.card(enemy).stunned).toBe(true);
    },
  );
  it.each([0, 1])(
    "Fiora gains Ganking and Deflect only after becoming Mighty (buff=%i)",
    (buff) => {
      const game = new RiftboundTestEngine(
        { p1: { board: [{ cardId: "ogn-232-298", buff, location: "battlefield:0" }] } },
        fields,
      );
      const fiora = game.id("p1", "ogn-232-298");
      expect(strength(game, fiora)).toBe(4 + buff);
      for (const name of ["ganking", "deflect", "shield"] as const)
        expect(keyword(game.state, game.card(fiora), name)).toBe(buff);
      expect(
        game.attempt("p1", { type: "move", cards: [fiora], destination: "battlefield:1" }).ok,
      ).toBe(!!buff);
    },
  );
  it("Fiora loses her own Shield and the other keywords when her buff is spent while defending", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-207-298"],
          board: [{ cardId: "ogn-232-298", buff: 1, location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-049-298" }] },
      },
      fields,
    );
    const fiora = game.id("p1", "ogn-232-298"),
      attacker = game.id("p2", "ogn-049-298");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.move([attacker], "battlefield:0");
    expect(strength(game, fiora)).toBe(6);
    game.pass();
    game.playerOne.play(game.id("p1", "ogn-207-298", "hand"), {
      targets: [[attacker]],
      costs: [[fiora]],
    });
    expect(strength(game, fiora)).toBe(4);
    for (const name of ["ganking", "deflect", "shield"] as const)
      expect(keyword(game.state, game.card(fiora), name)).toBe(0);
  });
  it("Nine-Tailed Fox weakens every enemy attacker at its controller's battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-271-298" }] },
        p2: {
          legend: "ogn-255-298",
          board: [{ cardId: "ogn-088-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const first = game.id("p1", "ogn-219-298", "board"),
      second = game.id("p1", "ogn-271-298");
    game.playerOne.move([first, second], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, first)).toBe(3);
    expect(strength(game, second)).toBe(1);
  });
  it("a reduction's minimum is snapshotted and does not consume a later buff", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-095-298", "ogn-136-298"],
          board: [...runeBoard(12), { cardId: "ogn-271-298" }],
        },
      },
      fields,
    );
    const recruit = game.id("p1", "ogn-271-298");
    play(game, "ogn-095-298", [[recruit]]);
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, recruit)).toBe(1);
    play(game, "ogn-136-298");
    game.playerOne.chooseTargets([[recruit]]);
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, recruit)).toBe(2);
  });
  it("a snapshotted reduction remains after the buff used to calculate it is spent", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-095-298", "ogn-207-298"],
          board: [...runeBoard(12), { cardId: "ogn-271-298", buff: 1 }, { cardId: "ogn-049-298" }],
        },
      },
      fields,
    );
    const recruit = game.id("p1", "ogn-271-298"),
      other = game.id("p1", "ogn-049-298");
    play(game, "ogn-095-298", [[recruit]]);
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, recruit)).toBe(1);
    game.playerOne.play(game.id("p1", "ogn-207-298", "hand"), {
      targets: [[other]],
      costs: [[recruit]],
    });
    expect(strength(game, recruit)).toBe(0);
  });
});
