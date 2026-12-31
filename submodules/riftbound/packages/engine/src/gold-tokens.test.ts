import { testRunes as runes, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-278-298", "ogn-280-298"];

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function equip(game: RiftboundTestEngine, cardId: string, unit: string) {
  const cost = getGameplayCard(cardId).behavior!.activated![0].cost!;
  game.playerOne.energy(cost.energy);
  game.playerOne.power(runes[cost.domains[0]], cost.power);
  game.playerOne.activate(game.id("p1", cardId), 0, { targets: [[unit]] });
  game.settle({ triggerOrder: "listed" });
}
function gold(game: RiftboundTestEngine, amount: number, player: PlayerId = "p1") {
  const ids = game.ids(player, "sfd-t03", "board");
  expect(ids).toHaveLength(amount);
  for (const id of ids)
    expect(game.card(id)).toMatchObject({
      ready: false,
      location: `${player}:base`,
      controller: player,
      owner: player,
    });
  return ids;
}

describe("Gold gear tokens and their producers", () => {
  it("Trove Golem plays four distinct exhausted Gold tokens", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-174-221"], board: runeBoard(12) } },
      fields,
    );
    play(game, "sfd-174-221");
    const ids = gold(game, 4);
    expect(new Set(ids).size).toBe(4);
    for (const id of ids)
      expect(game.state.events).toContainEqual(
        expect.objectContaining({ type: "played", card: id, location: "p1:base" }),
      );
    expect(
      game.attempt("p1", { type: "activate", card: ids[0], ability: 0, costs: [[ids[0]]] }),
    ).toMatchObject({ ok: false, state: game.state });
  });

  it("Gold readies in its controller's ready step and is killed as an immediate Add cost", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-174-221"], board: runeBoard(12) } },
      fields,
    );
    play(game, "sfd-174-221");
    const [token] = gold(game, 4);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(token).ready).toBe(false);
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(token).ready).toBe(true);
    const chain = game.state.chain,
      priority = game.state.priority;
    game.playerOne.activate(token, 0, { costs: [[token]] });
    expect(game.card(token).zone).toBe("removed");
    expect(game.playerOne.state.trash).not.toContain(token);
    expect(game.playerOne.state.power.universal).toBe(1);
    expect(game.state.chain).toEqual(chain);
    expect(game.state.priority).toBe(priority);
    game.playerOne.expectFailure({ type: "activate", card: token, ability: 0, costs: [[token]] });
  });

  it("Gold's universal Power pays a domain-specific spell cost", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-108-298"],
          board: [
            ...runeBoard(12),
            { cardId: "sfd-t03" },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-088-298" },
          ],
        },
      },
      fields,
    );
    const token = game.id("p1", "sfd-t03");
    game.playerOne.energy(2);
    game.playerOne.activate(token, 0, { costs: [[token]] });
    game.playerOne.play(game.id("p1", "ogn-108-298"), {
      targets: [[game.id("p1", "ogn-219-298", "board")], [game.id("p1", "ogn-088-298")]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.power.universal).toBe(0);
    expect(game.card(token).zone).toBe("removed");
  });

  it("Gold may add resources while another spell is on the chain without adding another chain item", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-095-298"],
          board: [...runeBoard(12), { cardId: "sfd-t03" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    fund(game, "ogn-095-298");
    game.playerOne.play(game.id("p1", "ogn-095-298"), {
      targets: [[game.id("p1", "ogn-219-298", "board")]],
    });
    const ids = game.state.chain.map((item) => item.id),
      token = game.id("p1", "sfd-t03");
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "activate", card: token, ability: 0, costs: [[token]] }),
    );
    game.playerOne.activate(token, 0, { costs: [[token]] });
    expect(game.state.chain.map((item) => item.id)).toEqual(ids);
    expect(game.playerOne.state.power.universal).toBe(1);
  });

  it("World Atlas and Eminent Benefactor produce four exhausted Gold after the hold step", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            ...runeBoard(12),
            { cardId: "sfd-086-221" },
            { cardId: "sfd-152-221", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    equip(game, "sfd-086-221", game.id("p1", "sfd-152-221"));
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    gold(game, 4);
  });

  it("Cull and Plundering Poro each produce a Gold when their unit conquers", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [...runeBoard(12), { cardId: "sfd-134-221" }, { cardId: "sfd-069-221" }] } },
      fields,
    );
    const unit = game.id("p1", "sfd-069-221");
    equip(game, "sfd-134-221", unit);
    game.playerOne.move([unit], "battlefield:0");
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    gold(game, 2);
  });

  it("Treasure Hunter produces Gold at base even when the triggering move reaches a battlefield", () => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "sfd-130-221" }] } }, fields);
    game.playerOne.move([game.id("p1", "sfd-130-221")], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    gold(game, 1);
  });

  it("Honest Broker's Deathknell produces Gold rather than a token in its former battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-229-298"],
          board: [...runeBoard(12), { cardId: "sfd-155-221", location: "battlefield:0" }],
        },
      },
      fields,
    );
    play(game, "ogn-229-298", [[game.id("p1", "sfd-155-221")]]);
    gold(game, 1);
  });

  it("Wages of Pain deals damage and plays exhausted Gold without consuming a next-unit readiness effect", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-129-298", "sfd-070-221", "ogn-219-298"],
          board: [...runeBoard(12), { cardId: "sfd-121-221" }],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    play(game, "ogn-129-298");
    const enemy = game.id("p2", "ogn-088-298");
    play(game, "sfd-070-221", [[enemy]]);
    expect(game.card(enemy).damage).toBe(3);
    gold(game, 1); // Broker ignores ordinary hand plays.
    expect(game.playerOne.state.enterReady).toBe(true);
    const unit = game.id("p1", "ogn-219-298", "hand");
    play(game, "ogn-219-298");
    expect(game.card(unit).ready).toBe(true);
  });

  it("Hidden Wages of Pain and Black Market Broker create Gold directly at base, not at the Hidden battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-070-221"],
          board: [
            ...runeBoard(12),
            { cardId: "sfd-121-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298" }] },
      },
      fields,
    );
    const spell = game.id("p1", "sfd-070-221"),
      enemy = game.id("p2", "ogn-088-298");
    game.playerOne.power(runes.fury);
    game.playerOne.hide(spell, "battlefield:0");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.move([enemy], "battlefield:0");
    game.pass();
    game.playerOne.play(spell, { targets: [[enemy]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy).damage).toBe(3);
    const tokens = gold(game, 2);
    for (const token of tokens) {
      expect(game.state.events).toContainEqual(
        expect.objectContaining({ type: "played", card: token, location: "p1:base" }),
      );
      expect(game.state.events.some((e) => e.type === "recalled" && e.card === token)).toBe(false);
    }
  });

  it("Chemtech Cask does not trigger on its controller's turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-095-298"],
          board: [...runeBoard(12), { cardId: "sfd-063-221" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    play(game, "ogn-095-298", [[game.id("p1", "ogn-219-298", "board")]]);
    gold(game, 0);
    expect(game.state.prompt).toBeUndefined();
  });

  it("Chemtech Cask can decline one opponent-turn spell, then exhaust to pay for the next", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-095-298", "ogn-095-298"],
          board: [
            ...runeBoard(12),
            { cardId: "sfd-063-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298" }] },
      },
      fields,
    );
    const cask = game.id("p1", "sfd-063-221"),
      enemy = game.id("p2", "ogn-088-298");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.move([enemy], "battlefield:0");
    game.pass();
    play(game, "ogn-095-298", [[enemy]]);
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(cask).ready).toBe(true);
    gold(game, 0);
    if (game.state.priority !== "p1") game.pass();
    play(game, "ogn-095-298", [[enemy]]);
    game.playerOne.chooseTargets([], { payCost: true });
    expect(game.card(cask).ready).toBe(false);
    game.settle({ triggerOrder: "listed" });
    gold(game, 1);
  });

  it("Gold pays an in-instruction death replacement and replays its sacrifice exactly once", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-044-298", "ogn-229-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-023-298" },
            { cardId: "sfd-t03" },
            { cardId: "ogn-219-298" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      token = game.id("p1", "sfd-t03");
    game.playerOne.activate(game.id("p1", "ogn-023-298"), 0, {
      targets: [[unit]],
      costs: [[game.id("p1", "ogn-044-298", "hand")]],
    });
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-229-298", [[unit]]);
    expect(game.state.prompt?.type).toBe("replacementPayment");
    game.playerOne.activate(token, 0, { costs: [[token]] });
    expect(game.state.prompt?.type).toBe("replacementPayment");
    expect(game.card(token).zone).toBe("removed");
    const action = { type: "payDeathReplacement" as const, pay: true };
    const resumed = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit)).toMatchObject({
      zone: "board",
      ready: false,
      location: "p1:base",
    });
    expect(game.state.events.filter((e) => e.type === "killed" && e.card === token)).toHaveLength(
      1,
    );
    expect(game.playerOne.state.power.universal).toBe(0);
  });
});
