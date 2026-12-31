import { expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { decideRiftboundExpert, evaluateRiftbound } from "./bot.ts";
import { findReviewRescuePlay } from "./bot-review-tactics.ts";
import { applyAction } from "./reducer.ts";
import { runeBoard } from "./test-fixtures.ts";
import { RiftboundTestEngine } from "./test-engine.ts";

const mate = getGameplayCard("ogn-132-298");
const discipline = getGameplayCard("ogn-058-298");
const body = getGameplayCard("ogn-126-298");
const calm = getGameplayCard("ogn-042-298");
const chaos = getGameplayCard("ogn-166-298");

it("keeps a defensive pump against battlefield damage from Stormbringer", () => {
  const storm = getGameplayCard("ogn-250-298");
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: [storm],
        board: [{ cardId: mate }, ...runeBoard(8, ["body"])],
      },
      p2: {
        hand: [discipline, getGameplayCard("ogn-136-298")],
        board: [
          { cardId: mate, ready: false, location: "battlefield:0" },
          ...runeBoard(2, ["calm"]),
        ],
      },
    },
    ["ogn-279-298", "ogn-297-298"],
  );
  const attacker = game.playerOne.card(mate, "board").id,
    defender = game.playerTwo.card(mate, "board").id;
  game.playerOne
    .energy(6)
    .power(body.id, 2)
    .play(storm, { targets: [[attacker], ["battlefield:0"]] });
  game.pass();
  const before = game.state,
    pumpId = game.playerTwo.id(discipline, "hand");
  let pumped = false;
  for (
    let i = 0;
    i < 40 && (game.state.chain.length || game.state.showdown || game.state.prompt);
    i++
  ) {
    const state = game.state,
      seat = state.prompt?.player ?? state.priority;
    const d = decideRiftboundExpert(state);
    expect(d.nodes).toBeLessThanOrEqual(2048);
    if (d.action.type === "play" && d.action.card === pumpId) pumped = true;
    game.act(seat, d.action);
  }
  expect(before.chain[0].targets.flat().map((t) => t.id)).not.toContain(defender);
  expect(pumped).toBe(true);
  expect(game.card(defender).zone).toBe("board");
  expect(game.state.showdown).toBeUndefined();
  expect(game.state.chain).toHaveLength(0);
  expect(game.state.battlefields[0].controller).toBe("p2");
});

it("funds a review Repeat with only Chaos rather than preceding exhausted Calm runes", () => {
  const syndra = getGameplayCard("unl-146-219"),
    sergeant = getGameplayCard("ogn-219-298");
  const game = new RiftboundTestEngine({
    p1: {
      points: 7,
      hand: [discipline],
      board: [{ cardId: syndra }, ...runeBoard(4, ["calm"]), { cardId: chaos, ready: false }],
    },
    p2: {
      board: Array.from({ length: 2 }, () => ({
        cardId: sergeant,
        location: "battlefield:0" as const,
      })),
    },
  });
  const attacker = game.playerOne.card(syndra, "board").id,
    rune = game.playerOne.card(chaos, "board").id;
  game.playerOne.energy(4).move([attacker], "battlefield:0");
  let probes = 0;
  const tactic = findReviewRescuePlay(
    game.state,
    "p1",
    (state, seat, action) => {
      if (probes >= 768) return null;
      probes++;
      return applyAction(state, seat, action);
    },
    (state) => evaluateRiftbound(state, "p1"),
  );
  expect(tactic).toBeDefined();
  expect(probes).toBeLessThanOrEqual(768);
  expect(tactic!.path.filter((s) => s.action.type === "rune").map((s) => s.action)).toEqual([
    { type: "rune", card: rune, mode: "power" },
  ]);
  for (const step of tactic!.path) game.act("p1", step.action);
  expect(game.playerOne.state.power.calm ?? 0).toBe(0);
  expect(game.ids("p1", calm.id, "board")).toHaveLength(4);
  for (let i = 0; i < 30 && !game.state.winner; i++) {
    const settled = game.settle({ showdown: true, triggerOrder: "listed" });
    if (settled.reason !== "prompt") break;
    const prompt = settled.prompt;
    if (prompt.type !== "damage") throw new Error(`Unexpected prompt ${prompt.type}`);
    game.act(prompt.player, { type: "assignDamage", order: prompt.targets });
  }
  expect(game.playerOne.card(syndra, "board").zone).toBe("board");
  expect(game.state.battlefields[0].controller).toBe("p1");
});
