import type { RiftboundCorrection } from "./correction.ts";
import { testRunes, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { applyAction, applyPriorityActions, projectGame, RiftboundTestEngine } from "./index.ts";

it("records an explicit correction without changing priority, RNG or firing abilities", () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-219-298" }] }, p2: {} });
  const before = structuredClone(game.state);
  const id = game.id("p1", "ogn-219-298", "board");
  const action = {
    type: "manualCorrection",
    command: { kind: "card", card: id, damage: 2, buff: 1, ready: false },
  } as const;
  const result = applyPriorityActions(game.state, "p2", [action]);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error);
  expect(result.records).toEqual([{ player: "p2", action }]);
  expect(result.state.cards[id]).toMatchObject({ damage: 2, buff: 1, ready: false });
  expect(result.state.priority).toBe(before.priority);
  expect(result.state.rng).toBe(before.rng);
  expect(game.state).toEqual(before);
  expect(result.state.events.slice(0, before.events.length)).toEqual(before.events);
  expect(result.state.events.at(-1)).toEqual({
    sequence: before.events.length + 1,
    type: "manual_correction",
    actor: "p2",
  });
  expect(projectGame(result.state, "p2").players.p1.hand).toBeUndefined();
});
it("rejects invalid values, hidden cards, unknown destinations and unfinished choices atomically", () => {
  const game = new RiftboundTestEngine({ p1: { hand: ["ogn-219-298"] }, p2: {} });
  const before = structuredClone(game.state);
  const attempts = [
    { type: "manualCorrection", command: { kind: "score", player: "p1", value: -1 } },
    {
      type: "manualCorrection",
      command: {
        kind: "card",
        card: game.state.players.p1.hand[0]!,
        damage: 1,
        buff: 0,
        ready: true,
      },
    },
  ] as const;
  for (const action of attempts) {
    expect(applyAction(game.state, "p1", action).ok).toBe(false);
    expect(game.state).toEqual(before);
  }
  const pending = { ...before, phase: "mulligan" as const };
  expect(
    applyAction(pending, "p1", {
      type: "manualCorrection",
      command: { kind: "energy", player: "p1", value: 3 },
    }).ok,
  ).toBe(false);
});
it("repositions a public unit only to an existing field or its controller's base", () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-219-298" }] }, p2: {} });
  const card = game.id("p1", "ogn-219-298", "board");
  const before = structuredClone(game.state);
  expect(
    applyAction(before, "p1", {
      type: "manualCorrection",
      command: { kind: "location", card, location: "battlefield:99" },
    }).ok,
  ).toBe(false);
  expect(
    applyAction(before, "p1", {
      type: "manualCorrection",
      command: { kind: "location", card, location: "p2:base" },
    }).ok,
  ).toBe(false);
  const moved = applyAction(before, "p1", {
    type: "manualCorrection",
    command: { kind: "location", card, location: "battlefield:0" },
  });
  expect(moved.ok).toBe(true);
  expect(moved.state.cards[card].location).toBe("battlefield:0");
  expect(game.state).toEqual(before);
});

