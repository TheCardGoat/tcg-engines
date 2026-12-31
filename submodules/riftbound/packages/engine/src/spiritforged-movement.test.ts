import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { PlayerFixture, PlayerId, Location } from "./index.ts";
const janna = "sfd-053-221",
  porter = "sfd-125-221",
  pup = "sfd-126-221",
  fan = "sfd-128-221",
  squad = "sfd-137-221",
  corina = "sfd-179-221";
const unit = "ogn-219-298",
  small = "ogn-044-298",
  recruit = "ogn-271-298",
  flash = "ogs-011-024",
  retreat = "ogn-104-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-278-298"],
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
  location?: Location,
) {
  if (game.state.priority !== player) game.pass();
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets, location });
  game.settle({ triggerOrder: "listed" });
}
function move(
  game: RiftboundTestEngine,
  id: string,
  destination: Location = "battlefield:0",
  player: PlayerId = "p1",
) {
  game.asPlayer(player).move([id], destination);
  game.settle({ triggerOrder: "listed" });
}
function choose(
  game: RiftboundTestEngine,
  targets: string[][],
  player: PlayerId = "p1",
  costs?: string[][],
) {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(player).chooseTargets(targets, { payCost: true, costs });
}
function conquer(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
  game.settle({ triggerOrder: "listed" });
}
function strength(game: RiftboundTestEngine, id: string) {
  return game.might(id);
}

describe("Janna, Savior's errata", () => {
  it("heals friendly units at her location without an enemy target", () => {
    const game = setup({
      hand: [janna],
      board: [
        { cardId: unit, damage: 3 },
        { cardId: small, damage: 1 },
        { cardId: unit, damage: 2, location: "battlefield:0" },
      ],
    });
    cast(game, janna);
    choose(game, [[]]);
    game.settle({ triggerOrder: "listed" });
    const units = game.ids("p1", unit, "board");
    expect(game.card(units[0]).damage).toBe(0);
    expect(game.card(units[1]).damage).toBe(2);
    expect(game.card(game.id("p1", small)).damage).toBe(0);
    expect(game.state.events.filter((e) => e.type === "healed").map((e) => e.amount)).toEqual([
      3, 1,
    ]);
  });
  it("reacts at a controlled battlefield, heals, then moves the chosen enemy to its base", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { hand: [janna], board: [{ cardId: unit, damage: 3, location: "battlefield:0" }] },
    );
    const attacker = game.id("p1", unit, "board"),
      defender = game.id("p2", unit, "board");
    move(game, attacker);
    cast(game, janna, [], "p2", "battlefield:0");
    choose(game, [[attacker]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(defender).damage).toBe(0);
    expect(game.card(attacker).location).toBe("p1:base");
    const heal = game.state.events.findIndex((e) => e.type === "healed" && e.card === defender),
      movement = game.state.events.findIndex(
        (e) => e.type === "moved" && e.card === attacker && e.location === "p1:base",
      );
    expect(heal).toBeGreaterThan(-1);
    expect(heal).toBeLessThan(movement);
    expect(game.card(game.id("p2", janna)).ready).toBe(false);
  });
  it("can enter as a reaction on a closed chain", () => {
    const game = setup({ hand: [janna, "ogn-058-298"], board: [{ cardId: unit, damage: 2 }] });
    fund(game, "ogn-058-298");
    game.playerOne.play(game.id("p1", "ogn-058-298"), {
      targets: [[game.id("p1", unit, "board")]],
    });
    cast(game, janna);
    choose(game, [[]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", unit, "board")).damage).toBe(0);
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
  it("still heals if the chosen enemy leaves in response", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: unit }] },
      { hand: [janna], board: [{ cardId: unit, damage: 2, location: "battlefield:0" }] },
    );
    const attacker = game.id("p1", unit, "board"),
      defender = game.id("p2", unit, "board");
    move(game, attacker);
    cast(game, janna, [], "p2", "battlefield:0");
    choose(game, [[attacker]], "p2");
    cast(game, retreat, [[attacker]]);
    expect(game.card(attacker).zone).toBe("hand");
    expect(game.card(defender).damage).toBe(0);
  });
  it("does not heal the old location after Janna leaves the board", () => {
    const game = setup({ hand: [janna, retreat], board: [{ cardId: unit, damage: 2 }] });
    cast(game, janna);
    choose(game, [[]]);
    cast(game, retreat, [[game.id("p1", janna)]]);
    expect(game.card(game.id("p1", unit, "board")).damage).toBe(2);
  });
  it("obeys Vilemaw's Lair while still healing friendly units", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { hand: [janna], board: [{ cardId: unit, damage: 2, location: "battlefield:0" }] },
      "ogn-295-298",
    );
    const attacker = game.id("p1", unit, "board");
    move(game, attacker);
    cast(game, janna, [], "p2", "battlefield:0");
    choose(game, [[attacker]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(attacker).location).toBe("battlefield:0");
    expect(game.card(game.id("p2", unit, "board")).damage).toBe(0);
  });
});

