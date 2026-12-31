import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, applyAction } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";

const guard = "ogn-219-298",
  mech = "ogn-088-298",
  recruit = "ogn-271-298";
const spirit = "ogn-145-298",
  phoenix = "ogn-037-298";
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
  fields = ["ogn-297-298", "ogn-297-298"],
) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.act(player, { type: "play", card: game.id(player, id, "hand"), targets });
  game.resolveChain();
}
// Origins FAQ 75–81; Core 323, 418.6, 429 and 468.1.
// https://playriftbound.com/en-us/news/rules-and-releases/riftbound-origins-faq/
// https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf
describe("Origins FAQ: combat healing and damage sources", () => {
  it.each([
    { name: "Garen", id: "ogs-013-024", attacker: false, strength: 5 },
    { name: "Darius", id: "ogn-243-298", attacker: false, strength: 6 },
    { name: "Taric", id: "ogn-074-298", attacker: false, strength: 5 },
    { name: "Farron", id: "ogn-015-298", attacker: true, strength: 5 },
  ])(
    "$name's death in combat does not kill a Recruit that loses its Might bonus",
    ({ id, attacker, strength }) => {
      const auraPlayer = attacker ? "p1" : "p2";
      const opposingPlayer = attacker ? "p2" : "p1";
      const auraBoard = [
        { cardId: id, location: attacker ? ("p1:base" as const) : ("battlefield:0" as const) },
        { cardId: recruit, location: attacker ? ("p1:base" as const) : ("battlefield:0" as const) },
      ];
      // Lee Sin contributes six Might, or seven with a buff, without granting this Recruit an aura.
      const opposition = [
        {
          cardId: "ogn-151-298",
          buff: strength - 5,
          location: attacker ? ("battlefield:0" as const) : ("p1:base" as const),
        },
      ];
      const game = setup(
        { board: attacker ? auraBoard : opposition },
        { board: attacker ? opposition : auraBoard },
      );
      const aura = game.id(auraPlayer, id),
        token = game.id(auraPlayer, recruit);
      const enemy = game.id(opposingPlayer, "ogn-151-298");
      game.act("p1", {
        type: "move",
        cards: attacker ? [aura, token] : [enemy],
        destination: "battlefield:0",
      });
      expect(might(game.state, game.state.cards[token])).toBe(2);
      game.pass();
      game.pass();
      game.act("p1", { type: "assignDamage", order: attacker ? [enemy] : [aura, token] });
      game.act("p2", { type: "assignDamage", order: attacker ? [aura, token] : [enemy] });
      expect(game.state.events).toContainEqual(
        expect.objectContaining({ type: "combatDamage", card: aura, amount: strength }),
      );
      expect(game.state.events).toContainEqual(
        expect.objectContaining({ type: "combatDamage", card: token, amount: 1 }),
      );
      expect(game.state.cards[aura].zone).toBe("trash");
      expect(game.state.cards[token]).toMatchObject({ zone: "board", damage: 0 });
      expect(might(game.state, game.state.cards[token])).toBe(1);
    },
  );
  it("outside combat, losing Garen's aura kills an already damaged Recruit", () => {
    const game = setup({
      hand: ["ogn-229-298"],
      board: [
        { cardId: "ogs-013-024", location: "battlefield:0" },
        { cardId: recruit, damage: 1, location: "battlefield:0" },
      ],
    });
    const token = game.id("p1", recruit);
    cast(game, "ogn-229-298", [[game.id("p1", "ogs-013-024")]]);
    expect(game.state.cards[token].zone).toBe("removed");
  });
  it.each([false, true])(
    "combat healing waits for Armory's replacement payment before an aura leaves (pay=%s)",
    (pay) => {
      const garen = "ogs-013-024",
        armory = "ogn-023-298";
      const game = setup(
        { hand: [guard], board: [{ cardId: garen }, { cardId: recruit }, { cardId: armory }] },
        { board: [{ cardId: "ogn-151-298", location: "battlefield:0" }] },
      );
      const aura = game.id("p1", garen),
        token = game.id("p1", recruit),
        enemy = game.id("p2", "ogn-151-298");
      game.act("p1", {
        type: "activate",
        card: game.id("p1", armory),
        ability: 0,
        targets: [[aura]],
        costs: [[game.id("p1", guard, "hand")]],
      });
      game.resolveChain();
      game.act("p1", { type: "move", cards: [aura, token], destination: "battlefield:0" });
      game.pass();
      game.pass();
      game.act("p1", { type: "assignDamage", order: [enemy] });
      game.act("p2", { type: "assignDamage", order: [aura, token] });
      expect(game.state.prompt).toMatchObject({
        type: "replacementPayment",
        player: "p1",
        unit: aura,
      });
      expect(game.state.cards[token]).toMatchObject({ zone: "board", damage: 1 });
      if (pay) game.power("p1", runes.fury);
      const action = { type: "payDeathReplacement", pay } as const;
      const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
      game.act("p1", action);
      expect(restored).toEqual({ ok: true, state: game.state });
      game.resolveChain();
      expect(game.state.cards[aura].zone).toBe(pay ? "board" : "trash");
      expect(game.state.cards[token]).toMatchObject({
        zone: "board",
        damage: 0,
        location: "battlefield:0",
      });
      expect(might(game.state, game.state.cards[token])).toBe(1);
    },
  );
  it("Kog'Maw deals its Deathknell damage after combat healing and that damage remains after combat", () => {
    const kog = "ogn-190-298";
    const game = setup(
      { hand: ["ogn-024-298"], board: [{ cardId: mech }, { cardId: guard, damage: 2 }] },
      {
        board: [
          { cardId: kog, location: "battlefield:0" },
          { cardId: guard, location: "battlefield:0" },
        ],
      },
    );
    const attacker = game.id("p1", mech),
      remote = game.id("p1", guard, "board");
    game.act("p1", { type: "move", cards: [attacker], destination: "battlefield:0" });
    game.pass();
    game.pass();
    game.act("p1", {
      type: "assignDamage",
      order: [game.id("p2", kog), game.id("p2", guard, "board")],
    });
    game.act("p2", { type: "assignDamage", order: [attacker] });
    expect(game.state.cards[attacker]).toMatchObject({ zone: "board", damage: 0 });
    expect(game.state.cards[remote].damage).toBe(0);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.battlefields[0].contested).toBe("p1");
    game.resolveChain();
    expect(game.state.showdown).toBeUndefined();
    expect(game.state.battlefields[0].contested).toBeUndefined();
    expect(game.state.cards[attacker]).toMatchObject({ zone: "board", damage: 4 });
    expect(game.state.cards[remote].damage).toBe(0);
    cast(game, "ogn-024-298", [[attacker]]);
    expect(game.state.cards[attacker].zone).toBe("trash");
  });
  const damageCases = [
    { name: "Void Seeker", card: "ogn-024-298", amount: 4, prevented: true },
    { name: "Stormbringer", card: "ogn-250-298", amount: 4, prevented: true },
    { name: "Yasuo", card: "ogn-076-298", amount: 6, prevented: true },
    { name: "Challenge", card: "ogn-128-298", amount: 4, prevented: false },
    { name: "Last Breath", card: "ogn-260-298", amount: 4, prevented: false },
    { name: "Snapvine", card: "ogn-149-298", amount: 6, prevented: false },
  ].flatMap((c) => [false, true].map((protectedBySpirit) => ({ ...c, protectedBySpirit })));
  it.each(damageCases)(
    "$name deals the correct damage with Unyielding Spirit=$protectedBySpirit",
    ({ name, card, amount, prevented, protectedBySpirit }) => {
      const game = setup(
        {
          hand: [spirit, ...(name === "Yasuo" ? [] : [card])],
          board: [{ cardId: guard }, ...(name === "Yasuo" ? [{ cardId: card }] : [])],
        },
        { board: [{ cardId: mech, location: "battlefield:0" }] },
      );
      const enemy = game.id("p2", mech),
        ally = game.id("p1", guard, "board");
      if (protectedBySpirit) cast(game, spirit);
      if (name === "Yasuo") {
        game.act("p1", {
          type: "move",
          cards: [game.id("p1", card)],
          destination: "battlefield:0",
        });
        game.act("p1", { type: "chooseTargets", targets: [[enemy]] });
        game.resolveChain();
      } else if (name === "Snapvine") {
        cast(game, card);
        game.act("p1", { type: "chooseTargets", targets: [[enemy]] });
        game.resolveChain();
        expect(game.state.cards[game.id("p1", card)].zone).toBe("trash");
      } else {
        cast(
          game,
          card,
          name === "Stormbringer"
            ? [[ally], ["battlefield:0"]]
            : name === "Void Seeker"
              ? [[enemy]]
              : [[ally], [enemy]],
        );
      }
      expect(game.state.cards[enemy].damage).toBe(protectedBySpirit && prevented ? 0 : amount);
      if (name === "Stormbringer") expect(game.state.cards[ally].location).toBe("battlefield:0");
      if (name === "Challenge") expect(game.state.cards[ally].zone).toBe("trash");
      if (name === "Last Breath") expect(game.state.cards[ally].ready).toBe(true);
    },
  );
  it.each(["p1", "p2"] as const)(
    "Void Gate's bonus applies only to each local victim of a global spell (controller=%s)",
    (controller) => {
      const victims = [
        { cardId: mech, location: "battlefield:0" as const },
        { cardId: mech, location: "battlefield:1" as const },
        { cardId: mech },
      ];
      const game = setup(
        { hand: ["ogn-133-298"], board: controller === "p1" ? victims : [] },
        { board: controller === "p2" ? victims : [] },
        ["ogn-296-298", "ogn-297-298"],
      );
      const ids = game.ids(controller, mech, "board");
      cast(game, "ogn-133-298");
      expect(ids.map((id) => game.state.cards[id].damage)).toEqual([2, 1, 0]);
    },
  );
  it.each([false, true])(
    "Cull grants Phoenix a spell-kill trigger only for its controller's own sacrifice (own unit=%s)",
    (ownUnit) => {
      const game = setup(
        { hand: ["ogn-209-298"], trash: [phoenix], board: ownUnit ? [{ cardId: guard }] : [] },
        {
          trash: [phoenix],
          board: [{ cardId: guard }],
        },
      );
      cast(game, "ogn-209-298");
      if (ownUnit) game.act("p1", { type: "chooseCards", cards: [game.id("p1", guard, "board")] });
      expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p2" });
      const enemy = game.id("p2", guard, "board");
      game.act("p2", { type: "chooseCards", cards: [enemy] });
      expect(game.state.cards[enemy].zone).toBe("trash");
      expect(game.state.events).toContainEqual(
        expect.objectContaining({ type: "killed", card: enemy, actor: "p2" }),
      );
      if (ownUnit) {
        expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
        game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
      }
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.chain).toHaveLength(0);
      for (const player of ["p1", "p2"] as const)
        expect(game.state.cards[game.id(player, phoenix)].zone).toBe("trash");
    },
  );
  it("Charm removing Trifarian War Camp's Might bonus does not earn spell-kill credit", () => {
    const charm = "ogn-043-298";
    const game = setup(
      { hand: [charm], trash: [phoenix] },
      {
        board: [{ cardId: guard, location: "battlefield:0", damage: 4 }],
        trash: [phoenix],
      },
      ["ogn-294-298", "ogn-297-298"],
    );
    const unit = game.id("p2", guard, "board");
    expect(might(game.state, game.state.cards[unit])).toBe(5);
    fund(game, charm);
    game.act("p1", {
      type: "play",
      card: game.id("p1", charm),
      targets: [[unit]],
      destinations: ["p2:base"],
    });
    game.resolveChain();
    expect(game.state.cards[unit].zone).toBe("trash");
    expect(
      game.state.events.find((e) => e.type === "killed" && e.card === unit)?.actor,
    ).toBeUndefined();
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("Rebuke removing Lee Sin's aura does not earn credit for the damaged unit's death", () => {
    const game = setup(
      { hand: ["ogn-172-298"], trash: [phoenix] },
      {
        trash: [phoenix],
        board: [
          { cardId: "ogn-151-298", location: "battlefield:0" },
          { cardId: guard, location: "battlefield:0", buff: 1, damage: 5 },
        ],
      },
    );
    const unit = game.id("p2", guard, "board"),
      lee = game.id("p2", "ogn-151-298");
    expect(might(game.state, game.state.cards[unit])).toBe(7);
    cast(game, "ogn-172-298", [[lee]]);
    expect(game.state.cards[lee].zone).toBe("hand");
    expect(game.state.cards[unit].zone).toBe("trash");
    expect(
      game.state.events.find((e) => e.type === "killed" && e.card === unit)?.actor,
    ).toBeUndefined();
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it.each(["ogn-024-298", "ogn-213-298"])(
    "Phoenix observes a unit killed by spell %s during resolution or its immediate cleanup",
    (spell) => {
      const game = setup(
        { hand: [spell], trash: [phoenix] },
        { board: [{ cardId: guard, location: "battlefield:0" }] },
      );
      const victim = game.id("p2", guard, "board"),
        source = game.id("p1", spell);
      cast(game, spell, [[victim]]);
      expect(game.state.cards[victim].zone).toBe("trash");
      expect(game.state.events).toContainEqual(
        expect.objectContaining({ type: "killed", card: victim, actor: "p1", source, spell: true }),
      );
      expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
      game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.chain).toHaveLength(0);
    },
  );
  it("Phoenix can return after Hidden Blade kills it and draws two for its controller", () => {
    const game = setup({
      hand: ["ogn-213-298"],
      board: [{ cardId: phoenix, location: "battlefield:0" }],
    });
    const unit = game.id("p1", phoenix),
      version = game.state.cards[unit].version;
    cast(game, "ogn-213-298", [[unit]]);
    expect(game.state.cards[unit].zone).toBe("trash");
    expect(game.state.players.p1.hand).toHaveLength(2);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    game.energy("p1", 1);
    game.power("p1", runes.fury);
    game.act("p1", { type: "chooseTargets", targets: [] });
    expect(game.state.cards[unit].zone).toBe("trash");
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    game.act("p1", { type: "play", card: unit, location: "p1:base" });
    expect(game.state.cards[unit]).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.state.cards[unit].version).toBeGreaterThan(version);
    expect(game.state.players.p1.energy).toBe(0);
  });
});
