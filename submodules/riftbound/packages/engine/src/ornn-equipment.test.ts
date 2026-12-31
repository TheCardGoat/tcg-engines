import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  createGame,
  deckIssues,
  keyword,
  triggeredAbilities,
} from "./index.ts";
import type { DeckList, PlayerFixture, PlayerId } from "./index.ts";
const cape = "sfd-190-221",
  crown = "sfd-191-221",
  requiem = "sfd-192-221",
  unit = "ogn-219-298",
  mech = "ogn-088-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  fields = ["ogn-278-298", "ogn-295-298"],
) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}

function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function equip(game: RiftboundTestEngine, gear: string, target: string, player: PlayerId = "p1") {
  game.asPlayer(player).power(runes.fury);
  game.asPlayer(player).activate(gear, 0, { targets: [[target]] });
  game.settle({ triggerOrder: "listed" });
}
function detach(game: RiftboundTestEngine, gear: string, target: string) {
  cast(game, "sfd-011-221", [[target], [gear]]);
  expect(game.state.prompt?.type).toBe("choice");
  game.playerOne.chooseOption(1);
  game.settle({ triggerOrder: "listed" });
}
function count(game: RiftboundTestEngine, id: string) {
  return keyword(game.state, game.card(id), "ganking");
}
function deck(): DeckList {
  const fillers = [
    "044",
    "049",
    "051",
    "052",
    "054",
    "055",
    "056",
    "059",
    "061",
    "065",
    "066",
    "067",
  ];
  return {
    legend: "sfd-189-221",
    champion: "sfd-058-221",
    main: [...fillers.flatMap((n) => Array<string>(3).fill(`ogn-${n}-298`)), cape, crown, requiem],
    runes: [...Array<string>(6).fill(runes.calm), ...Array<string>(6).fill(runes.mind)],
    battlefields: ["ogn-278-298", "ogn-280-298", "ogn-297-298"],
  };
}
describe("Unique deck construction", () => {
  it("allows all three different Ornn signatures and starts a constructed game", () => {
    const list = deck();
    expect(deckIssues(list)).toEqual([]);
    expect(createGame({ players: [list, list], seed: 73 }).phase).toBe("mulligan");
  });
  it.each([cape, crown, requiem])("rejects a duplicate Unique card (%s)", (id) => {
    const list = deck();
    list.main = [...list.main.filter((c) => ![cape, crown, requiem].includes(c)), id, id, unit];
    expect(deckIssues(list)).toContain(
      `At most one copy of Unique card: ${getGameplayCard(id).name}`,
    );
    expect(() => createGame({ players: [list, deck()], seed: 1 })).toThrow("Unique");
  });
  it("retains the total signature limit and champion-tag restriction", () => {
    const list = deck();
    list.main = [...list.main, cape];
    expect(deckIssues(list)).toContain("At most three signature cards in total");
    expect(deckIssues({ ...deck(), legend: "ogn-247-298" })).toContain(
      `Signature does not match legend: ${crown}`,
    );
  });
  it("retains full-name copy counting across alternate chosen-champion art", () => {
    const list = deck();
    list.main = [...list.main.slice(3), "sfd-058a-221", "sfd-058a-221", "sfd-058a-221"];
    expect(deckIssues(list)).toContain(
      "At most three copies of each full card name, including chosen champion and sideboard",
    );
  });
});
describe("Ornn equipment play and attachment", () => {
  it.each([cape, crown, requiem])("plays and equips using any Power domain (%s)", (id) => {
    const game = setup({ legend: "sfd-189-221", hand: [id], board: [{ cardId: unit }] });
    const gear = game.id("p1", id, "hand"),
      target = game.id("p1", unit, "board");
    game.playerOne.activate(game.id("p1", "sfd-189-221"), 0);
    game.playerOne.energy(4);
    game.playerOne.power(runes.calm);
    game.playerOne.play(gear);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.gearPower?.universal).toBe(0);
    expect(game.card(gear)).toMatchObject({ zone: "board", ready: true });
    equip(game, gear, target);
    expect(game.might(target)).toBe(id === requiem ? 6 : 7);
    expect(game.card(gear).attachedTo?.id).toBe(target);
  });
  it("Requiem readies friendly units everywhere when played, without readying runes or enemies", () => {
    const game = setup(
      {
        hand: [requiem],
        board: [
          { cardId: unit, ready: false },
          { cardId: mech, location: "battlefield:0", ready: false },
        ],
      },
      { board: [{ cardId: unit, ready: false }] },
    );
    cast(game, requiem);
    expect(game.card(game.id("p1", unit, "board")).ready).toBe(true);
    expect(game.card(game.id("p1", mech)).ready).toBe(true);
    expect(game.card(game.id("p2", unit, "board")).ready).toBe(false);
    expect(game.ids("p1", runes.fury, "board").some((id) => !game.card(id).ready)).toBe(true);
    expect(count(game, game.id("p1", unit, "board"))).toBe(0);
  });
  it("Requiem respects a battlefield Warden's restriction on readying anywhere", () => {
    const game = setup(
      {
        hand: [requiem],
        board: [
          { cardId: unit, ready: false },
          { cardId: mech, location: "battlefield:0", ready: false },
        ],
      },
      { board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] },
    );
    cast(game, requiem);
    expect(game.card(game.id("p1", unit, "board")).ready).toBe(false);
    expect(game.card(game.id("p1", mech)).ready).toBe(false);
  });
  it("Requiem grants Ganking to its holder and friendly units here, and updates after movement and detach", () => {
    const game = setup(
      {
        hand: ["sfd-011-221"],
        board: [
          { cardId: requiem },
          { cardId: unit, location: "battlefield:0" },
          { cardId: mech, location: "battlefield:0" },
          { cardId: "ogn-044-298" },
        ],
      },
      { board: [{ cardId: unit }] },
    );
    const holder = game.id("p1", unit, "board"),
      ally = game.id("p1", mech),
      gear = game.id("p1", requiem);
    equip(game, gear, holder);
    expect([holder, ally].map((id) => count(game, id))).toEqual([1, 1]);
    expect(count(game, game.id("p1", "ogn-044-298"))).toBe(0);
    expect(count(game, game.id("p2", unit, "board"))).toBe(0);
    game.playerOne.move([ally], "battlefield:1");
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    expect(count(game, ally)).toBe(0);
    expect(count(game, holder)).toBe(1);
    detach(game, gear, holder);
    expect(count(game, holder)).toBe(0);
  });
  it("the Ganking aura travels with the holder when a group moves together", () => {
    const game = setup({
      board: [
        { cardId: requiem },
        { cardId: unit, location: "battlefield:0" },
        { cardId: mech, location: "battlefield:0" },
      ],
    });
    const holder = game.id("p1", unit, "board"),
      ally = game.id("p1", mech);
    equip(game, game.id("p1", requiem), holder);
    game.playerOne.move([holder, ally], "battlefield:1");
    expect([holder, ally].map((id) => game.card(id).location)).toEqual([
      "battlefield:1",
      "battlefield:1",
    ]);
    expect([holder, ally].map((id) => count(game, id))).toEqual([1, 1]);
  });
});
describe("Forgefire Cape's appended combat trigger", () => {
  it.each(["attack", "defend"])(
    "deals 2 to all enemies here on %s without choosing targets",
    (role) => {
      const game = setup(
        {
          board: [
            { cardId: cape },
            { cardId: unit, location: role === "defend" ? "battlefield:0" : "p1:base" },
          ],
        },
        {
          board: [
            { cardId: mech, location: role === "attack" ? "battlefield:0" : "p2:base" },
            { cardId: "ogn-013-298", location: role === "attack" ? "battlefield:0" : "p2:base" },
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      );
      const holder = game.id("p1", unit, "board"),
        enemies = [game.id("p2", mech), game.id("p2", "ogn-013-298")];
      equip(game, game.id("p1", cape), holder);
      if (role === "defend") {
        game.playerOne.endTurn();
        game.settle({ triggerOrder: "listed" });
      }
      game
        .asPlayer(role === "attack" ? "p1" : "p2")
        .move(role === "attack" ? [holder] : enemies, "battlefield:0");
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.chain[0].source.id).toBe(holder);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(enemies[0]).damage).toBe(2);
      expect(game.card(enemies[1]).zone).toBe("trash");
      expect(
        game.state.events
          .filter((e) => e.type === "damage" && enemies.includes(e.card ?? ""))
          .map((e) => e.amount),
      ).toEqual([2, 2]);
      expect(game.card(holder).damage).toBe(0);
      expect(game.card(game.id("p2", unit, "board")).damage).toBe(0);
    },
  );
  it("keeps an already-created trigger after the Cape is detached, and survives JSON continuation", () => {
    const game = setup(
      { hand: ["sfd-011-221"], board: [{ cardId: cape }, { cardId: unit }] },
      { board: [{ cardId: mech, location: "battlefield:0" }] },
    );
    const gear = game.id("p1", cape),
      holder = game.id("p1", unit, "board");
    equip(game, gear, holder);
    game.playerOne.move([holder], "battlefield:0");
    cast(game, "sfd-011-221", [[holder], [gear]]);
    const action = { type: "chooseOption" as const, option: 1 };
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(restored.ok && restored.state).toEqual(game.state);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", mech)).damage).toBe(2);
    expect(triggeredAbilities(game.state, game.card(holder))).toHaveLength(0);
  });
  it("combines Cape damage with Deathcrown's bonus, without turning Unique into an on-board restriction", () => {
    const game = setup(
      { board: [{ cardId: cape }, { cardId: crown }, { cardId: crown }, { cardId: unit }] },
      {
        board: [
          { cardId: mech, location: "battlefield:0" },
          { cardId: mech, location: "battlefield:0" },
        ],
      },
    );
    const holder = game.id("p1", unit, "board");
    for (const gear of [game.id("p1", cape), ...game.ids("p1", crown)]) equip(game, gear, holder);
    game.playerOne.move([holder], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p2", mech, "trash")).toHaveLength(2);
    expect(game.state.events.filter((e) => e.type === "damage").map((e) => e.amount)).toEqual([
      8, 8,
    ]);
  });
});
describe("Deathcrown's controller-wide Bonus Damage", () => {
  it.each([false, true])("only adds damage while attached (attached=%s)", (attached) => {
    const game = setup(
      { hand: ["ogn-133-298"], board: [{ cardId: crown }, { cardId: unit }] },
      {
        board: [
          { cardId: mech, location: "battlefield:0" },
          { cardId: mech, location: "battlefield:1" },
        ],
      },
    );
    if (attached) equip(game, game.id("p1", crown), game.id("p1", unit, "board"));
    cast(game, "ogn-133-298");
    expect(game.ids("p2", mech).map((id) => game.card(id).damage)).toEqual(
      attached ? [4, 4] : [1, 1],
    );
  });
  it("stops increasing damage immediately when detached in response", () => {
    const game = setup(
      { hand: ["ogn-133-298", "sfd-011-221"], board: [{ cardId: crown }, { cardId: unit }] },
      { board: [{ cardId: mech, location: "battlefield:0" }] },
    );
    const gear = game.id("p1", crown),
      holder = game.id("p1", unit, "board");
    equip(game, gear, holder);
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", "ogn-133-298", "hand"));
    detach(game, gear, holder);
    expect(game.card(game.id("p2", mech)).damage).toBe(1);
  });
  it("does not turn a zero-damage instruction into positive damage", () => {
    const game = setup(
      { hand: ["ogn-268-298"], board: [{ cardId: crown }, { cardId: unit }] },
      { board: [{ cardId: mech, location: "battlefield:0" }] },
    );
    equip(game, game.id("p1", crown), game.id("p1", unit, "board"));
    cast(game, "ogn-268-298", [["battlefield:0"]]);
    game.playerOne.payPower(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", mech)).damage).toBe(0);
  });
  it("increases a split-damage pool once and permits its expanded target count", () => {
    const game = setup(
      { board: [{ cardId: crown }, { cardId: "ogn-041-298" }] },
      {
        board: Array.from({ length: 8 }, () => ({
          cardId: mech,
          location: "battlefield:0" as const,
        })),
      },
    );
    const holder = game.id("p1", "ogn-041-298");
    equip(game, game.id("p1", crown), holder);
    game.playerOne.move([holder], "battlefield:0");
    const targets = game.ids("p2", mech);
    game.playerOne.chooseTargets([targets]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "splitDamage", amount: 8 });
    game.playerOne.assignSplitDamage(Object.fromEntries(targets.map((id) => [id, 1])));
    expect(targets.map((id) => game.card(id).damage)).toEqual(Array(8).fill(1));
  });
  it("does not add Bonus Damage to combat damage", () => {
    const game = setup(
      { board: [{ cardId: crown }, { cardId: unit }] },
      { board: [{ cardId: mech, location: "battlefield:0" }] },
    );
    const holder = game.id("p1", unit, "board"),
      enemy = game.id("p2", mech);
    equip(game, game.id("p1", crown), holder);
    game.playerOne.move([holder], "battlefield:0");
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.assignDamage([enemy]);
    game.playerTwo.assignDamage([holder]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "combatDamage", card: enemy, amount: 7 }),
    );
    expect(game.card(enemy).zone).toBe("board");
    expect(game.card(holder).zone).toBe("trash");
    expect(game.card(game.id("p1", crown)).attachedTo).toBeUndefined();
  });
  it("both passive effects follow a stolen holder, without changing the Equipment's controller", () => {
    const game = setup(
      {
        hand: ["ogn-133-298"],
        board: [
          { cardId: crown },
          { cardId: requiem },
          { cardId: unit, location: "battlefield:0" },
          { cardId: mech, location: "battlefield:1" },
        ],
      },
      { hand: ["ogn-203-298", "ogn-133-298"], board: [{ cardId: unit }] },
    );
    const holder = game.id("p1", unit, "board"),
      gears = [game.id("p1", crown), game.id("p1", requiem)];
    for (const gear of gears) equip(game, gear, holder);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    cast(game, "ogn-203-298", [[holder]], "p2");
    expect(game.card(holder)).toMatchObject({ controller: "p2", location: "p2:base" });
    expect(gears.map((id) => game.card(id).controller)).toEqual(["p1", "p1"]);
    expect(count(game, game.id("p2", unit, "board"))).toBe(1);
    expect(count(game, game.id("p1", mech))).toBe(0);
    game.playerTwo.energy(1);
    game.playerTwo.play(game.id("p2", "ogn-133-298", "hand"));
    cast(game, "ogn-133-298");
    expect(game.card(game.id("p1", mech)).damage).toBe(5);
    expect(
      game.state.events
        .filter((e) => e.type === "damage" && e.card === game.id("p1", mech))
        .map((e) => e.amount),
    ).toEqual([1, 4]);
  });
});