describe("correction inventory", () => {
  const fixture = () =>
    new RiftboundTestEngine({
      p1: {
        board: [{ cardId: "ogn-219-298", damage: 1, ready: false }, { cardId: "token:bomb" }],
        hand: ["ogn-139-298"],
        runeDeck: [testRunes.body, testRunes.body],
      },
      p2: { hand: ["ogn-139-298"] },
    });
  it.each([
    "score",
    "xp",
    "energy",
    "power",
    "clearResources",
    "card",
    "might",
    "readyAll",
    "resetUsage",
    "resetPlayerUsage",
    "location",
    "move",
    "draw",
    "channel",
    "shuffle",
    "control",
    "attach",
    "detach",
    "face",
    "battlefield",
    "token",
    "removeToken",
    "clearCardEffects",
    "clearPlayerEffects",
    "clearResolution",
    "turn",
  ] as const)("executes %s as an atomic recorded native action", (kind) => {
    const game = fixture();
    const card = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", "token:bomb", "board");
    const commands: Record<RiftboundCorrection["kind"], RiftboundCorrection> = {
      score: { kind: "score", player: "p1", value: 3 },
      xp: { kind: "xp", player: "p1", value: 2 },
      energy: { kind: "energy", player: "p1", pool: "unitEnergy", value: 4 },
      power: { kind: "power", player: "p1", pool: "spellPower", domain: "body", value: 2 },
      clearResources: { kind: "clearResources", player: "p1" },
      card: { kind: "card", card, damage: 2, buff: 1, ready: false, stunned: true },
      might: { kind: "might", card, value: -2 },
      readyAll: { kind: "readyAll", player: "p1" },
      resetUsage: { kind: "resetUsage", card },
      resetPlayerUsage: { kind: "resetPlayerUsage", player: "p1" },
      location: { kind: "location", card, location: "battlefield:0" },
      move: { kind: "move", card, zone: "trash", position: "bottom" },
      draw: { kind: "draw", player: "p1", value: 2 },
      channel: { kind: "channel", player: "p1", value: 2 },
      shuffle: { kind: "shuffle", player: "p1", zone: "deck" },
      control: { kind: "control", card, player: "p2" },
      attach: { kind: "attach", card: gear, host: card },
      detach: { kind: "detach", card: gear },
      face: { kind: "face", card, hidden: true, location: "battlefield:0" },
      battlefield: { kind: "battlefield", location: "battlefield:0", player: "p2" },
      token: { kind: "token", cardId: "token:mech", player: "p1", location: "p1:base" },
      removeToken: { kind: "removeToken", card: gear },
      clearCardEffects: { kind: "clearCardEffects", card },
      clearPlayerEffects: { kind: "clearPlayerEffects", player: "p1" },
      clearResolution: { kind: "clearResolution" },
      turn: { kind: "turn", player: "p2", priority: "p2", value: 3 },
    };
    let before = game.state;
    if (kind === "detach") {
      const attached = applyAction(before, "p1", {
        type: "manualCorrection",
        command: commands.attach,
      });
      expect(attached.ok).toBe(true);
      before = attached.state;
    }
    const untouched = structuredClone(before),
      result = applyAction(before, "p1", { type: "manualCorrection", command: commands[kind] });
    expect(result.ok).toBe(true);
    expect(before).toEqual(untouched);
    expect(result.state.events.at(-1)?.type).toBe("manual_correction");
    const after = result.state;
    if (kind === "score") expect(after.players.p1.points).toBe(3);
    if (kind === "xp") expect(after.players.p1.xp).toBe(2);
    if (kind === "energy") expect(after.players.p1.unitEnergy).toBe(4);
    if (kind === "power") expect(after.players.p1.spellPower).toEqual({ body: 2 });
    if (kind === "card")
      expect(after.cards[card]).toMatchObject({ damage: 2, buff: 1, ready: false, stunned: true });
    if (kind === "readyAll") expect(after.cards[card].ready).toBe(true);
    if (kind === "move") {
      expect(after.players.p1.trash).toContain(card);
      expect(after.cards[card].version).toBe(before.cards[card].version + 1);
    }
    if (kind === "draw")
      expect(after.players.p1.hand.length - before.players.p1.hand.length).toBe(2);
    if (kind === "channel") expect(after.players.p1.runeDeck).toHaveLength(0);
    if (kind === "control")
      expect(after.cards[card]).toMatchObject({ controller: "p2", location: "p2:base" });
    if (kind === "attach") expect(after.cards[gear].attachedTo?.id).toBe(card);
    if (kind === "detach") expect(after.cards[gear].attachedTo).toBeUndefined();
    if (kind === "face") expect(after.cards[card].zone).toBe("hidden");
    if (kind === "battlefield") expect(after.battlefields[0].controller).toBe("p2");
    if (kind === "token")
      expect(Object.values(after.cards).filter((c) => c.cardId === "token:mech")).toHaveLength(1);
    if (kind === "removeToken") expect(after.cards[gear].zone).toBe("removed");
    if (kind === "turn")
      expect(after).toMatchObject({ turn: 3, turnPlayer: "p2", priority: "p2", phase: "main" });
  });
  it("rejects opponent private IDs and deck IDs, preserves attached copy state, and resumes normal priority", () => {
    const game = fixture(),
      card = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", "token:bomb", "board");
    for (const id of [game.state.players.p2.hand[0]!, game.state.players.p1.deck[0]!])
      expect(
        applyAction(game.state, "p1", {
          type: "manualCorrection",
          command: { kind: "move", card: id, zone: "trash", position: "bottom" },
        }).ok,
      ).toBe(false);
    const attached = applyAction(game.state, "p1", {
      type: "manualCorrection",
      command: { kind: "attach", card: gear, host: card },
    });
    const moved = applyAction(attached.state, "p1", {
      type: "manualCorrection",
      command: { kind: "move", card, zone: "trash", position: "bottom" },
    });
    expect(moved.state.cards[gear].attachedTo).toBeUndefined();
    expect(applyAction(moved.state, "p1", { type: "endTurn" }).ok).toBe(true);
  });
});

