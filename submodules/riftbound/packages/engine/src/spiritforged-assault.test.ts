import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, keyword, applyAction } from "./index.ts";
import type { PlayerFixture, PlayerId, Location } from "./index.ts";
const gunslinger = "sfd-028-221",
  merciless = "sfd-113-221",
  warmonger = "sfd-131-221",
  purifier = "sfd-183-221";
const unit = "ogn-219-298",
  big = "ogn-088-298",
  small = "ogn-044-298",
  blade = "sfd-095-221",
  dirk = "sfd-009-221";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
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
function equip(game: RiftboundTestEngine, gear: string, target: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(game.card(gear).cardId).behavior!.activated![0].cost!;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).activate(gear, 0, { targets: [[target]] });
  game.settle({ triggerOrder: "listed" });
}
function move(
  game: RiftboundTestEngine,
  id: string,
  location: Location = "battlefield:0",
  player: PlayerId = "p1",
) {
  game.asPlayer(player).move([id], location);
}
const assault = (game: RiftboundTestEngine, id: string) =>
  keyword(game.state, game.card(id), "assault");
const strength = (game: RiftboundTestEngine, id: string) => game.might(id);
function chooseTarget(game: RiftboundTestEngine, id: string) {
  expect(game.state.prompt?.type).toBe("targets");
  game.playerOne.chooseTargets([[id]]);
}
function close(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed" });
  for (let i = 0; i < 20 && game.state.showdown; i++) {
    const prompt = game.state.prompt;
    if (prompt?.type === "damage") game.asPlayer(prompt.player).assignDamage(prompt.targets);
    else if (prompt) throw new Error(`Unexpected ${prompt.type}`);
    else game.pass();
    game.settle({ triggerOrder: "listed" });
  }
}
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
    expect(game.card(target).damage).toBe(0);
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, lucian)).toBe(4);
    expect(game.card(target).damage).toBe(1);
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
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).damage).toBe(7);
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
      game.settle({ triggerOrder: "listed" });
      expect(game.card(gear).attachedTo?.id).toBe(attached ? undefined : lucian);
      expect(game.card(target).damage).toBe(attached ? 1 : 4);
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
      expect(game.card(target).damage).toBe(0);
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
describe("Ancient Warmonger", () => {
  it("counts only enemy units here and updates immediately after a defender leaves", () => {
    const game = setup(
      { board: [{ cardId: warmonger }] },
      {
        hand: ["ogn-104-298"],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: small, location: "battlefield:0" },
          { cardId: big, location: "battlefield:1" },
          { cardId: blade },
        ],
      },
    );
    const id = game.id("p1", warmonger),
      defender = game.id("p2", small);
    expect(assault(game, id)).toBe(0);
    expect(strength(game, id)).toBe(4);
    move(game, id);
    expect(assault(game, id)).toBe(2);
    expect(strength(game, id)).toBe(6);
    cast(game, "ogn-104-298", [[defender]], "p2");
    expect(assault(game, id)).toBe(1);
    expect(strength(game, id)).toBe(5);
  });
  it("performs lethal cleanup when losing enemy-count Assault lowers Might to marked damage", () => {
    const game = setup(
      { board: [{ cardId: warmonger }] },
      {
        hand: ["ogn-024-298", "ogn-104-298", "ogn-104-298"],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: small, location: "battlefield:0" },
        ],
      },
    );
    const id = game.id("p1", warmonger);
    move(game, id);
    cast(game, "ogn-024-298", [[id]], "p2");
    expect(game.card(id)).toMatchObject({ zone: "board", damage: 4 });
    cast(game, "ogn-104-298", [[game.id("p2", small, "board")]], "p2");
    expect(game.card(id).zone).toBe("board");
    expect(strength(game, id)).toBe(5);
    cast(game, "ogn-104-298", [[game.id("p2", unit, "board")]], "p2");
    expect(game.card(id).zone).toBe("trash");
  });
  it("has Assault while defending, but it does not increase defending Might", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { board: [{ cardId: warmonger, location: "battlefield:0" }] },
    );
    const id = game.id("p2", warmonger);
    move(game, game.id("p1", unit));
    expect(assault(game, id)).toBe(1);
    expect(strength(game, id)).toBe(4);
  });
  it("adds spell-granted Assault to the live enemy count and loses it at end of turn", () => {
    const game = setup({ hand: ["ogn-004-298"], board: [{ cardId: warmonger }] });
    const id = game.id("p1", warmonger);
    cast(game, "ogn-004-298", [[id]]);
    expect(assault(game, id)).toBe(3);
    expect(strength(game, id)).toBe(4);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(assault(game, id)).toBe(0);
  });
  it.each([false, true])("uses normal Accelerate costs (%s)", (accelerate) => {
    const game = setup({ hand: [warmonger] });
    const id = game.id("p1", warmonger, "hand");
    fund(game, warmonger);
    if (accelerate) {
      game.playerOne.energy(1);
      game.playerOne.power(runes.chaos);
    }
    game.playerOne.play(id, { accelerate });
    expect(game.card(id).ready).toBe(accelerate);
    expect(game.playerOne.state.energy).toBe(0);
  });
});
describe("Purifier", () => {
  it("grants one Assault per attached Equipment, stacking with printed Effect Text", () => {
    const game = setup({
      legend: purifier,
      hand: ["ogn-224-298"],
      board: [{ cardId: unit }, { cardId: blade }, { cardId: dirk }, { cardId: "sfd-t03" }],
    });
    const id = game.id("p1", unit),
      a = game.id("p1", blade),
      b = game.id("p1", dirk);
    expect(assault(game, id)).toBe(0);
    equip(game, a, id);
    expect(assault(game, id)).toBe(1);
    equip(game, b, id);
    expect(assault(game, id)).toBe(4);
    expect(assault(game, a)).toBe(0);
    expect(assault(game, b)).toBe(0);
    cast(game, "ogn-224-298", [[b]]);
    expect(assault(game, id)).toBe(1);
  });
  it("does not grant Assault to unattached gear or unequipped units", () => {
    const game = setup({
      legend: purifier,
      board: [{ cardId: unit }, { cardId: blade }, { cardId: "sfd-t03" }],
    });
    for (const id of [unit, blade, "sfd-t03"]) expect(assault(game, game.id("p1", id))).toBe(0);
  });
  it("uses Equipment control rather than ownership", () => {
    const game = setup({
      legend: purifier,
      board: [{ cardId: unit }, { cardId: blade, owner: "p2" }],
    });
    const id = game.id("p1", unit);
    equip(game, game.id("p1", blade), id);
    expect(assault(game, id)).toBe(1);
  });
  it.each(["p1", "p2"] as const)(
    "the grant follows the Equipment controller when its unit is stolen (Purifier %s)",
    (player) => {
      const game = setup(
        { ...(player === "p1" ? { legend: purifier } : {}), hand: ["ogn-203-298"] },
        {
          ...(player === "p2" ? { legend: purifier } : {}),
          board: [{ cardId: unit, location: "battlefield:0" }, { cardId: blade }],
        },
      );
      game.playerOne.endTurn();
      game.settle({ triggerOrder: "listed" });
      const id = game.id("p2", unit, "board"),
        gear = game.id("p2", blade);
      equip(game, gear, id, "p2");
      game.playerTwo.endTurn();
      game.settle({ triggerOrder: "listed" });
      cast(game, "ogn-203-298", [[id]]);
      expect(game.card(id).controller).toBe("p1");
      expect(game.card(gear).controller).toBe("p2");
      expect(assault(game, id)).toBe(player === "p2" ? 1 : 0);
    },
  );
});
describe("Lucian, Merciless", () => {
  it("readies on first conquest only, including an open battlefield", () => {
    const game = setup({ hand: ["ogn-173-298"], board: [{ cardId: merciless }] });
    const id = game.id("p1", merciless);
    move(game, id);
    game.pass();
    game.pass();
    expect(game.card(id).ready).toBe(false);
    expect(game.state.chain).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).ready).toBe(true);
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298", "hand"), {
      targets: [[id]],
      destinations: ["p1:base"],
    });
    game.settle({ triggerOrder: "listed" });
    move(game, id, "battlefield:1");
    close(game);
    expect(game.card(id).ready).toBe(false);
  });
  it("does not ready when a different friendly unit conquers", () => {
    const game = setup({ board: [{ cardId: merciless, ready: false }, { cardId: unit }] });
    move(game, game.id("p1", unit));
    close(game);
    expect(game.card(game.id("p1", merciless)).ready).toBe(false);
  });
  it("retains Weaponmaster's one-Power Equip discount", () => {
    const game = setup({ hand: [merciless], board: [{ cardId: blade }] });
    fund(game, merciless);
    const id = game.id("p1", merciless, "hand"),
      gear = game.id("p1", blade);
    game.playerOne.play(id);
    chooseTarget(game, gear);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "equipPayment",
      options: [{ cost: { energy: 0, power: 0 } }],
    });
    game.playerOne.payEquip({ pay: true, ability: 0 });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).attachedTo?.id).toBe(id);
  });
});
