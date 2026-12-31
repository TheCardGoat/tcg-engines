import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { hasCardKind } from "@tcg/riftbound-types";
import {
  RiftboundTestEngine,
  activatedAbilities,
  applyAction,
  definition,
  keyword,
  might,
  tags,
  suggestedActions,
} from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const orianna = "rad-145-167",
  blade = "sfd-095-221",
  sword = "sfd-161-221",
  boots = "sfd-133-221",
  hexplate = "sfd-073-221",
  guard = "ogn-219-298",
  gravity = "rad-062-167",
  form = "ven-116-166";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p2: PlayerFixture = {}, p1: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 14 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: {
        legend: orianna,
        ...p2,
        board: [
          ...resources(),
          ...(p2.board ?? [{ cardId: blade }, { cardId: sword }, { cardId: guard }]),
        ],
      },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    if (game.state.prompt || !game.state.chain.length) return;
    game.pass();
  }
  throw new Error("Unsettled chain");
}
function main(game: RiftboundTestEngine, player: PlayerId = "p2") {
  for (let i = 0; i < 4; i++) {
    const state = game.state;
    if (
      state.prompt?.type === "targets" &&
      state.prompt.player === player &&
      getGameplayCard(state.prompt.trigger.source.cardId).name === getGameplayCard(orianna).name
    )
      return;
    if (state.prompt || state.chain.length || state.showdown)
      throw new Error("Cannot advance to Orianna's next Main Phase");
    game.act(state.turnPlayer, { type: "endTurn" });
    settle(game);
  }
  throw new Error("No Main Phase trigger");
}
function choose(game: RiftboundTestEngine, card: string, player: PlayerId = "p2") {
  game.energy(player, 1);
  game.act(player, { type: "chooseTargets", targets: [[card]] });
}
function animate(game: RiftboundTestEngine, card: string, player: PlayerId = "p2") {
  main(game, player);
  choose(game, card, player);
  settle(game);
}
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p2") {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0] ?? "order"], cost.power);
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p2",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, id, player);
  game.act(player, { type: "play", card: game.id(player, id, "hand"), targets });
  settle(game);
}
function equip(game: RiftboundTestEngine, gear: string, host: string, player: PlayerId = "p2") {
  const cost = definition(game.state.cards[gear]).behavior!.activated![0].cost!;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0] ?? "order"], cost.power);
  game.act(player, { type: "activate", card: gear, ability: 0, targets: [[host]] });
  settle(game);
}
function isUnit(game: RiftboundTestEngine, card: string) {
  return hasCardKind(definition(game.state.cards[card]), "unit");
}
function close(game: RiftboundTestEngine) {
  if (game.state.showdown) {
    game.pass();
    game.pass();
  }
}