it("clears a live chain without firing its abilities and permits the next normal turn", () => {
  const game = new RiftboundTestEngine({ p1: { hand: ["ogn-087-298"], board: runeBoard(10) } });
  game.playerOne.energy(10).play("ogn-087-298");
  expect(game.state.chain.length).toBeGreaterThan(0);
  const before = structuredClone(game.state);
  const blocked = applyAction(before, "p1", {
    type: "manualCorrection",
    command: { kind: "score", player: "p1", value: 2 },
  });
  expect(blocked.ok).toBe(false);
  const cleared = applyAction(before, "p2", {
    type: "manualCorrection",
    command: { kind: "clearResolution" },
  });
  expect(cleared.ok).toBe(true);
  expect(cleared.state).toMatchObject({
    chain: [],
    triggers: [],
    tasks: [],
    phase: "main",
    priority: "p1",
  });
  expect(cleared.state.players.p1.hand).toEqual(before.players.p1.hand);
  expect(applyAction(cleared.state, "p1", { type: "endTurn" }).ok).toBe(true);
});

it("reveals only the controller's hidden unit and clears restricted pools together", () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-219-298" }] } });
  const card = game.id("p1", "ogn-219-298", "board");
  const hidden = applyAction(game.state, "p1", {
    type: "manualCorrection",
    command: { kind: "face", card, hidden: true, location: "battlefield:0" },
  });
  expect(hidden.ok).toBe(true);
  expect(
    applyAction(hidden.state, "p2", {
      type: "manualCorrection",
      command: { kind: "face", card, hidden: false, location: "battlefield:0" },
    }).ok,
  ).toBe(false);
  const revealed = applyAction(hidden.state, "p1", {
    type: "manualCorrection",
    command: { kind: "face", card, hidden: false, location: "battlefield:0" },
  });
  expect(revealed.state.cards[card].zone).toBe("board");
  const funded = applyAction(revealed.state, "p1", {
    type: "manualCorrection",
    command: { kind: "power", player: "p1", pool: "gearPower", domain: "universal", value: 4 },
  });
  expect(funded.state.players.p1.gearPower).toEqual({ universal: 4 });
  const cleared = applyAction(funded.state, "p1", {
    type: "manualCorrection",
    command: { kind: "clearResources", player: "p1" },
  });
  expect(cleared.state.players.p1).toMatchObject({
    energy: 0,
    spellEnergy: 0,
    unitEnergy: 0,
    showdownEnergy: 0,
    power: {},
    gearPower: {},
    spellPower: {},
    permanentPlayPower: {},
  });
});

