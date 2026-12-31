import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  definition,
  might,
  keyword,
  activatedAbilities,
  applyAction,
  suggestedActions,
  projectGame,
} from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const glasses = "ven-137-166",
  guard = "ogn-219-298",
  hunter = "ven-070-166",
  azir = "sfd-050-221",
  aphelios = "sfd-049-221",
  akshan = "sfd-109-221",
  soldier = "token:sand-soldier",
  angle = "sfd-011-221",
  retreat = "ogn-104-298",
  discipline = "ogn-058-298",
  song = "sfd-059-221",
  mirror = "unl-200-219";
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
    Object.values(runes).flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), { cardId: glasses }, ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || (!s.chain.length && (!s.showdown || s.showdown.combat))) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.act(player, { type: "play", card: game.id(player, cardId, "hand"), targets });
  settle(game);
}
function equip(game: RiftboundTestEngine, host: string, gear = game.id("p1", glasses, "board")) {
  game.energy("p1", 1);
  game.power("p1", runes.order);
  game.act("p1", { type: "activate", card: gear, ability: 0, targets: [[host]] });
  settle(game);
  return gear;
}
function choose(game: RiftboundTestEngine, card: string, player: PlayerId = "p1") {
  expect(game.state.prompt?.type).toBe("cards");
  game.act(player, { type: "chooseCards", cards: [card] });
  settle(game);
}
function detach(game: RiftboundTestEngine, host: string, gear = game.id("p1", glasses, "board")) {
  cast(game, angle, [[host], [gear]]);
  game.act("p1", { type: "chooseOption", option: 1 });
  settle(game);
}
// Official Vendetta FAQ questions 8–10; Core 355.10.c, 369–370, 479.1.
describe("Shady Spectacles attachment copies", () => {
  it("copies printed traits without copying the donor's empowered status, buffs, damage or modifiers", () => {
    const game = setup({
      hand: [discipline],
      board: [{ cardId: guard }, { cardId: hunter, buff: 1, damage: 2 }],
    });
    const host = game.id("p1", guard, "board"),
      donor = game.id("p1", hunter, "board");
    game.energy("p1", 3);
    game.act("p1", { type: "activate", card: donor, ability: game.abilityId(donor, "empower") });
    settle(game);
    cast(game, discipline, [[donor]]);
    expect(game.state.cards[donor].empowermentCount).toBe(1);
    equip(game, host);
    choose(game, donor);
    expect(definition(game.state.cards[host]).id).toBe(hunter);
    expect(game.state.cards[host]).toMatchObject({
      cardId: guard,
      buff: 0,
      damage: 0,
      empowermentCount: 0,
    });
    expect(might(game.state, game.state.cards[host])).toBe(4);
    expect(keyword(game.state, game.state.cards[host], "ganking")).toBe(0);
  });
  it("retains the receiver's empowerment, buff, damage, exhaustion and arithmetic modifiers", () => {
    const game = setup({
      hand: [discipline, angle],
      board: [{ cardId: hunter, ready: false, buff: 1, damage: 1 }, { cardId: guard }],
    });
    const host = game.id("p1", hunter, "board"),
      donor = game.id("p1", guard, "board");
    game.energy("p1", 3);
    game.act("p1", { type: "activate", card: host, ability: game.abilityId(host, "empower") });
    settle(game);
    cast(game, discipline, [[host]]);
    const before = game.state.cards[host];
    equip(game, host);
    choose(game, donor);
    expect(game.state.cards[host]).toMatchObject({
      version: before.version,
      ready: false,
      buff: 1,
      damage: 1,
      empowermentCount: 1,
      modifiers: before.modifiers,
    });
    expect(might(game.state, game.state.cards[host])).toBe(7);
    detach(game, host);
    expect(definition(game.state.cards[host]).id).toBe(hunter);
    expect(game.state.cards[host]).toMatchObject({
      ready: false,
      buff: 1,
      damage: 1,
      empowermentCount: 1,
    });
    expect(keyword(game.state, game.state.cards[host], "ganking")).toBe(1);
  });
  it("chooses another friendly board unit only after attachment and resumes from JSON without a response window", () => {
    const game = setup(
      { hand: [guard], board: [{ cardId: guard }, { cardId: azir, location: "battlefield:0" }] },
      { board: [{ cardId: hunter }] },
    );
    const host = game.id("p1", guard, "board"),
      donor = game.id("p1", azir, "board"),
      gear = equip(game, host);
    expect(game.state.cards[gear].attachedTo?.id).toBe(host);
    expect(definition(game.state.cards[host]).id).toBe(guard);
    expect(game.state.prompt).toMatchObject({
      type: "cards",
      player: "p1",
      reason: "attachmentCopy",
      options: [donor],
    });
    const before = game.state;
    for (const card of [host, game.id("p1", guard, "hand"), game.id("p2", hunter, "board"), gear])
      expect(game.attempt("p1", { type: "chooseCards", cards: [card] })).toMatchObject({
        ok: false,
        state: before,
      });
    expect(game.attempt("p2", { type: "chooseCards", cards: [donor] }).ok).toBe(false);
    expect(game.attempt("p1", { type: "pass" }).ok).toBe(false);
    expect(suggestedActions(before, "p1")).toContainEqual({
      type: "chooseCards",
      cards: [donor],
    });
    const action = { type: "chooseCards" as const, cards: [donor] };
    const restored = applyAction(JSON.parse(JSON.stringify(before)), "p1", action);
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(restored))).toEqual(
      JSON.parse(JSON.stringify({ ok: true, state: game.state })),
    );
    settle(game);
    expect(definition(game.state.cards[host]).id).toBe(azir);
    expect(projectGame(game.state, "p2").cards.find((c) => c.id === host)?.copyLayers).toEqual(
      game.state.cards[host].copyLayers,
    );
  });
  it("attaches without a copy when no other friendly unit exists", () => {
    const game = setup({ board: [{ cardId: guard }] }, { board: [{ cardId: azir }] });
    const host = game.id("p1", guard, "board"),
      gear = equip(game, host);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[gear].attachedTo?.id).toBe(host);
    expect(definition(game.state.cards[host]).id).toBe(guard);
  });
  it("does not let a newly copied Aphelios see the attachment that created the copy", () => {
    const game = setup({ board: [{ cardId: guard }, { cardId: aphelios }, { cardId: song }] });
    const host = game.id("p1", guard, "board"),
      donor = game.id("p1", aphelios, "board");
    equip(game, host);
    choose(game, donor);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    game.energy("p1", 1);
    game.power("p1", runes.calm);
    game.act("p1", {
      type: "activate",
      card: game.id("p1", song, "board"),
      ability: 0,
      targets: [[host]],
    });
    settle(game);
    expect(game.state.prompt?.type).toBe("targets");
    game.act("p1", { type: "chooseTargets", modes: [2], targets: [[host]] });
    settle(game);
    expect(game.state.cards[host].buff).toBe(1);
    expect(game.state.prompt).toBeUndefined();
  });
  it("Akshan's theft ends the old host's copy and chooses from his controller's units without triggering copied Aphelios", () => {
    const game = setup(
      { board: [{ cardId: guard }, { cardId: azir }] },
      { hand: [akshan], board: [{ cardId: aphelios }] },
    );
    const host = game.id("p1", guard, "board"),
      gear = equip(game, host);
    choose(game, game.id("p1", azir, "board"));
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.energy("p2", 4);
    game.power("p2", runes.body, 2);
    const thief = game.id("p2", akshan, "hand");
    game.act("p2", { type: "play", card: thief, payAdditional: true });
    settle(game);
    while (
      game.state.prompt?.type === "targets" &&
      game.state.prompt.trigger.ability.effects.some((e) => e.type === "weaponmaster")
    ) {
      game.act("p2", { type: "chooseTargets", targets: [], payCost: false });
      settle(game);
    }
    game.act("p2", { type: "chooseTargets", targets: [[gear]] });
    settle(game);
    expect(definition(game.state.cards[host]).id).toBe(guard);
    expect(game.state.cards[gear]).toMatchObject({ controller: "p2", attachedTo: { id: thief } });
    expect(game.state.prompt).toMatchObject({
      type: "cards",
      player: "p2",
      options: [game.id("p2", aphelios, "board")],
    });
    choose(game, game.id("p2", aphelios, "board"), "p2");
    expect(definition(game.state.cards[thief]).id).toBe(aphelios);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("reattaching creates a fresh once-per-turn Azir ability on the same Sand Soldier", () => {
    const game = setup({
      hand: [angle],
      board: [{ cardId: soldier, buff: 1 }, { cardId: azir }, { cardId: guard }],
    });
    const host = game.id("p1", soldier, "board"),
      donor = game.id("p1", azir, "board"),
      target = game.id("p1", guard, "board");
    equip(game, host);
    choose(game, donor);
    const version = game.state.cards[host].version,
      first = activatedAbilities(game.state, game.state.cards[host])[0];
    game.power("p1", runes.calm);
    game.act("p1", {
      type: "activate",
      card: host,
      ability: activatedAbilities(game.state, game.state.cards[host])[0].id,
      targets: [[target], []],
    });
    settle(game);
    game.power("p1", runes.calm);
    expect(
      game.attempt("p1", {
        type: "activate",
        card: host,
        ability: activatedAbilities(game.state, game.state.cards[host])[0].id,
        targets: [[target], []],
      }).ok,
    ).toBe(false);
    detach(game, host);
    expect(definition(game.state.cards[host])).toMatchObject({ id: soldier, token: true });
    equip(game, host);
    choose(game, donor);
    expect(activatedAbilities(game.state, game.state.cards[host])[0]).not.toEqual(first);
    game.act("p1", {
      type: "activate",
      card: host,
      ability: activatedAbilities(game.state, game.state.cards[host])[0].id,
      targets: [[target], []],
    });
    settle(game);
    expect(game.state.cards[host]).toMatchObject({ version, buff: 1 });
    expect(definition(game.state.cards[host])).toMatchObject({ id: azir, token: true });
  });
  it("a copied donor leaving the board does not end the snapshot", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: guard }, { cardId: azir }] });
    const host = game.id("p1", guard, "board"),
      donor = game.id("p1", azir, "board");
    equip(game, host);
    choose(game, donor);
    cast(game, retreat, [[donor]]);
    expect(game.state.cards[donor].zone).toBe("hand");
    expect(definition(game.state.cards[host]).id).toBe(azir);
  });
  it("returning the receiving card clears its copy and detaches the Equipment", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: guard }, { cardId: azir }] });
    const host = game.id("p1", guard, "board"),
      gear = equip(game, host);
    choose(game, game.id("p1", azir, "board"));
    cast(game, retreat, [[host]]);
    expect(game.state.cards[host]).toMatchObject({ zone: "hand", cardId: guard });
    expect(definition(game.state.cards[host]).id).toBe(guard);
    expect(game.state.cards[host].copyLayers).toBeUndefined();
    expect(game.state.cards[gear].attachedTo).toBeUndefined();
  });
  it("copying a token does not turn a physical card into a token on departure", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: guard }, { cardId: soldier }] });
    const host = game.id("p1", guard, "board");
    equip(game, host);
    choose(game, game.id("p1", soldier, "board"));
    expect(definition(game.state.cards[host])).toMatchObject({ id: soldier, token: false });
    cast(game, retreat, [[host]]);
    expect(game.state.cards[host].zone).toBe("hand");
    expect(game.state.players.p1.hand).toContain(host);
  });
  it("detaching the newest Equipment restores the earlier copy layer and its spent ability limit", () => {
    const game = setup({
      hand: [angle],
      board: [{ cardId: glasses }, { cardId: guard }, { cardId: azir }, { cardId: hunter }],
    });
    const host = game.id("p1", guard, "board"),
      donor = game.id("p1", azir, "board"),
      [first, second] = game.ids("p1", glasses, "board");
    equip(game, host, first);
    choose(game, donor);
    game.power("p1", runes.calm);
    game.act("p1", {
      type: "activate",
      card: host,
      ability: activatedAbilities(game.state, game.state.cards[host])[0].id,
      targets: [[donor], []],
    });
    settle(game);
    equip(game, host, second);
    choose(game, game.id("p1", hunter, "board"));
    expect(definition(game.state.cards[host]).id).toBe(hunter);
    detach(game, host, second);
    expect(definition(game.state.cards[host]).id).toBe(azir);
    game.power("p1", runes.calm);
    expect(
      game.attempt("p1", {
        type: "activate",
        card: host,
        ability: activatedAbilities(game.state, game.state.cards[host])[0].id,
        targets: [[donor], []],
      }).ok,
    ).toBe(false);
  });
  it("destroying the granting Equipment restores the physical unit's traits", () => {
    const destroy = "ogn-022-298";
    const game = setup({ hand: [destroy], board: [{ cardId: guard }, { cardId: azir }] });
    const host = game.id("p1", guard, "board"),
      gear = equip(game, host);
    choose(game, game.id("p1", azir, "board"));
    cast(game, destroy, []);
    expect(game.state.cards[gear].zone).toBe("trash");
    expect(definition(game.state.cards[host]).id).toBe(guard);
    expect(game.state.cards[host].copyLayers).toEqual([]);
  });
  it("removing an older Equipment copy leaves the newer copy active", () => {
    const game = setup({
      hand: [angle],
      board: [{ cardId: glasses }, { cardId: guard }, { cardId: azir }, { cardId: hunter }],
    });
    const host = game.id("p1", guard, "board"),
      [first, second] = game.ids("p1", glasses, "board");
    equip(game, host, first);
    choose(game, game.id("p1", azir, "board"));
    equip(game, host, second);
    choose(game, game.id("p1", hunter, "board"));
    detach(game, host, first);
    expect(definition(game.state.cards[host]).id).toBe(hunter);
    expect(game.state.cards[host].copyLayers).toHaveLength(1);
    expect(game.state.cards[host].copyLayers?.[0].attachment?.id).toBe(second);
  });
  it("a Sand Soldier copying a card remains a token and is removed when returned", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: soldier }, { cardId: azir }] });
    const host = game.id("p1", soldier, "board"),
      gear = equip(game, host);
    choose(game, game.id("p1", azir, "board"));
    expect(definition(game.state.cards[host]).token).toBe(true);
    cast(game, retreat, [[host]]);
    expect(game.state.cards[host].zone).toBe("removed");
    expect(game.state.players.p1.hand).not.toContain(host);
    expect(game.state.cards[gear].attachedTo).toBeUndefined();
  });
  it.each(["attacker", "defender"] as const)(
    "preserves the %s designation when attached during combat",
    (role) => {
      const game = setup(
        {
          hand: [angle],
          board: [
            { cardId: guard, location: role === "defender" ? "battlefield:0" : "p1:base" },
            { cardId: azir },
          ],
        },
        { board: [{ cardId: guard, location: role === "attacker" ? "battlefield:0" : "p2:base" }] },
      );
      const host = game.id("p1", guard, "board"),
        enemy = game.id("p2", guard, "board"),
        gear = game.id("p1", glasses, "board");
      if (role === "defender") {
        game.act("p1", { type: "endTurn" });
        settle(game);
      }
      game.act(role === "attacker" ? "p1" : "p2", {
        type: "move",
        cards: [role === "attacker" ? host : enemy],
        destination: "battlefield:0",
      });
      const before = game.state.showdown;
      cast(game, angle, [[host], [gear]]);
      game.act("p1", { type: "chooseOption", option: 0 });
      settle(game);
      choose(game, game.id("p1", azir, "board"));
      expect(game.state.showdown).toMatchObject({
        attacker: before?.attacker,
        defender: before?.defender,
        location: "battlefield:0",
      });
      expect(game.state.cards[host].location).toBe("battlefield:0");
      expect(definition(game.state.cards[host]).id).toBe(azir);
    },
  );
  it("a permanent Reflection copy survives the end of a later Equipment copy", () => {
    const game = setup({ hand: [mirror, angle], board: [{ cardId: azir }, { cardId: hunter }] });
    cast(game, mirror, [[game.id("p1", azir, "board")]]);
    const host = game.id("p1", "unl-t06", "board");
    expect(definition(game.state.cards[host]).id).toBe(azir);
    equip(game, host);
    choose(game, game.id("p1", hunter, "board"));
    expect(definition(game.state.cards[host]).id).toBe(hunter);
    expect(keyword(game.state, game.state.cards[host], "temporary")).toBe(1);
    detach(game, host);
    expect(definition(game.state.cards[host]).id).toBe(azir);
    expect(keyword(game.state, game.state.cards[host], "temporary")).toBe(1);
  });
});
