import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { describe, expect, it } from "vitest";
import {
  EngineInteractionView,
  InteractionPreviewResult,
  INTERACTION_PROTOCOL_VERSION,
} from "@tcg/protocol";
import { RiftboundTestEngine, type GameState } from "@tcg/riftbound-engine";
import { riftboundInteractionView, prepareRiftboundInteraction } from "./automated-interactions";

function action(
  state: GameState,
  label: string,
  values: Record<string, string | string[] | number | boolean | Record<string, number>> = {},
) {
  const view = riftboundInteractionView(state, "p1", "alice", 7);
  EngineInteractionView.parse(view);
  const selected = view.actions.find((item) => item.text.params?.label === label);
  if (!selected) throw new Error(`Missing ${label}`);
  const request: import("@tcg/protocol").InteractionPreviewRequest = {
    protocolVersion: INTERACTION_PROTOCOL_VERSION,
    stateVersion: 7,
    actionId: selected.id,
    values,
  };
  const reply = prepareRiftboundInteraction(state, "p1", "alice", 7, request);
  InteractionPreviewResult.parse(reply.result);
  return { reply, request, selected };
}
describe("server-owned Riftbound declarations", () => {
  it("includes Play and hold in the same native payment plan", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogn-136-298"], board: [{ cardId: "ogn-126-298" }, { cardId: "ogn-126-298" }] },
    });
    const { reply } = action(game.state, "play", {
      $autoPayment: true,
      $holdPriority: true,
      ".$optional": ["location"],
      card: game.id("p1", "ogn-136-298"),
      location: "p1:base",
    });
    expect(reply.result.status).toBe("ready");
    expect(reply.actions?.map((entry) => entry.type)).toEqual(["rune", "rune", "play"]);
    expect(reply.actions?.at(-1)).toMatchObject({ holdPriority: true });
    expect(game.state.priorityPreferences).toBeUndefined();
  });
  it("validates automatic payment without mutation or exposing the planned state", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogn-136-298"], board: [{ cardId: "ogn-126-298" }, { cardId: "ogn-126-298" }] },
    });
    const before = structuredClone(game.state);
    const { reply } = action(game.state, "play", {
      $autoPayment: true,
      ".$optional": ["location"],
      card: game.id("p1", "ogn-136-298"),
      location: "p1:base",
    });
    expect(reply.result.status).toBe("ready");
    expect(reply.actions?.map((item) => item.type)).toEqual(["rune", "rune", "play"]);
    expect(game.state).toEqual(before);
    expect(reply.result).not.toHaveProperty("state");
    expect(reply.result).not.toHaveProperty("actions");
  });
  it("keeps own declarations private and rejects stale or foreign references", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogn-136-298"] },
      p2: { hand: ["ogn-219-298"] },
    });
    const hidden = game.id("p2", "ogn-219-298", "hand");
    const view = riftboundInteractionView(game.state, "p1", "alice", 7);
    expect(JSON.stringify(view)).not.toContain(hidden);
    expect(
      riftboundInteractionView(game.state, "p2", "bob", 7)
        .actions.filter((item) => !item.id.startsWith("priority:"))
        .map((item) => item.text.params?.label),
    ).toEqual(["concede"]);
    const { request, reply } = action(game.state, "play", { $autoPayment: false, card: hidden });
    expect(reply.result.status).toBe("incomplete");
    expect(prepareRiftboundInteraction(game.state, "p1", "alice", 8, request).result.status).toBe(
      "unavailable",
    );
  });
  it("allows an arbitrary movement group instead of a bounded candidate subset", () => {
    const game = new RiftboundTestEngine({
      p1: {
        board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-219-298" }, { cardId: "ogn-219-298" }],
      },
    });
    const cards = Object.values(game.state.cards)
      .filter((card) => card.owner === "p1" && card.zone === "board")
      .map((card) => card.id);
    const group = [cards[0]!, cards[2]!];
    const { reply } = action(game.state, "move", { cards: group, destination: "battlefield:0" });
    expect(reply.result.status).toBe("ready");
    expect(reply.actions).toEqual([{ type: "move", cards: group, destination: "battlefield:0" }]);
  });
  it("provides ordering and allocation descriptors and rejects invalid totals", () => {
    const game = new RiftboundTestEngine({
      p1: { board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-219-298" }] },
    });
    const state = structuredClone(game.state);
    const ids = Object.values(state.cards)
      .filter((card) => card.zone === "board")
      .map((card) => card.id);
    state.prompt = { type: "splitDamage", player: "p1", targets: ids, amount: 3 };
    const { reply } = action(state, "assign Split Damage", {
      allocations: { [ids[0]!]: 1, [ids[1]!]: 2 },
    });
    expect(reply.result.status).toBe("invalid"); // This isolated form has no native resolution checkpoint.
    expect(reply.result.status !== "unavailable" && reply.result.action.inputs[0]?.kind).toBe(
      "entity-allocation",
    );
    expect(
      action(state, "assign Split Damage", { allocations: { [ids[0]!]: 4 } }).reply.result.status,
    ).toBe("incomplete");
    state.prompt = { type: "recycleOrder", player: "p1", cards: ids };
    const order = action(state, "choose Cards", { cards: [...ids].reverse() });
    expect(
      order.reply.result.status !== "unavailable" &&
        order.reply.result.action.inputs.find((input) => input.id === "cards")?.kind,
    ).toBe("ordering");
  });
  it("validates a native resolving damage allocation through the same typed form", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-041-298" }] },
        p2: {
          board: [
            { cardId: "ogn-088-298", location: "battlefield:0" },
            { cardId: "ogn-088-298", location: "battlefield:0" },
          ],
        },
      },
      ["ogn-280-298", "ogn-297-298"],
    );
    const bear = game.id("p1", "ogn-041-298");
    const targets = Object.values(game.state.cards)
      .filter((card) => card.owner === "p2" && card.zone === "board")
      .map((card) => card.id);
    game.playerOne.move([bear], "battlefield:0");
    game.playerOne.chooseTargets([targets]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("splitDamage");
    const { reply } = action(game.state, "assign Split Damage", {
      allocations: { [targets[0]!]: 2, [targets[1]!]: 3 },
    });
    expect(reply.result.status).toBe("ready");
    expect(reply.actions).toEqual([
      { type: "assignSplitDamage", allocations: { [targets[0]!]: 2, [targets[1]!]: 3 } },
    ]);
  });
  it("represents repeated buff payments and still requires a native resolution", () => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-219-298", buff: 2 }] } });
    const state = structuredClone(game.state),
      card = game.id("p1", "ogn-219-298");
    state.prompt = {
      type: "cards",
      player: "p1",
      reason: "spendBuff",
      options: [card],
      min: 2,
      max: 2,
      perBuff: true,
    };
    const { reply } = action(state, "choose Cards", { cards: { [card]: 2 } });
    expect(reply.result).toMatchObject({
      status: "invalid",
      message: "No effect is resolving",
      action: {
        inputs: expect.arrayContaining([
          expect.objectContaining({
            kind: "entity-allocation",
            id: "cards",
            totalMin: 2,
            totalMax: 2,
          }),
        ]),
      },
    });
  });
  it("validates a reordered simultaneous trigger decision", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-140-221"],
          trash: ["ogn-024-298"],
          board: [
            ...[
              "ogn-007-298",
              "ogn-042-298",
              "ogn-089-298",
              "ogn-126-298",
              "ogn-166-298",
              "ogn-214-298",
            ].flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId }))),
            { cardId: "ven-044-166", location: "battlefield:0" },
            { cardId: "ogn-219-298" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:1" }] },
      },
      ["ogn-297-298", "ogn-297-298"],
    );
    const cost = getGameplayCard("sfd-140-221").cost;
    const runes = {
      fury: "ogn-007-298",
      calm: "ogn-042-298",
      mind: "ogn-089-298",
      body: "ogn-126-298",
      chaos: "ogn-166-298",
      order: "ogn-214-298",
    };
    game.playerOne.energy(cost.energy);
    if (cost.power) game.playerOne.power(runes[cost.domains[0]!], cost.power);
    game.playerOne.play(game.id("p1", "sfd-140-221", "hand"));
    const prompt = game.state.prompt;
    expect(prompt?.type).toBe("orderTriggers");
    if (prompt?.type !== "orderTriggers") throw new Error("Expected native trigger ordering");
    const ids = [...prompt.ids].reverse();
    const { reply } = action(game.state, "order Triggers", { ids });
    expect(reply.result.status).toBe("ready");
    expect(reply.actions).toEqual([{ type: "orderTriggers", ids }]);
  });
});
