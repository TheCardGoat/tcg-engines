import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, keyword, effectiveMight } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const ezreal = "sfd-082-221",
  fiora = "sfd-110-221",
  yone = "sfd-116-221",
  sivir = "sfd-120-221";
const unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298",
  retreat = "ogn-104-298",
  flash = "ogs-011-024",
  discipline = "ogn-058-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const c = getGameplayCard(id).cost;
  game.asPlayer(player).energy(c.energy);
  if (c.power) game.asPlayer(player).power(runes[c.domains[0]], c.power);
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function attack(game: RiftboundTestEngine, ids: string[]) {
  game.playerOne.move(ids, "battlefield:0");
  game.settle({ triggerOrder: "listed" });
}
function choose(game: RiftboundTestEngine, target: string, player: PlayerId = "p1") {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(player).chooseTargets([[target]]);
}
function damage(game: RiftboundTestEngine) {
  for (let i = 0; i < 2; i++) {
    const p = game.state.prompt;
    if (p?.type === "damage") game.asPlayer(p.player).assignDamage(p.targets);
  }
  game.settle({ triggerOrder: "listed" });
}
function fight(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
  damage(game);
}
function strength(game: RiftboundTestEngine, id: string) {
  return game.might(id);
}

describe("Ezreal, Dashing", () => {
  it.each(["p1", "p2"] as const)(
    "deals Might damage on %s's designation but contributes zero combat damage",
    (player) => {
      const game = setup(
        { board: [{ cardId: player === "p1" ? ezreal : big }] },
        { board: [{ cardId: player === "p2" ? ezreal : big, location: "battlefield:0" }] },
      );
      const id = game.id(player, ezreal),
        enemy = game.id(player === "p1" ? "p2" : "p1", big);
      attack(game, [game.id("p1", player === "p1" ? ezreal : big)]);
      choose(game, enemy, player);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(enemy).damage).toBe(3);
      expect(strength(game, id)).toBe(3);
      game.pass();
      game.pass();
      if (player === "p2") {
        const prompt = game.state.prompt;
        if (prompt?.type !== "damage") throw new Error("Expected damage");
        game.playerOne.assignDamage(prompt.targets);
      }
      expect(game.state.prompt).toMatchObject({ type: "damage", player, amount: 0 });
      damage(game);
    },
  );
  it("sums only damage-capable units, retaining Ezreal's Might for effect damage", () => {
    const game = setup(
      { board: [{ cardId: ezreal, buff: 1 }, { cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const id = game.id("p1", ezreal),
      enemy = game.id("p2", big);
    attack(game, [id, game.id("p1", unit, "board")]);
    choose(game, enemy);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy).damage).toBe(4);
    game.pass();
    game.pass();
    expect(game.state.prompt).toMatchObject({ type: "damage", player: "p1", amount: 4 });
  });
  it("uses its Might after reactions resolve", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: ezreal }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const id = game.id("p1", ezreal),
      enemy = game.id("p2", big);
    attack(game, [id]);
    choose(game, enemy);
    cast(game, discipline, [[id]]);
    expect(game.card(enemy).damage).toBe(5);
  });
  it("cannot use departed-source Might", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: ezreal }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const id = game.id("p1", ezreal),
      enemy = game.id("p2", big);
    attack(game, [id]);
    choose(game, enemy);
    cast(game, retreat, [[id]]);
    expect(game.card(enemy).damage).toBe(0);
  });
  it("pays Mind to move to base at Action timing, without an exhaust cost", () => {
    const game = setup(
      { board: [{ cardId: ezreal }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const id = game.id("p1", ezreal);
    attack(game, [id]);
    choose(game, game.id("p2", big));
    game.playerOne.power(runes.mind);
    const action = { type: "activate" as const, card: id, ability: 0 };
    game.playerOne.expectFailure(action);
    game.settle({ triggerOrder: "listed" });
    if (game.state.priority !== "p1") game.pass();
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id)).toMatchObject({ location: "p1:base", ready: false });
    expect(game.playerOne.state.power.mind).toBe(0);
  });
});