// Radiance patch questions 5–7 and Equipment Units; Core 137.3.b, 143.5, 435.1.h.
// https://playriftbound.com/en-us/news/announcements/core-rules-radiance-patch-notes-effective-october-16-2026/
describe("Orianna's unit-gear transformation", () => {
  it.each([
    ["p1", orianna],
    ["p2", orianna],
    ["p1", "rad-171-167"],
    ["p2", "rad-171-167"],
  ] as const)(
    "%s uses %s to turn B.F. Sword into a 4 Might unit-gear without playing it",
    (player, legend) => {
      const fixture: PlayerFixture = { legend, board: [{ cardId: sword }] },
        game = player === "p2" ? setup(fixture) : setup({ legend: undefined, board: [] }, fixture),
        card = game.id(player, sword, "board"),
        version = game.state.cards[card].version;
      main(game, player);
      expect(isUnit(game, card)).toBe(false);
      choose(game, card, player);
      expect(isUnit(game, card)).toBe(false);
      settle(game);
      expect(definition(game.state.cards[card]).kinds).toEqual(["unit", "gear"]);
      expect(might(game.state, game.state.cards[card])).toBe(4); // Energy 4, not its printed +3 Might Bonus.
      expect(game.state.cards[card]).toMatchObject({
        version,
        ready: true,
        location: `${player}:base`,
      });
      expect(game.state.players[player].energy).toBe(0);
      expect(
        game.state.events.filter((event) => event.type === "played" && event.card === card),
      ).toEqual([]);
    },
  );
  it("the animated gear has the inherent Standard Move and remains at its battlefield", () => {
    const game = setup(),
      card = game.id("p2", sword, "board");
    animate(game, card);
    let suggested = false;
    for (const action of suggestedActions(game.state, "p2")) {
      if (
        action.type === "move" &&
        action.destination === "battlefield:0" &&
        action.cards.length === 1 &&
        action.cards[0] === card
      ) {
        suggested = true;
        break;
      }
    }
    expect(suggested).toBe(true);
    game.act("p2", { type: "move", cards: [card], destination: "battlefield:0" });
    close(game);
    expect(game.state.cards[card]).toMatchObject({ location: "battlefield:0", ready: false });
    expect(game.state.battlefields[0].controller).toBe("p2");
  });
  it.each([
    { cardId: blade, bonus: 2, energy: 2 },
    { cardId: "sfd-056-221", bonus: 3, energy: 3 },
  ])(
    "the attached Equipment $cardId detaches as it becomes a unit, preserving its incarnation",
    ({ cardId, bonus, energy }) => {
      const game = setup({ board: [{ cardId }, { cardId: sword }, { cardId: guard }] }),
        card = game.id("p2", cardId, "board"),
        host = game.id("p2", guard, "board");
      main(game);
      game.act("p2", { type: "chooseTargets", targets: [], payCost: false });
      equip(game, card, host);
      expect(might(game.state, game.state.cards[host])).toBe(4 + bonus);
      const version = game.state.cards[card].version;
      animate(game, card);
      expect(game.state.cards[card]).toMatchObject({
        zone: "board",
        location: "p2:base",
        version,
        ready: true,
      });
      expect(game.state.cards[card].attachedTo).toBeUndefined();
      expect(might(game.state, game.state.cards[card])).toBe(energy);
      expect(might(game.state, game.state.cards[host])).toBe(4);
      expect(
        game.state.events.filter((event) => event.type === "detached" && event.card === card),
      ).toHaveLength(1);
    },
  );
  it("Equip can be activated and paid for on the unit-gear but cannot attach it", () => {
    const game = setup(),
      card = game.id("p2", blade, "board"),
      host = game.id("p2", guard, "board");
    animate(game, card);
    equip(game, card, host);
    expect(isUnit(game, card)).toBe(true);
    expect(game.state.cards[card].attachedTo).toBeUndefined();
    expect(game.state.players.p2.power.body).toBe(0);
    expect(might(game.state, game.state.cards[host])).toBe(4);
  });
  it("Weaponmaster may choose the animated Equipment but cannot attach it", () => {
    const jax = "sfd-119-221",
      game = setup({ hand: [jax] }),
      card = game.id("p2", blade, "board");
    animate(game, card);
    cast(game, jax);
    expect(game.state.prompt?.type).toBe("targets");
    game.act("p2", { type: "chooseTargets", targets: [[card]] });
    settle(game);
    expect(game.state.prompt?.type).toBe("equipPayment");
    game.act("p2", { type: "payEquip", pay: true, ability: 0 });
    settle(game);
    expect(game.state.cards[card].attachedTo).toBeUndefined();
    expect(might(game.state, game.state.cards[game.id("p2", jax, "board")])).toBe(3);
  });
  it("a zero-Energy Gold token becomes a zero-Might unit without losing token status", () => {
    const gold = "sfd-t03",
      game = setup({ board: [{ cardId: gold }] }),
      card = game.id("p2", gold, "board");
    animate(game, card);
    expect(isUnit(game, card)).toBe(true);
    expect(might(game.state, game.state.cards[card])).toBe(0);
    expect(definition(game.state.cards[card]).token).toBe(true);
    expect(game.state.cards[card].zone).toBe("board");
  });
  it("Dragon Form changes only the current trait layer and expires without ending the animation", () => {
    const game = setup({ hand: [form] }),
      card = game.id("p2", blade, "board");
    animate(game, card);
    cast(game, form, [[card]]);
    expect(might(game.state, game.state.cards[card])).toBe(5);
    main(game);
    expect(isUnit(game, card)).toBe(true);
    expect(might(game.state, game.state.cards[card])).toBe(2);
    game.act("p2", { type: "chooseTargets", targets: [], payCost: false });
  });
  it("turning a gear into a unit leaves previously marked state intact", () => {
    const game = setup({ board: [{ cardId: blade, ready: false, buff: 1 }] }),
      card = game.id("p2", blade, "board");
    animate(game, card);
    expect(game.state.cards[card].buff).toBe(1);
    expect(might(game.state, game.state.cards[card])).toBe(3);
  });
});

