import { testRunes as runes, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, tags, keyword } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-278-298", "ogn-280-298"];
const plate = "sfd-073-221";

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
function equip(game: RiftboundTestEngine, gear: string, unit: string) {
  game.playerOne.power(runes.mind);
  game.playerOne.activate(gear, 0, { targets: [[unit]] });
  game.settle({ triggerOrder: "listed" });
}
function detach(game: RiftboundTestEngine, gear: string, unit: string) {
  play(game, "sfd-011-221", [[unit], [gear]]);
  game.playerOne.chooseOption(1);
  game.settle({ triggerOrder: "listed" });
}
function keepPrediction(game: RiftboundTestEngine) {
  expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict" });
  game.playerOne.chooseCards([]);
  game.settle({ triggerOrder: "listed" });
}

describe("effective Mech tags and tagged keyword grants", () => {
  it("Hexplate appends Mech without erasing printed tags or adding it to the gear itself", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-011-221", "sfd-011-221"],
          board: [
            ...runeBoard(12),
            { cardId: plate },
            { cardId: plate },
            { cardId: "ogn-219-298" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      [first, second] = game.ids("p1", plate),
      printed = getGameplayCard("ogn-219-298").tags;
    equip(game, first, unit);
    equip(game, second, unit);
    expect(tags(game.state, game.card(unit))).toEqual([...printed, "Mech"]);
    expect(tags(game.state, game.card(first))).toEqual(["Equipment"]);
    detach(game, first, unit);
    expect(tags(game.state, game.card(unit))).toContain("Mech");
    detach(game, second, unit);
    expect(tags(game.state, game.card(unit))).toEqual(printed);
  });

  it("Bubble Bot readies a Hexplate bearer and rejects itself and unmodified non-Mechs", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-062-221"],
          board: [
            ...runeBoard(12),
            { cardId: plate },
            { cardId: "ogn-219-298", ready: false },
            { cardId: "ogn-096-298", ready: false },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      bot = game.id("p1", "sfd-062-221"),
      gear = game.id("p1", plate);
    equip(game, gear, unit);
    play(game, "sfd-062-221");
    for (const invalid of [bot, game.id("p1", "ogn-096-298")])
      expect(game.attempt("p1", { type: "chooseTargets", targets: [[invalid]] })).toMatchObject({
        ok: false,
        state: game.state,
      });
    game.playerOne.chooseTargets([[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).ready).toBe(true);
    expect(game.card(bot).ready).toBe(false);
  });

  it("Bubble Bot's target becomes invalid when Hexplate detaches in response", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-062-221", "sfd-011-221"],
          board: [...runeBoard(12), { cardId: plate }, { cardId: "ogn-219-298", ready: false }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", plate);
    equip(game, gear, unit);
    play(game, "sfd-062-221");
    game.playerOne.chooseTargets([[unit]]);
    detach(game, gear, unit);
    expect(game.card(unit).ready).toBe(false);
    expect(tags(game.state, game.card(unit))).not.toContain("Mech");
  });

  it("Forecaster grants itself Vision and gives an entering Mech a separate predict trigger", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-065-221", "sfd-062-221"], board: runeBoard(12) } },
      fields,
    );
    play(game, "sfd-065-221");
    keepPrediction(game);
    play(game, "sfd-062-221");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[game.id("p1", "sfd-065-221")]]);
    game.settle({ triggerOrder: "listed" });
    keepPrediction(game);
    expect(game.card(game.id("p1", "sfd-065-221")).ready).toBe(true);
    expect(game.state.chain).toHaveLength(0);
  });

  it("two Forecasters supply two independent Vision triggers", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-065-221"], board: [...runeBoard(12), { cardId: "sfd-065-221" }] } },
      fields,
    );
    play(game, "sfd-065-221");
    keepPrediction(game);
    keepPrediction(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });

  it("gaining the Mech tag after entry does not retroactively trigger Vision", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-219-298"],
          board: [...runeBoard(12), { cardId: plate }, { cardId: "sfd-065-221" }],
        },
      },
      fields,
    );
    play(game, "ogn-219-298");
    const unit = game.id("p1", "ogn-219-298", "board");
    expect(game.state.prompt).toBeUndefined();
    equip(game, game.id("p1", plate), unit);
    expect(keyword(game.state, game.card(unit), "vision")).toBe(1);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });

  it.each(["none", "enemy", "native", "attached"] as const)(
    "Breakneck's enter-ready condition with %s Mech support",
    (support) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["sfd-071-221"],
            board: [
              ...runeBoard(12),
              { cardId: plate },
              { cardId: "ogn-219-298" },
              ...(support === "native" ? [{ cardId: "sfd-062-221" }] : []),
            ],
          },
          p2: { board: support === "enemy" ? [{ cardId: "sfd-062-221" }] : [] },
        },
        fields,
      );
      const unit = game.id("p1", "ogn-219-298", "board");
      if (support === "attached") equip(game, game.id("p1", plate), unit);
      play(game, "sfd-071-221");
      const mech = game.id("p1", "sfd-071-221");
      expect(game.card(mech).ready).toBe(support === "native" || support === "attached");
      expect(keyword(game.state, game.card(mech), "deflect")).toBe(1);
      expect(keyword(game.state, game.card(mech), "ganking")).toBe(1);
    },
  );

  it("a Hexplate bearer gains actual Ganking movement and loses it after detachment", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-011-221"],
          board: [
            ...runeBoard(12),
            { cardId: plate },
            { cardId: "sfd-071-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", plate);
    equip(game, gear, unit);
    game.playerOne.move([unit], "battlefield:1");
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    detach(game, gear, unit);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).ready).toBe(true);
    expect(keyword(game.state, game.card(unit), "ganking")).toBe(0);
    expect(
      game.attempt("p1", { type: "move", cards: [unit], destination: "battlefield:0" }),
    ).toMatchObject({ ok: false, state: game.state });
  });

  it("Breakneck imposes Deflect on a Hexplate bearer when an opponent chooses it", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            ...runeBoard(12),
            { cardId: plate },
            { cardId: "sfd-071-221" },
            { cardId: "ogn-219-298" },
          ],
        },
        p2: { hand: ["ogn-095-298"], board: runeBoard(12) },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    equip(game, game.id("p1", plate), unit);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    fund(game, "ogn-095-298", "p2");
    const action = { type: "play" as const, card: game.id("p2", "ogn-095-298"), targets: [[unit]] };
    expect(game.attempt("p2", action)).toMatchObject({ ok: false, state: game.state });
    game.playerTwo.power(runes.fury);
    game.act("p2", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.power.fury).toBe(0);
  });

  it("Mechanized Menace grants Shield only to friendly Mechs and only increases combat Might while defending", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "sfd-240-221",
          board: [
            ...runeBoard(12),
            { cardId: plate },
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-096-298" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298" }] },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      other = game.id("p1", "ogn-096-298");
    equip(game, game.id("p1", plate), unit);
    const strength = game.might(unit);
    expect(keyword(game.state, game.card(unit), "shield")).toBe(1);
    expect(keyword(game.state, game.card(other), "shield")).toBe(0);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.move([game.id("p2", "ogn-088-298")], "battlefield:0");
    expect(game.might(unit)).toBe(strength + 1);
  });

  it("a stolen Hexplate bearer keeps its tag and uses its new controller's Mech grants", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            ...runeBoard(12),
            { cardId: plate },
            { cardId: "sfd-065-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
        p2: { hand: ["ogn-203-298"], board: [...runeBoard(12), { cardId: "sfd-071-221" }] },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", plate);
    equip(game, gear, unit);
    expect(keyword(game.state, game.card(unit), "vision")).toBe(1);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-203-298", [[unit]], "p2");
    expect(game.card(gear).controller).toBe("p1");
    expect(tags(game.state, game.card(unit))).toContain("Mech");
    expect(keyword(game.state, game.card(unit), "vision")).toBe(0);
    expect(keyword(game.state, game.card(unit), "deflect")).toBe(1);
    expect(keyword(game.state, game.card(unit), "ganking")).toBe(1);
  });

  it("returning the bearer removes granted tags, with exact JSON continuation", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...runeBoard(12), { cardId: plate }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", plate);
    equip(game, gear, unit);
    fund(game, "ogn-104-298");
    game.playerOne.play(game.id("p1", "ogn-104-298"), { targets: [[unit]] });
    game.pass();
    const before = game.state,
      action = { type: "pass" as const };
    const replay = applyAction(JSON.parse(JSON.stringify(before)), before.priority, action);
    game.pass();
    expect(replay.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    expect(game.card(unit).zone).toBe("hand");
    expect(tags(game.state, game.card(unit))).not.toContain("Mech");
    expect(game.card(gear).attachedTo).toBeUndefined();
  });
});
