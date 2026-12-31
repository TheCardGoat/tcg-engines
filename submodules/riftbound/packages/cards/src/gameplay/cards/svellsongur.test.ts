import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  activatedAbilities,
  applyAction,
  keyword,
  projectGame,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const song = "sfd-059-221",
  aphelios = "sfd-049-221",
  unit = "ogn-219-298",
  angle = "sfd-011-221",
  retreat = "ogn-104-298";
const runes = testRunes;
function setup(cardId = unit, p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(8);
  return new RiftboundTestEngine(
    {
      p1: {
        runeDeck: [runes.calm, runes.mind, runes.body],
        ...p1,
        board: [
          ...resources(),
          { cardId },
          ...Array.from({ length: 3 }, () => ({ cardId: song })),
          ...(p1.board ?? []),
        ],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function equip(game: RiftboundTestEngine, target: string, equipment?: string) {
  const card = equipment ?? game.ids("p1", song, "board").find((id) => !game.card(id).attachedTo)!;
  game.playerOne.energy(1);
  game.playerOne.power(runes.calm);
  game.playerOne.activate(card, 0, { targets: [[target]] });
  game.settle({ triggerOrder: "listed" });
  return card;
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
function detach(game: RiftboundTestEngine, target: string, equipment: string) {
  cast(game, angle, [[target], [equipment]]);
  game.playerOne.chooseOption(1);
  game.settle({ triggerOrder: "listed" });
}
function choose(game: RiftboundTestEngine, mode: number, targets: string[][] = []) {
  game.playerOne.chooseTargets(targets, { modes: [mode] });
  game.settle({ triggerOrder: "listed" });
}
describe("Svellsongur's printed-text copies", () => {
  it("pays the printed Equip cost, preserves Might, and stores a serializable printed-text snapshot", () => {
    const game = setup(),
      target = game.id("p1", unit, "board"),
      before = game.might(target);
    const gear = equip(game, target);
    expect(game.might(target)).toBe(before);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.calm).toBe(0);
    expect(game.card(gear).copiedText?.cardId).toBe(unit);
    expect(activatedAbilities(game.state, game.card(gear))).toEqual([]);
    expect(projectGame(game.state, "p2").cards.find((c) => c.id === gear)?.copiedText?.cardId).toBe(
      unit,
    );
  });
  it("copies printed keywords, but not temporary grants or another Equipment's Effect Text", () => {
    const host = "ogn-015-298",
      blade = "sfd-009-221",
      cleave = "sfd-003-221";
    const game = setup(host, { hand: [cleave], board: [{ cardId: blade }] }),
      target = game.id("p1", host, "board");
    cast(game, cleave, [[target]]);
    game.playerOne.power(runes.fury);
    game.playerOne.activate(game.id("p1", blade), 0, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    const before = keyword(game.state, game.card(target), "assault");
    equip(game, target);
    expect(keyword(game.state, game.card(target), "assault")).toBe(
      before + (getGameplayCard(host).behavior?.keywords?.assault ?? 0),
    );
  });
  it("three copies append three additional printed instances instead of copying each other", () => {
    const host = "ogn-087-298",
      game = setup(host),
      target = game.id("p1", host, "board");
    for (let i = 0; i < 3; i++) equip(game, target);
    expect(keyword(game.state, game.card(target), "tank")).toBe(4);
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(0);
  });
  it("does not retroactively trigger the copied Aphelios text on its own attachment", () => {
    const game = setup(aphelios),
      target = game.id("p1", aphelios, "board");
    equip(game, target);
    expect(game.state.triggers).toHaveLength(1);
    choose(game, 1);
    expect(game.state.prompt).toBeUndefined();
    equip(game, target);
    expect(game.state.triggers).toHaveLength(2);
    // Native mode 1 was used, but the existing copied instance has its own restriction.
    choose(game, 2, [[target]]);
    choose(game, 1);
    expect(game.state.chosenTriggerModes?.map((entry) => entry.modes[0])).toEqual([1, 2, 1]);
  });
  it("detaching and reattaching creates a fresh copied ability without resetting the native one", () => {
    const game = setup(aphelios, { hand: [angle], board: [{ cardId: "sfd-095-221" }] }),
      target = game.id("p1", aphelios, "board");
    const gear = equip(game, target);
    choose(game, 1);
    const old = game.card(gear).copiedText!.instance;
    detach(game, target, gear);
    expect(game.card(gear).copiedText).toBeUndefined();
    equip(game, target, gear);
    game.playerOne.expectFailure({ type: "chooseTargets", modes: [1], targets: [] });
    choose(game, 2, [[target]]);
    expect(game.card(gear).copiedText!.instance).not.toBe(old);
    game.playerOne.power(runes.body);
    game.playerOne.activate(game.id("p1", "sfd-095-221"), 0, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    choose(game, 0, [game.ids("p1", runes.fury, "board").slice(0, 2)]);
    choose(game, 1);
  });
  it("copies separate once-per-turn activated abilities with fresh identities on reattachment", () => {
    const host = "sfd-050-221",
      game = setup(host, {
        hand: [angle],
        board: [{ cardId: unit, location: "battlefield:0" }, { cardId: "sfd-095-221" }],
      }),
      target = game.id("p1", host, "board"),
      ally = game.id("p1", unit, "board"),
      blade = game.id("p1", "sfd-095-221");
    game.playerOne.power(runes.body);
    game.playerOne.activate(blade, 0, { targets: [[ally]] });
    game.settle({ triggerOrder: "listed" });
    const gear = equip(game, target);
    const copied = activatedAbilities(game.state, game.card(target)).find(
      (a) => typeof a.id === "string",
    )!;
    game.playerOne.power(runes.calm);
    game.playerOne.activate(target, copied.id, { targets: [[ally], [blade]] });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseOption(1);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({
      type: "activate",
      card: target,
      ability: copied.id,
      targets: [[ally], [blade]],
    });
    detach(game, target, gear);
    equip(game, target, gear);
    const refreshed = activatedAbilities(game.state, game.card(target)).find(
      (a) => typeof a.id === "string",
    )!;
    expect(refreshed.id).not.toBe(copied.id);
    game.playerOne.power(runes.calm);
    game.playerOne.activate(target, refreshed.id, { targets: [[ally], [blade]] });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseOption(1);
    game.settle({ triggerOrder: "listed" });
  });
  it("retains copied Deathknells through the host's departure", () => {
    const host = "ogn-096-298",
      game = setup(host, { hand: ["ogn-229-298"] }),
      target = game.id("p1", host, "board");
    const gear = equip(game, target);
    cast(game, "ogn-229-298", [[target]]);
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(2);
    expect(game.card(gear)).toMatchObject({
      zone: "board",
      attachedTo: undefined,
      copiedText: undefined,
    });
  });
  it("removes copied keywords when the source Equipment returns to hand", () => {
    const host = "ogn-087-298",
      game = setup(host, { hand: ["sfd-135-221"] }),
      target = game.id("p1", host, "board"),
      gear = equip(game, target);
    cast(game, "sfd-135-221", [[gear]]);
    expect(keyword(game.state, game.card(target), "tank")).toBe(1);
    expect(game.card(gear).copiedText).toBeUndefined();
  });
  it("duplicates a numeric self Might passive without duplicating base Might", () => {
    const host = "ogn-028-298",
      game = setup(host, { points: 3 }),
      target = game.id("p1", host, "board");
    equip(game, target);
    expect(game.might(target)).toBe(getGameplayCard(host).might! + 6);
  });
  it("duplicates friendly-unit Might auras", () => {
    const host = "ogn-243-298",
      game = setup(host, { board: [{ cardId: unit }] }),
      target = game.id("p1", host, "board"),
      ally = game.id("p1", unit, "board");
    equip(game, target);
    expect(game.might(ally)).toBe(6);
    expect(game.might(target)).toBe(getGameplayCard(host).might);
  });
  it("duplicates tagged Might bonuses on the source and other matching units", () => {
    const host = "sfd-089-221",
      game = setup(host, { board: [{ cardId: "ogn-088-298" }] }),
      target = game.id("p1", host, "board"),
      ally = game.id("p1", "ogn-088-298", "board");
    equip(game, target);
    expect(game.might(target)).toBe(getGameplayCard(host).might! + 2);
    expect(game.might(ally)).toBe(10);
  });
  it("duplicates Assault auras without copying attached Equipment's other aura grants", () => {
    const host = "ogn-015-298",
      game = setup(host, { board: [{ cardId: unit }] }),
      target = game.id("p1", host, "board"),
      ally = game.id("p1", unit, "board");
    equip(game, target);
    expect(keyword(game.state, game.card(ally), "assault")).toBe(2);
  });
  it("applies both copies of an Equipment Might doubling passive", () => {
    const host = "sfd-068-221",
      game = setup(host, { board: [{ cardId: "sfd-095-221" }] }),
      target = game.id("p1", host, "board");
    equip(game, target);
    game.playerOne.power(runes.body);
    game.playerOne.activate(game.id("p1", "sfd-095-221"), 0, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(target)).toBe(getGameplayCard(host).might! + 8);
  });
  it("duplicates Karthus's extra Deathknell passive", () => {
    const host = "ogn-236-298",
      game = setup(host, { board: [{ cardId: "ogn-096-298" }], hand: ["ogn-229-298"] }),
      target = game.id("p1", host, "board");
    equip(game, target);
    cast(game, "ogn-229-298", [[game.id("p1", "ogn-096-298", "board")]]);
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(3);
  });
  it("keeps copied Soraka replacements distinct without applying a replaced death twice", () => {
    const host = "sfd-173-221",
      game = setup(host, { board: [{ cardId: "ogn-044-298" }], hand: ["ogn-229-298"] }),
      target = game.id("p1", host, "board"),
      ally = game.id("p1", "ogn-044-298", "board");
    equip(game, target);
    cast(game, "ogn-229-298", [[ally]]);
    const prompt = game.state.prompt;
    expect(prompt?.type).toBe("deathReplacement");
    if (prompt?.type !== "deathReplacement") return;
    expect(prompt.options).toHaveLength(2);
    game.playerOne.chooseDeathReplacement(ally, prompt.options[1].id);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(ally)).toMatchObject({ zone: "board", ready: false });
  });
  it("copies ability grants in timestamp order", () => {
    const host = "ogn-111-298",
      game = setup(host, { board: [{ cardId: "ogn-113-298" }] }),
      target = game.id("p1", host, "board");
    expect(activatedAbilities(game.state, game.card(target))).toHaveLength(1);
    equip(game, target);
    const abilities = activatedAbilities(game.state, game.card(target));
    expect(abilities).toHaveLength(3);
    expect(new Set(abilities.map((a) => a.id)).size).toBe(3);
  });
  it("does not copy a buff, current Might, or turn-long stat modifier", () => {
    const game = setup(unit, { hand: ["ogn-058-298"], board: [{ cardId: unit, buff: 1 }] }),
      target = game.ids("p1", unit, "board")[1];
    cast(game, "ogn-058-298", [[target]]);
    const before = game.might(target);
    equip(game, target);
    expect(game.might(target)).toBe(before);
  });
  it("duplicates chosen-target discounts once per text instance", () => {
    const host = "sfd-141-221",
      spell = "sfd-080-221",
      game = setup(host, { hand: [spell] }),
      target = game.id("p1", host, "board");
    equip(game, target);
    game.playerOne.play(game.id("p1", spell, "hand"), { targets: [[target]], discountPower: 1 });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).damage).toBe(1);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("duplicates optional-cost discounts without discounting a spell's base cost", () => {
    const host = "sfd-149-221",
      spell = "sfd-080-221",
      game = setup(host, { hand: [spell] }),
      target = game.id("p1", host, "board");
    equip(game, target);
    game.playerOne.energy(1);
    game.playerOne.power(runes.mind);
    game.playerOne.play(game.id("p1", spell, "hand"), {
      targets: [[], []],
      repeat: [0],
      optionalCostPower: [1],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.mind).toBe(0);
  });
  it("duplicates Vex's combat cost changes", () => {
    const host = "sfd-146-221",
      spell = "ogn-024-298",
      game = setup(
        host,
        { hand: [spell] },
        { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      ),
      target = game.id("p1", host, "board"),
      enemy = game.id("p2", "ogn-088-298", "board");
    equip(game, target);
    game.playerOne.move([target], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", spell, "hand"), { targets: [[enemy]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy).damage).toBe(4);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("runs each copied pre-reveal replacement before revealing the original batch", () => {
    const host = "sfd-018-221",
      spell = "sfd-188-221",
      game = setup(host, { hand: [spell], deck: [unit, unit, unit] }),
      target = game.id("p1", host, "board");
    equip(game, target);
    cast(game, spell);
    for (let i = 0; i < 2; i++) {
      expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict" });
      expect(game.state.events.filter((e) => e.type === "revealed")).toHaveLength(0);
      game.playerOne.chooseCards([]);
      game.settle({ triggerOrder: "listed" });
    }
    expect(game.state.events.filter((e) => e.type === "lookedAtDeck")).toHaveLength(2);
    expect(game.state.events.filter((e) => e.type === "revealed")).toHaveLength(2);
    expect(game.state.prompt?.type).toBe("inspectDeck");
    game.playerOne.chooseCards([]);
    game.settle({ triggerOrder: "listed" });
  });
  it("replaces the copied text when the Equipment attaches to a different host", () => {
    const host = "ogn-087-298",
      game = setup(host, { hand: [angle, angle], board: [{ cardId: "ogn-096-298" }] }),
      target = game.id("p1", host, "board"),
      next = game.id("p1", "ogn-096-298", "board"),
      gear = equip(game, target);
    detach(game, target, gear);
    equip(game, next, gear);
    expect(game.card(gear).copiedText?.cardId).toBe("ogn-096-298");
    expect(keyword(game.state, game.card(target), "tank")).toBe(1);
    expect(keyword(game.state, game.card(next), "tank")).toBe(0);
  });
  it("serialized copies preserve independent ability IDs and legal actions", () => {
    const host = "sfd-088-221",
      game = setup(host, { board: [{ cardId: host, location: "battlefield:0" }] }),
      target = game.ids("p1", host, "board")[1];
    equip(game, target);
    const before = activatedAbilities(game.state, game.card(target)),
      state = JSON.parse(JSON.stringify(game.state));
    expect(activatedAbilities(state, state.cards[target])).toEqual(before);
    const copied = before.find((a) => typeof a.id === "string" && !a.ability.exhaust)!;
    game.playerOne.energy(1);
    game.playerOne.power(runes.mind);
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", {
      type: "activate",
      card: target,
      ability: copied.id,
    });
    expect(result.ok).toBe(true);
  });
});