describe("Fae Porter moves to the recorded destination", () => {
  it("pays Chaos to move an exhausted unit from another battlefield without Ganking", () => {
    const game = setup({
      board: [{ cardId: porter }, { cardId: unit, ready: false, location: "battlefield:1" }],
    });
    const target = game.id("p1", unit, "board");
    move(game, game.id("p1", porter));
    const before = game.state;
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]], payCost: true });
    expect(game.state).toEqual(before);
    game.playerOne.power(runes.chaos);
    choose(game, [[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target)).toMatchObject({
      location: "battlefield:0",
      ready: false,
      movesThisTurn: 1,
    });
  });
  it("may decline without moving or paying", () => {
    const game = setup({ board: [{ cardId: porter }, { cardId: unit }] });
    move(game, game.id("p1", porter));
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", unit, "board")).location).toBe("p1:base");
  });
  it("keeps the original destination after Porter moves back to base in response", () => {
    const game = setup({ hand: [flash], board: [{ cardId: porter }, { cardId: unit }] });
    const id = game.id("p1", porter),
      target = game.id("p1", unit, "board");
    move(game, id);
    game.playerOne.power(runes.chaos);
    choose(game, [[target]]);
    cast(game, flash, [[id]]);
    expect(game.card(id).location).toBe("p1:base");
    expect(game.card(target).location).toBe("battlefield:0");
    expect(game.state.prompt).toBeUndefined();
  });
  it("keeps the original destination after Porter leaves the board", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: porter }, { cardId: unit }] });
    const id = game.id("p1", porter),
      target = game.id("p1", unit, "board");
    move(game, id);
    game.playerOne.power(runes.chaos);
    choose(game, [[target]]);
    cast(game, retreat, [[id]]);
    expect(game.card(target).location).toBe("battlefield:0");
  });
  it("does not move a new incarnation of the chosen unit", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: porter }, { cardId: unit }] });
    const target = game.id("p1", unit, "board");
    move(game, game.id("p1", porter));
    game.playerOne.power(runes.chaos);
    choose(game, [[target]]);
    cast(game, retreat, [[target]]);
    expect(game.card(target).zone).toBe("hand");
  });
});