describe("Fiora, Peerless doubles a snapshot for this combat", () => {
  it.each(["p1", "p2"] as const)(
    "doubles while %s attacks or defends alone and expires at combat end",
    (player) => {
      const game = setup(
        { board: [{ cardId: player === "p1" ? fiora : unit }] },
        { board: [{ cardId: player === "p2" ? fiora : unit, location: "battlefield:0" }] },
      );
      const id = game.id(player, fiora);
      attack(game, [game.id("p1", player === "p1" ? fiora : unit, "board")]);
      expect(strength(game, id)).toBe(6);
      fight(game);
      expect(game.card(id).zone).toBe("board");
      expect(strength(game, id)).toBe(3);
      expect(game.state.showdown).toBeUndefined();
    },
  );
  it.each(["friendly", "enemy"])("does not trigger with an additional %s unit", (side) => {
    const game = setup(
      { board: [{ cardId: fiora }, ...(side === "friendly" ? [{ cardId: unit }] : [])] },
      {
        board: [
          { cardId: unit, location: "battlefield:0" },
          ...(side === "enemy" ? [{ cardId: unit, location: "battlefield:0" as const }] : []),
        ],
      },
    );
    const id = game.id("p1", fiora);
    attack(game, [id, ...(side === "friendly" ? game.ids("p1", unit, "board") : [])]);
    expect(strength(game, id)).toBe(3);
    expect(game.state.chain).toHaveLength(0);
  });
  it("keeps a qualified trigger when another defender joins in response", () => {
    const game = setup(
      { board: [{ cardId: fiora }] },
      { hand: ["ogn-241-298"], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", fiora);
    game.playerOne.move([id], "battlefield:0");
    game.pass();
    fund(game, "ogn-241-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-241-298"), { location: "battlefield:0" });
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, id)).toBe(6);
  });
  it("does not trigger retroactively when a second defender leaves", () => {
    const game = setup(
      { board: [{ cardId: fiora }] },
      {
        hand: [flash],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const id = game.id("p1", fiora);
    attack(game, [id]);
    cast(game, flash, [[game.ids("p2", unit, "board")[0]]], "p2");
    expect(strength(game, id)).toBe(3);
  });
  it("snapshots Might at resolution and preserves later turn bonuses when combat expires", () => {
    const game = setup(
      { hand: [discipline, discipline], board: [{ cardId: fiora }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const id = game.id("p1", fiora);
    game.playerOne.move([id], "battlefield:0");
    cast(game, discipline, [[id]]);
    expect(strength(game, id)).toBe(10);
    cast(game, discipline, [[id]]);
    expect(strength(game, id)).toBe(12);
    fight(game);
    expect(strength(game, id)).toBe(7);
  });
  it("expires the bonus even if Fiora moved out of combat before the trigger resolved", () => {
    const game = setup(
      { hand: [flash], board: [{ cardId: fiora }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const id = game.id("p1", fiora);
    game.playerOne.move([id], "battlefield:0");
    cast(game, flash, [[id]]);
    expect(game.card(id).location).toBe("p1:base");
    expect(strength(game, id)).toBe(6);
    fight(game);
    expect(strength(game, id)).toBe(3);
  });
  it("does not increase negative Might by a negative amount when doubling", () => {
    const game = setup(
      { hand: ["sfd-066-221"], board: [{ cardId: fiora }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", fiora);
    game.playerOne.move([id], "battlefield:0");
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", "sfd-066-221"), { repeat: [0], targets: [[id], [id]] });
    game.settle({ triggerOrder: "listed" });
    expect(effectiveMight(game.state, game.card(id))).toBe(-1);
    expect(strength(game, id)).toBe(0);
  });
  it("does not apply a departed incarnation's modifier to the card in hand", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: fiora }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", fiora);
    game.playerOne.move([id], "battlefield:0");
    cast(game, retreat, [[id]]);
    expect(game.card(id).modifiers).toEqual([]);
  });
});

describe("Yone, Blademaster checks control before conquering", () => {
  it("conquers an uncontrolled battlefield and targets an enemy in a base", () => {
    const game = setup(
      { board: [{ cardId: yone }] },
      { board: [{ cardId: big }, { cardId: unit, location: "battlefield:1" }] },
    );
    attack(game, [game.id("p1", yone)]);
    fight(game);
    expect(game.state.battlefields[0].controller).toBe("p1");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p2", unit, "board")]],
    });
    choose(game, game.id("p2", big));
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", big)).damage).toBe(5);
  });
  it("does not trigger after conquering an enemy-controlled battlefield", () => {
    const game = setup(
      { board: [{ cardId: yone }] },
      { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: big }] },
    );
    attack(game, [game.id("p1", yone)]);
    fight(game);
    expect(game.playerOne.state.points).toBe(1);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p2", big)).damage).toBe(0);
  });
  it("triggers after surprise defense of a battlefield that was uncontrolled", () => {
    const game = setup(
      { board: [{ cardId: unit }, { cardId: big }] },
      { hand: ["ogn-173-298"], board: [{ cardId: yone }] },
    );
    attack(game, [game.id("p1", unit, "board")]);
    game.pass();
    fund(game, "ogn-173-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-173-298"), {
      targets: [[game.id("p2", yone)]],
      destinations: ["battlefield:0"],
    });
    game.settle({ triggerOrder: "listed" });
    fight(game);
    expect(game.playerTwo.state.points).toBe(1);
    choose(game, game.id("p1", big), "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", big)).damage).toBe(5);
  });
  it("uses current Might after responses to its conquer trigger", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: yone }] },
      { board: [{ cardId: big }] },
    );
    const id = game.id("p1", yone);
    attack(game, [id]);
    fight(game);
    choose(game, game.id("p2", big));
    cast(game, discipline, [[id]]);
    expect(game.card(game.id("p2", big)).damage).toBe(7);
  });
  it("uses Weaponmaster to attach Equipment when played at its discounted cost", () => {
    const game = setup({ hand: [yone], board: [{ cardId: "sfd-095-221" }] });
    cast(game, yone);
    choose(game, game.id("p1", "sfd-095-221"));
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "equipPayment",
      options: [{ cost: { power: 0 } }],
    });
    game.playerOne.payEquip({ pay: true, ability: 0 });
    game.settle({ triggerOrder: "listed" });
    const id = game.id("p1", yone);
    expect(game.card(game.id("p1", "sfd-095-221")).attachedTo?.id).toBe(id);
    expect(strength(game, id)).toBe(7);
  });
});