it.each(["deck", "runeDeck"] as const)(
  "observes an accepted %s shuffle without exposing its contents",
  (zone) => {
    const game = new RiftboundTestEngine({
      p1: {
        deck: ["ogn-219-298", "ogn-136-298", "ogn-219-298"],
        runeDeck: [testRunes.body, testRunes.fury, testRunes.body],
      },
    });
    const before = structuredClone(game.state);
    const result = applyAction(before, "p1", {
      type: "manualCorrection",
      command: { kind: "shuffle", player: "p1", zone },
    });
    expect(result.ok).toBe(true);
    expect(result.state.events.slice(before.events.length)).toEqual([
      { sequence: before.events.length + 1, type: "shuffled", player: "p1", deck: zone },
      { sequence: before.events.length + 2, type: "manual_correction", actor: "p1" },
    ]);
    expect([...result.state.players.p1[zone]].sort()).toEqual([...before.players.p1[zone]].sort());
    expect(result.state.priority).toBe(before.priority);
    expect(result.state.triggers).toEqual(before.triggers);
    expect(game.state).toEqual(before);
  },
);

for (const zone of ["deck", "runeDeck"] as const) {
  it(`a judge shuffles only selected ${zone} positions and returns the set-aside copies to their exact slots`, () => {
    const player = "p2";
    const game = new RiftboundTestEngine({
      p2: {
        deck: Array<string>(10).fill("ogn-219-298"),
        runeDeck: Array<string>(10).fill(testRunes.body),
      },
    });
    const before = game.state,
      original = [...before.players[player][zone]];
    const slots = [1, 2, 4, 5, 6, 8];
    const remedy = (selected: readonly number[]) =>
      applyAction(before, "p1", {
        type: "manualCorrection",
        command: { kind: "shuffle", zone, player, remedySlots: selected },
      });
    const result = remedy(slots);
    expect(result.ok).toBe(true);
    const after = result.state.players[player][zone];
    expect(after).not.toEqual(original);
    expect([...after].sort()).toEqual([...original].sort());
    for (const i of [0, 3, 7, 9]) expect(after[i]).toBe(original[i]);
    expect(result.state.events.slice(before.events.length).map((e) => e.type)).toEqual([
      "manual_correction",
    ]);
    expect(result.state.triggers).toEqual(before.triggers);
    expect(remedy([...slots].reverse()).state).toEqual(result.state);
    const draw = applyAction(result.state, "p1", {
      type: "manualCorrection",
      command: { kind: zone === "deck" ? "draw" : "channel", player, value: 1 },
    });
    expect(draw.ok).toBe(true);
    expect(draw.state.cards[original[0]].zone).toBe(zone === "deck" ? "hand" : "board");
    expect(before.players[player][zone]).toEqual(original);
  });
}
it("a fully known deck needs no randomization and an indeterminate deck can be shuffled in full as a remedy", () => {
  const before = new RiftboundTestEngine({}).state;
  const original = before.players.p1.deck;
  const remedy = (remedySlots: readonly number[]) =>
    applyAction(before, "p2", {
      type: "manualCorrection",
      command: { kind: "shuffle", player: "p1", zone: "deck", remedySlots },
    });
  const known = remedy([]);
  expect(known.ok).toBe(true);
  expect(known.state.rng).toBe(before.rng);
  expect(known.state.players.p1.deck).toEqual(original);
  const uncertain = remedy(original.map((_, i) => i));
  expect(uncertain.ok).toBe(true);
  expect(uncertain.state.players.p1.deck).not.toEqual(original);
  expect([...uncertain.state.players.p1.deck].sort()).toEqual([...original].sort());
  expect(uncertain.state.events.slice(before.events.length).map((e) => e.type)).toEqual([
    "manual_correction",
  ]);
  for (const slots of [[-1], [original.length], [0, 0], [0.5]]) {
    const invalid = remedy(slots);
    expect(invalid.ok).toBe(false);
    expect(invalid.state).toBe(before);
  }
});