describe("Loyal Pup observes the defending player once per combat", () => {
  it("triggers once for multiple defenders and does not retrigger when it joins", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      {
        board: [
          { cardId: pup, ready: false },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const id = game.id("p2", pup);
    move(game, game.id("p1", unit, "board"));
    choose(game, [], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id)).toMatchObject({
      location: "battlefield:0",
      ready: false,
      movesThisTurn: 1,
    });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("can decline, with no second chance from another unit entering", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { hand: [janna], board: [{ cardId: pup }, { cardId: unit, location: "battlefield:0" }] },
    );
    move(game, game.id("p1", unit, "board"));
    game.playerTwo.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    cast(game, janna, [], "p2", "battlefield:0");
    choose(game, [[]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", pup)).location).toBe("p2:base");
    expect(game.state.prompt).toBeUndefined();
  });
  it("does not trigger while its controller attacks or on an open battlefield", () => {
    const game = setup(
      { board: [{ cardId: pup }, { cardId: unit }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    move(game, game.id("p1", unit, "board"));
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    const open = setup({ board: [{ cardId: unit }] }, { board: [{ cardId: pup }] });
    move(open, open.id("p1", unit, "board"));
    expect(open.state.prompt).toBeUndefined();
  });
  it("does not move a Pup that leaves before its trigger resolves", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { hand: [retreat], board: [{ cardId: pup }, { cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p2", pup);
    move(game, game.id("p1", unit, "board"));
    choose(game, [], "p2");
    cast(game, retreat, [[id]], "p2");
    expect(game.card(id).zone).toBe("hand");
    expect(game.state.events.some((e) => e.type === "moved" && e.card === id)).toBe(false);
  });
});

describe("Overzealous Fan pays its sacrifice before moving an attacker", () => {
  it("kills itself as a cost and moves only the chosen attacker", () => {
    const game = setup(
      { board: [{ cardId: unit }, { cardId: unit }] },
      {
        board: [
          { cardId: fan, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const attackers = game.ids("p1", unit, "board"),
      id = game.id("p2", fan);
    game.playerOne.move(attackers, "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    choose(game, [[attackers[0]]], "p2", [[id]]);
    expect(game.card(id).zone).toBe("trash");
    expect(game.card(attackers[0]).location).toBe("battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(attackers[0]).location).toBe("p1:base");
    expect(game.card(attackers[1]).location).toBe("battlefield:0");
  });
  it("cannot choose a nonattacker or substitute another unit for its sacrifice", () => {
    const game = setup(
      { board: [{ cardId: unit }, { cardId: small }] },
      {
        board: [
          { cardId: fan, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const attacker = game.id("p1", unit, "board"),
      id = game.id("p2", fan);
    move(game, attacker);
    game.playerTwo.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p1", small)]],
      costs: [[id]],
    });
    game.playerTwo.expectFailure({
      type: "chooseTargets",
      targets: [[attacker]],
      costs: [[game.id("p2", unit, "board")]],
    });
    expect(game.card(id).zone).toBe("board");
  });
  it("retains the paid sacrifice even when movement is forbidden", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { board: [{ cardId: fan, location: "battlefield:0" }] },
      "ogn-295-298",
    );
    const attacker = game.id("p1", unit, "board"),
      id = game.id("p2", fan);
    move(game, attacker);
    choose(game, [[attacker]], "p2", [[id]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("trash");
    expect(game.card(attacker).location).toBe("battlefield:0");
  });
  it("accepts a replaced sacrifice and still moves the attacker", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { board: [{ cardId: fan, location: "battlefield:0" }, { cardId: "ogn-077-298" }] },
    );
    const attacker = game.id("p1", unit, "board"),
      id = game.id("p2", fan);
    move(game, attacker);
    choose(game, [[attacker]], "p2", [[id]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id)).toMatchObject({
      zone: "board",
      location: "p2:base",
      ready: false,
    });
    expect(game.card(game.id("p2", "ogn-077-298")).zone).toBe("trash");
    expect(game.card(attacker).location).toBe("p1:base");
  });
});

describe("Harpoon Squad checks movement origin", () => {
  it("does not trigger on moving from base, but gains Might when moving back from a battlefield", () => {
    const game = setup({ hand: [flash], board: [{ cardId: squad }] });
    const id = game.id("p1", squad);
    move(game, id);
    expect(strength(game, id)).toBe(4);
    conquer(game);
    cast(game, flash, [[id]]);
    expect(game.card(id).location).toBe("p1:base");
    expect(strength(game, id)).toBe(6);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, id)).toBe(4);
  });
  it("gains Might for a forced move between battlefields", () => {
    const game = setup({
      hand: ["ogn-173-298"],
      board: [{ cardId: squad, location: "battlefield:0" }],
    });
    const id = game.id("p1", squad);
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298"), {
      targets: [[id]],
      destinations: ["battlefield:1"],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).location).toBe("battlefield:1");
    expect(strength(game, id)).toBe(6);
  });
  it("does not trigger on a death-replacement recall", () => {
    const game = setup({
      hand: ["ogn-229-298"],
      board: [{ cardId: squad, location: "battlefield:0" }, { cardId: "ogn-077-298" }],
    });
    const id = game.id("p1", squad);
    cast(game, "ogn-229-298", [[id]]);
    expect(game.card(id)).toMatchObject({ zone: "board", location: "p1:base" });
    expect(strength(game, id)).toBe(4);
    expect(game.state.events.some((e) => e.type === "recalled" && e.card === id)).toBe(true);
  });
  it("does not treat returning to hand as a move", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: squad, location: "battlefield:0" }] });
    const id = game.id("p1", squad);
    cast(game, retreat, [[id]]);
    expect(game.card(id).zone).toBe("hand");
    expect(game.card(id).modifiers).toEqual([]);
  });
});

describe("Corina Veraza plays tokens at her current location", () => {
  it("pays Accelerate on play, then makes three exhausted Recruits on moving to a battlefield", () => {
    const game = setup({ hand: [corina] });
    fund(game, corina);
    game.playerOne.energy(1);
    game.playerOne.power(runes.order);
    game.playerOne.play(game.id("p1", corina), { accelerate: true });
    game.settle({ triggerOrder: "listed" });
    const id = game.id("p1", corina);
    expect(game.card(id).ready).toBe(true);
    expect(game.ids("p1", recruit)).toHaveLength(0);
    move(game, id);
    const tokens = game.ids("p1", recruit, "board");
    expect(tokens).toHaveLength(3);
    expect(
      tokens.every((id) => game.card(id).location === "battlefield:0" && !game.card(id).ready),
    ).toBe(true);
  });
  it("uses live here after moving back to base in response, without triggering again", () => {
    const game = setup({ hand: [flash], board: [{ cardId: corina }] });
    const id = game.id("p1", corina);
    game.playerOne.move([id], "battlefield:0");
    cast(game, flash, [[id]]);
    const tokens = game.ids("p1", recruit, "board");
    expect(tokens).toHaveLength(3);
    expect(tokens.every((id) => game.card(id).location === "p1:base")).toBe(true);
  });
  it("cannot create tokens here after leaving the board", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: corina }] });
    const id = game.id("p1", corina);
    game.playerOne.move([id], "battlefield:0");
    cast(game, retreat, [[id]]);
    expect(game.ids("p1", recruit)).toHaveLength(0);
  });
  it("serializes the pending movement trigger exactly", () => {
    const game = setup({ board: [{ cardId: corina }] });
    game.playerOne.move([game.id("p1", corina)], "battlefield:0");
    let restored = JSON.parse(JSON.stringify(game.state)) as typeof game.state;
    while (game.state.chain.length) {
      const result = applyAction(restored, restored.priority, { type: "pass" });
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error(result.error);
      restored = result.state;
      game.pass();
    }
    expect(restored).toEqual(game.state);
    expect(game.ids("p1", recruit, "board")).toHaveLength(3);
  });
});