describe("Sivir, Ambitious deals assigned excess damage", () => {
  it.each([
    [small, 0, 5],
    ["ogn-271-298", 0, 6],
    [unit, 2, 5],
  ] as const)(
    "remembers %s's lethal boundary with %i existing damage",
    (defender, marked, excess) => {
      const game = setup(
        { board: [{ cardId: sivir }] },
        {
          board: [{ cardId: defender, damage: marked, location: "battlefield:0" }, { cardId: big }],
        },
      );
      attack(game, [game.id("p1", sivir)]);
      fight(game);
      expect(game.state.showdown?.excessDamage?.p1).toBe(excess);
      choose(game, game.id("p2", big));
      game.settle({ triggerOrder: "listed" });
      expect(game.card(game.id("p2", big)).damage).toBe(excess);
    },
  );
  it("does not trigger below five excess damage or without an attack", () => {
    const game = setup(
      { board: [{ cardId: sivir }] },
      { board: [{ cardId: "ogn-274-298", location: "battlefield:0" }, { cardId: big }] },
    );
    attack(game, [game.id("p1", sivir)]);
    fight(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p2", big)).damage).toBe(0);
    const empty = setup({ board: [{ cardId: sivir }] }, { board: [{ cardId: big }] });
    attack(empty, [empty.id("p1", sivir)]);
    fight(empty);
    expect(empty.state.prompt).toBeUndefined();
  });
  it("may decline its conquer damage", () => {
    const game = setup(
      { board: [{ cardId: sivir }] },
      { board: [{ cardId: small, location: "battlefield:0" }, { cardId: big }] },
    );
    attack(game, [game.id("p1", sivir)]);
    fight(game);
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", big)).damage).toBe(0);
  });
  it("uses the whole army's assigned excess and preserves it across JSON", () => {
    const game = setup(
      { board: [{ cardId: sivir }, { cardId: unit }] },
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: big },
        ],
      },
    );
    attack(game, [game.id("p1", sivir), game.id("p1", unit, "board")]);
    fight(game);
    expect(game.state.showdown?.excessDamage?.p1).toBe(5);
    choose(game, game.id("p2", big));
    let restored = JSON.parse(JSON.stringify(game.state)) as typeof game.state;
    while (game.state.chain.length) {
      const result = applyAction(restored, restored.priority, { type: "pass" });
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error(result.error);
      restored = result.state;
      game.pass();
    }
    expect(restored).toEqual(game.state);
    expect(game.card(game.id("p2", big)).damage).toBe(5);
  });
  it("has Deflect 2 and does not recalculate assigned excess after a Might increase", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: sivir }] },
      { board: [{ cardId: small, location: "battlefield:0" }, { cardId: big }] },
    );
    const id = game.id("p1", sivir);
    expect(keyword(game.state, game.card(id), "deflect")).toBe(2);
    attack(game, [id]);
    fight(game);
    choose(game, game.id("p2", big));
    cast(game, discipline, [[id]]);
    expect(game.card(game.id("p2", big)).damage).toBe(5);
  });
});