describe("Orianna's choose-another expiration", () => {
  it("attached Rabadon's Deathcrown keeps its Bonus Damage when the host stops being a unit", () => {
    const crown = "sfd-191-221",
      ray = "ogn-009-298",
      elder = "unl-118-219",
      game = setup(
        { hand: [ray], board: [{ cardId: blade }, { cardId: sword }, { cardId: crown }] },
        { board: [{ cardId: elder, location: "battlefield:1" }] },
      ),
      old = game.id("p2", blade, "board"),
      next = game.id("p2", sword, "board"),
      hat = game.id("p2", crown, "board"),
      enemy = game.id("p1", elder, "board");
    animate(game, old);
    equip(game, hat, old);
    main(game);
    choose(game, next);
    settle(game);
    expect(isUnit(game, old)).toBe(false);
    expect(game.state.cards[hat].attachedTo?.id).toBe(old);
    cast(game, ray, [[enemy]]);
    expect(game.state.cards[enemy].damage).toBe(6);
    expect(might(game.state, game.state.cards[old])).toBe(0);
  });
  it("Svellsongur's copied Effect Text continues to grant an ability to a non-unit host", () => {
    const song = "sfd-059-221",
      game = setup({ board: [{ cardId: blade }, { cardId: sword }, { cardId: song }] }),
      old = game.id("p2", blade, "board"),
      next = game.id("p2", sword, "board"),
      attached = game.id("p2", song, "board");
    animate(game, old);
    equip(game, attached, old);
    expect(activatedAbilities(game.state, game.state.cards[old])).toHaveLength(2);
    main(game);
    choose(game, next);
    expect(isUnit(game, old)).toBe(false);
    expect(game.state.cards[attached].attachedTo?.id).toBe(old);
    expect(activatedAbilities(game.state, game.state.cards[old])).toHaveLength(2);
  });
  it("a later copy effect cannot overwrite Orianna's trait-layer Might or unit-gear types", () => {
    const glasses = "ven-137-166",
      game = setup({
        board: [{ cardId: blade }, { cardId: sword }, { cardId: glasses }, { cardId: guard }],
      }),
      old = game.id("p2", blade, "board"),
      next = game.id("p2", sword, "board"),
      mirror = game.id("p2", glasses, "board");
    animate(game, old);
    equip(game, mirror, old);
    game.act("p2", { type: "chooseCards", cards: [game.id("p2", guard, "board")] });
    settle(game);
    expect(might(game.state, game.state.cards[old])).toBe(2);
    expect(definition(game.state.cards[old]).kinds).toEqual(["unit", "gear"]);
    main(game);
    choose(game, next);
    expect(isUnit(game, old)).toBe(true); // Its independent copy of a native unit is still active.
    expect(might(game.state, game.state.cards[old])).toBe(4);
  });
  it("copying an animated gear copies its native traits rather than the separate animation", () => {
    const glasses = "ven-137-166",
      game = setup({ board: [{ cardId: blade }, { cardId: glasses }, { cardId: guard }] }),
      animated = game.id("p2", blade, "board"),
      host = game.id("p2", guard, "board"),
      mirror = game.id("p2", glasses, "board");
    animate(game, animated);
    equip(game, mirror, host);
    game.act("p2", { type: "chooseCards", cards: [animated] });
    settle(game);
    expect(isUnit(game, animated)).toBe(true);
    expect(isUnit(game, host)).toBe(false);
    expect(definition(game.state.cards[host]).kind).toBe("gear");
    expect(game.state.cards[mirror].attachedTo?.id).toBe(host);
    expect(might(game.state, game.state.cards[host])).toBe(0);
  });
  it("removing a Neeko-created Orianna does not end an until-another-choice duration", () => {
    const neeko = "rad-167-167",
      retreat = "ogn-104-298",
      game = setup({
        legend: "ogs-023-024",
        additionalLegends: [orianna],
        hand: [neeko, retreat],
        board: [{ cardId: blade }],
      }),
      card = game.id("p2", blade, "board");
    game.act("p1", { type: "endTurn" });
    cast(game, neeko);
    game.act("p2", { type: "chooseOption", option: 0 });
    settle(game);
    const source = game.id("p2", orianna, "legend");
    animate(game, card);
    cast(game, retreat, [[game.id("p2", neeko, "board")]]);
    expect(game.state.cards[source].zone).toBe("removed");
    expect(isUnit(game, card)).toBe(true);
    expect(might(game.state, game.state.cards[card])).toBe(2);
  });
  it("expires the old unit at successful finalization and grants the new type only on resolution", () => {
    const game = setup(),
      old = game.id("p2", blade, "board"),
      next = game.id("p2", sword, "board");
    animate(game, old);
    main(game);
    choose(game, next);
    expect(isUnit(game, old)).toBe(false);
    expect(isUnit(game, next)).toBe(false);
    expect(game.state.chain).toHaveLength(1);
    settle(game);
    expect(isUnit(game, next)).toBe(true);
    expect(might(game.state, game.state.cards[next])).toBe(4);
  });
  it("keeps attachments and their Effect Text on a gear without applying Might Bonuses", () => {
    const game = setup({
        board: [{ cardId: blade }, { cardId: sword }, { cardId: boots }, { cardId: hexplate }],
      }),
      old = game.id("p2", blade, "board"),
      next = game.id("p2", sword, "board"),
      fast = game.id("p2", boots, "board"),
      mech = game.id("p2", hexplate, "board");
    animate(game, old);
    equip(game, fast, old);
    equip(game, mech, old);
    expect(might(game.state, game.state.cards[old])).toBe(5);
    main(game);
    choose(game, next);
    expect(isUnit(game, old)).toBe(false);
    expect(might(game.state, game.state.cards[old])).toBe(0);
    expect(game.state.cards[fast].attachedTo?.id).toBe(old);
    expect(game.state.cards[mech].attachedTo?.id).toBe(old);
    expect(keyword(game.state, game.state.cards[old], "ganking")).toBe(1);
    expect(tags(game.state, game.state.cards[old])).toContain("Mech");
    settle(game);
    main(game);
    choose(game, old);
    settle(game);
    expect(might(game.state, game.state.cards[old])).toBe(5);
  });
  it("declining the next Main trigger preserves the previous unit-gear", () => {
    const game = setup(),
      old = game.id("p2", blade, "board");
    animate(game, old);
    main(game);
    game.act("p2", { type: "chooseTargets", targets: [], payCost: false });
    expect(isUnit(game, old)).toBe(true);
  });
  it("an illegal new target rolls back without ending the old transformation", () => {
    const game = setup({}, { board: [{ cardId: sword }] }),
      old = game.id("p2", blade, "board");
    animate(game, old);
    main(game);
    game.energy("p2", 1);
    const before = game.state;
    expect(
      game.attempt("p2", { type: "chooseTargets", targets: [[game.id("p1", sword, "board")]] }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
    expect(isUnit(game, old)).toBe(true);
  });
  it("choosing the same object again does not create an expiration gap", () => {
    const game = setup(),
      old = game.id("p2", blade, "board");
    animate(game, old);
    main(game);
    choose(game, old);
    expect(isUnit(game, old)).toBe(true);
    settle(game);
    expect(game.state.cards[old].unitGearEffects).toHaveLength(1);
    expect(game.state.events.filter((event) => event.type === "gearAnimationExpired")).toEqual([]);
  });
  it("a native unit-gear remains a unit during the gap", () => {
    const porobot = "ven-058-166",
      game = setup({ board: [{ cardId: porobot }, { cardId: sword }] }),
      old = game.id("p2", porobot, "board"),
      next = game.id("p2", sword, "board");
    animate(game, old);
    main(game);
    choose(game, next);
    expect(isUnit(game, old)).toBe(true);
    expect(might(game.state, game.state.cards[old])).toBe(2);
    expect(isUnit(game, next)).toBe(false);
  });
  it("a new target sacrificed by Hourglass in response does not restore the expired unit", () => {
    const hourglass = "ogn-077-298",
      recruit = "ogn-271-298",
      flurry = "ogn-133-298",
      game = setup({
        hand: [flurry],
        board: [
          { cardId: blade },
          { cardId: hourglass },
          { cardId: recruit, location: "battlefield:0" },
        ],
      }),
      old = game.id("p2", blade, "board"),
      next = game.id("p2", hourglass, "board");
    animate(game, old);
    main(game);
    choose(game, next);
    cast(game, flurry);
    expect(game.state.cards[next].zone).toBe("trash");
    expect(game.state.cards[game.id("p2", recruit, "board")].location).toBe("p2:base");
    expect(isUnit(game, old)).toBe(false);
    expect(game.state.prompt).toBeUndefined();
  });
  it("removing and replaying the selected gear does not carry the old transformation", () => {
    const retreat = "ogn-104-298",
      game = setup({ hand: [retreat] }),
      old = game.id("p2", blade, "board");
    animate(game, old);
    cast(game, retreat, [[old]]);
    cast(game, blade);
    expect(game.state.cards[old].unitGearEffects ?? []).toEqual([]);
    expect(isUnit(game, old)).toBe(false);
    expect(game.state.cards[old].ready).toBe(true);
  });
  it("the non-Deploy gear and all attachments are recalled together when its unit type ends at a battlefield", () => {
    const game = setup({ board: [{ cardId: blade }, { cardId: sword }, { cardId: boots }] }),
      old = game.id("p2", blade, "board"),
      next = game.id("p2", sword, "board"),
      fast = game.id("p2", boots, "board");
    animate(game, old);
    equip(game, fast, old);
    game.act("p2", { type: "move", cards: [old], destination: "battlefield:0" });
    close(game);
    main(game);
    choose(game, next);
    expect(game.state.cards[old].location).toBe("p2:base");
    expect(game.state.cards[fast]).toMatchObject({ location: "p2:base", attachedTo: { id: old } });
  });
  it("a Deploy gear recalled as a unit remains at base after expiration until an effect moves it", () => {
    const command = "rad-033-167",
      game = setup({
        hand: [command],
        board: [{ cardId: gravity, location: "battlefield:0" }, { cardId: sword }],
      }),
      old = game.id("p2", gravity, "board"),
      next = game.id("p2", sword, "board");
    animate(game, old);
    close(game);
    game.act("p2", { type: "move", cards: [old], destination: "p2:base" });
    main(game);
    choose(game, next);
    expect(isUnit(game, old)).toBe(false);
    expect(game.state.cards[old].location).toBe("p2:base");
    settle(game);
    fund(game, command);
    game.act("p2", {
      type: "play",
      card: game.id("p2", command, "hand"),
      modes: [0],
      targets: [[old]],
      destinations: ["battlefield:1"],
    });
    settle(game);
    expect(game.state.cards[old].location).toBe("battlefield:1");
    expect(game.state.showdown).toBeUndefined(); // Moving gear alone does not contest.
  });
  it("saved state preserves both the expiration gap and the later new transformation", () => {
    const game = setup(),
      old = game.id("p2", blade, "board"),
      next = game.id("p2", sword, "board");
    animate(game, old);
    main(game);
    game.energy("p2", 1);
    const action = { type: "chooseTargets" as const, targets: [[next]] },
      restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p2", action);
    game.act("p2", action);
    expect(restored).toEqual({ ok: true, state: game.state });
    let saved = game.state;
    for (let i = 0; i < 2; i++) {
      const result = applyAction(JSON.parse(JSON.stringify(saved)), saved.priority, {
        type: "pass",
      });
      if (!result.ok) throw new Error(result.error);
      game.pass();
      saved = result.state;
    }
    expect(JSON.parse(JSON.stringify(saved))).toEqual(JSON.parse(JSON.stringify(game.state)));
    expect(isUnit(game, next)).toBe(true);
  });
});

describe("Orianna's Deploy gear battlefield contention", () => {
  it.each([false, true])(
    "animating a remote Gravity Field stages the appropriate showdown after the chain clears (enemy=%s)",
    (enemy) => {
      const game = setup(
          { board: [{ cardId: gravity, location: "battlefield:0" }] },
          { board: enemy ? [{ cardId: guard, location: "battlefield:0" }] : [] },
        ),
        card = game.id("p2", gravity, "board");
      main(game);
      choose(game, card);
      expect(game.state.showdown).toBeUndefined();
      expect(game.state.battlefields[0].contested).toBeUndefined();
      settle(game);
      expect(might(game.state, game.state.cards[card])).toBe(5);
      expect(game.state.chain).toEqual([]);
      expect(game.state.showdown).toMatchObject({
        location: "battlefield:0",
        attacker: "p2",
        combat: enemy,
      });
      expect(
        game.state.events.filter((event) => event.type === "moved" && event.card === card),
      ).toEqual([]);
      expect(game.state.players.p2.energy).toBe(0); // Animation is not a move with a movement cost.
    },
  );
  it("animating Deploy gear at a controlled battlefield does not contest it", () => {
    const game = setup({
        board: [
          { cardId: gravity, location: "battlefield:0" },
          { cardId: guard, location: "battlefield:0" },
        ],
      }),
      card = game.id("p2", gravity, "board");
    animate(game, card);
    expect(game.state.showdown).toBeUndefined();
    expect(game.state.battlefields[0]).toMatchObject({ controller: "p2" });
  });
});
