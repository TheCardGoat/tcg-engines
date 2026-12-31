import { expect, test } from "bun:test";
import {
  cards,
  applyMove,
  createGame,
  getAutomaticPass,
  getLegalMoves,
  projectGame,
} from "./index";
import type { Card, GameState, Move, Phase, PublicTarget, WindowContext } from "./types";

function act(state: GameState, id: string): GameState {
  return applyMove(state, state.actor, id);
}
function options(state: GameState) {
  return getLegalMoves(state, state.actor);
}
function first(state: GameState, kind: string): Move {
  const match = options(state).find((m) => m.kind === kind);
  if (!match) throw new Error(`Missing ${kind} in ${state.phase}.`);
  return match;
}
function advance(state: GameState, kind: string) {
  return act(state, first(state, kind).id);
}
function opening() {
  let s = createGame({ seed: 230, firstPlayer: 0 });
  s = act(s, "mulliganConfirm");
  return act(s, "mulliganConfirm");
}
function fixture(phase: Phase = "action"): GameState {
  const s = opening();
  s.phase = phase;
  s.players[0].actionsTaken = 1;
  s.players[1].actionsTaken = 1;
  return s;
}
function card(def: string, id = def): Card {
  return { id, def, forged: false, exhausted: false, tokens: 0 };
}
function passWindow(s: GameState) {
  for (let i = 0; i < 6 && (s.phase === "instant" || s.event); i++) {
    s = act(s, s.event ? "passReaction" : "pass");
  }
  return s;
}
function runToDistrict(state: GameState, district: string) {
  let s = act(state, `delve:${district}`);
  for (let i = 0; i < 3; i++) {
    s = passWindow(s);
    s = act(s, "continue");
  }
  return passWindow(s);
}

test("mulligan draws replacements before shuffling set-aside cards and enforces seat ownership", () => {
  let s = createGame({ seed: 220, firstPlayer: 1 });
  const original = s.players[1].council.map((c) => c.id);
  const old = structuredClone(s);
  expect(() => applyMove(s, 0, "mulliganConfirm")).toThrow();
  for (const id of original) s = act(s, `mulligan:${id}`);
  expect(projectGame(s, 0).moves.length).toBe(0);
  expect(
    projectGame(s, 0).players[1].council.every(
      (c) => c.definition === null && !original.includes(c.id),
    ),
  ).toBe(true);
  s = act(s, "mulliganConfirm");
  expect(s.players[1].council).toHaveLength(5);
  expect(s.players[1].council.every((c) => !original.includes(c.id))).toBe(true);
  expect(s.players[1].network).toHaveLength(31);
  expect(s.actor).toBe(0);
  expect(old.players[1].council.map((c) => c.id)).toEqual(original);
  s = act(s, "mulliganConfirm");
  expect(s.actor).toBe(1);
});

test("staging over a hidden card archives it, while staging over a forged agent scores it", () => {
  let s = fixture();
  s.players[0].grid[0] = card("PRC-089", "old");
  s.players[0].council = [card("PRC-047", "new")];
  const staged = act(s, "stage:new:0");
  expect(staged.players[0].archives[0].id).toBe("old");
  expect(projectGame(staged, 1).players[0].grid[0]?.definition).toBeNull();
  s.players[0].grid[0] = { ...card("PRC-013", "agent"), forged: true };
  s.players[1].score = [card("PRC-019"), card("PRC-029")];
  s = act(s, "stage:new:0");
  expect(s.winner).toBe(1);
  expect(s.players[1].score.at(-1)?.id).toBe("agent");
  expect(options(s)).toEqual([]);
});

test("forging a second unique scraps the first copy and preserves exhaustion", () => {
  let s = fixture("instant");
  s.players[0].grid[0] = { ...card("PRC-029", "a"), exhausted: true };
  s.players[0].grid[1] = card("PRC-029", "b");
  s.players[0].shards = 12;
  s = act(s, "forge:a");
  expect(s.players[0].grid[0]).toMatchObject({ exhausted: true, forged: true });
  s = act(s, "forge:b");
  expect(s.players[0].grid[0]).toBeNull();
  expect(s.players[0].grid[1]).toMatchObject({ id: "b", forged: true });
  expect(s.players[1].score.map((c) => c.id)).toEqual(["a"]);
  expect(s.players[0].shards).toBe(4);
});

test("the defender has approach priority and a ready forged obstacle must be confronted", () => {
  let s = fixture();
  s.players[1].grid[0] = { ...card("PRC-033"), forged: true };
  s = act(s, "delve:archives");
  expect(s.actor).toBe(1);
  s = passWindow(s);
  expect(options(s).map((m) => m.id)).toEqual(["confront"]);
  s = act(s, "confront");
  expect(s.actor).toBe(1);
  s = act(s, "skipTrigger");
  const shards = s.players[0].shards;
  s = act(s, "payBarrier");
  expect(s.players[0].shards).toBe(shards - 1);
  s = act(s, "take");
  expect(s.players[1].scrap[0].def).toBe("PRC-033");
  expect(s.players[0].shards).toBe(shards - 4);
  s = act(s, "retreat");
  expect(s.delve).toBeNull();
  expect(s.active).toBe(1);
});

test("avoiding a facedown card cannot expose its identity", () => {
  let s = fixture();
  s.players[1].grid[2] = card("PRC-013");
  s = passWindow(act(s, "delve:network"));
  const v = projectGame(s, 0);
  expect(v.engaged).toBeNull();
  expect(v.moves.map((m) => m.kind)).toEqual(["avoid", "discover"]);
  s = act(s, "avoid");
  expect(JSON.stringify(projectGame(s, 0).players[1].grid)).not.toContain("PRC-013");
  s = act(s, "retreat");
  expect(s.delve).toBeNull();
});

test("Network discovery sets cards aside without replacement and returns them in original order", () => {
  let s = fixture();
  s.players[1].heat = 2;
  s.players[1].network = [card("PRC-143", "one"), card("PRC-143", "two"), card("PRC-143", "three")];
  s = runToDistrict(s, "network");
  expect(first(s, "heat").label).toMatch(/3 shards/);
  s = act(s, "skipHeat");
  expect(projectGame(s, 0).engaged?.id).toBe("one");
  expect(projectGame(s, 1).engaged?.id).toBe("one");
  expect(options(s).map((m) => m.kind)).toEqual(["leave"]);
  s = act(s, "leave");
  expect(s.delve?.engaged?.id).toBe("two");
  for (const seat of [0, 1] as const) {
    expect(projectGame(s, seat).setAside.map((c) => c.id)).toEqual(["one", "two"]);
  }
  s = act(s, "leave");
  expect(s.players[1].network.map((c) => c.id)).toEqual(["one", "two", "three"]);
  expect(s.event?.type).toBe("breach");
  expect(projectGame(s, 0).setAside).toEqual([]);
  expect(projectGame(s, 0).players[1].knownNetwork?.map((c) => c.id)).toEqual([
    "PRC-143",
    "PRC-143",
  ]);
  s = passWindow(s);
  s = act(s, "draw");
  expect(projectGame(s, 0).players[1].knownNetwork?.map((c) => c.id)).toEqual(["PRC-143"]);
});

test("heat generation increments once and a moment in Archives scraps for free", () => {
  let s = fixture();
  s.players[1].archives = [card("PRC-143")];
  s = runToDistrict(s, "archives");
  s = act(s, "heat");
  expect(s.players[0].shards).toBe(4);
  expect(s.players[1].heat).toBe(1);
  expect(s.delve?.engaged?.def).toBe("PRC-143");
  s = act(s, "take");
  expect(s.players[0].shards).toBe(4);
  expect(s.players[1].scrap[0].def).toBe("PRC-143");
});

test("securing an Archives agent still requires its cipher", () => {
  let s = fixture();
  s.players[1].archives = [card("PRC-016")];
  s.players[1].heat = 1;
  s.players[0].seeker.exhausted = true;
  s = act(runToDistrict(s, "archives"), "skipHeat");
  expect(options(s).map((m) => m.kind)).toEqual(["leave"]);
  s.players[0].seeker.exhausted = false;
  s = act(s, "take");
  expect(s.players[0].seeker.exhausted).toBe(true);
  expect(s.players[0].score[0].def).toBe("PRC-016");
});

test("refresh caps shards, lets each player select discards, readies cards and rotates the token", () => {
  let s = fixture("instant");
  s.players.forEach((p) => {
    p.actions = 0;
    p.shards = 15;
    p.seeker.exhausted = true;
  });
  s = passWindow(s);
  expect(s.phase).toBe("refresh");
  expect(s.actor).toBe(0);
  s = advance(s, "archive");
  expect(s.actor).toBe(1);
  s = advance(s, "archive");
  expect(s.round).toBe(2);
  expect(s.firstPlayer).toBe(1);
  s.players.forEach((p) => {
    expect(p.council).toHaveLength(5);
    expect(p.archives).toHaveLength(1);
    expect(p.shards).toBe(10);
    expect(p.actions).toBe(3);
    expect(p.seeker.exhausted).toBe(false);
  });
});

test("empty Networks block ineffective collections and basic draws, but only lose on refresh", () => {
  let s = fixture("instant");
  s.actor = 1;
  s.players[1].network = [];
  expect(options(s).some((m) => m.kind === "collect")).toBe(false);
  s.phase = "action";
  expect(options(s).some((m) => m.kind === "draw")).toBe(false);
  expect(s.winner).toBeNull();
  s.phase = "instant";
  s.players.forEach((p) => (p.actions = 0));
  s = passWindow(s);
  expect(s.winner).toBe(0);
});

// https://rules.hubworldaidalon.com/docs/glossary/T/tiebreakers/
test("simultaneous empty refresh draws resolve the official tiebreakers", () => {
  let s = fixture("instant");
  for (const p of s.players) {
    p.actions = 0;
    p.network = [];
  }
  s.players[1].score = [card("PRC-016")];
  s.players[1].heat = 4;
  expect(passWindow(s).winner).toBe(1);
  s.players[1].score = [];
  expect(passWindow(s).winner).toBe(0);
  s.players[1].heat = 0;
  expect(passWindow(s).winner).toBe(s.firstPlayer);
});

test("staging two cards queues two distinct reaction windows, with optional off-delve discovery", () => {
  let s = fixture();
  s.players[0].grid[4] = { ...card("PRC-019", "ulin"), forged: true };
  s.players[0].council = [
    card("PRC-089", "first"),
    card("PRC-112", "second"),
    card("PRC-122", "trap"),
  ];
  s = act(s, "ability:ulin:0");
  s = act(s, "effect:hand:first");
  s = act(s, "effect:slot:0");
  s = act(s, "effect:hand:second");
  s = act(s, "effect:slot:1");
  expect(s.event?.cardId).toBe("first");
  s = act(s, "ability:trap:0");
  expect(s.players[0].scrap).toHaveLength(0);
  expect(projectGame(s, 1).setAside.map((c) => c.id)).toEqual(["trap"]);
  expect(s.actor).toBe(1);
  s = act(s, "effect:discover");
  expect(projectGame(s, 1).engaged?.id).toBe("first");
  expect(projectGame(s, 1).delve).toBeNull();
  expect(projectGame(s, 0).setAside.map((c) => c.id)).toEqual(["trap"]);
  s = act(s, "leave");
  expect(s.players[0].scrap.map((c) => c.id)).toEqual(["trap"]);
  expect(projectGame(s, 1).setAside).toEqual([]);
  expect(s.event?.cardId).toBe("first");
  expect(s.actor).toBe(0);
  for (let i = 0; i < 3; i++) s = act(s, "passReaction");
  expect(s.event?.cardId).toBe("second");
  s = act(s, "passReaction");
  s = act(s, "passReaction");
  expect(s.event).toBeUndefined();
  expect(s.phase).toBe("instant");
  expect(s.players[0].actions).toBe(2);
});

test("serialized discovery keeps tokens on the physical card", () => {
  let s = fixture();
  s.players[1].grid[0] = { ...card("PRC-047"), forged: true, tokens: 2 };
  s = passWindow(act(s, "delve:archives"));
  s = act(s, "confront");
  s = JSON.parse(JSON.stringify(s));
  s = act(s, "trigger");
  expect(s.players[1].grid[0]?.tokens).toBe(1);
  expect(s.delve?.engaged?.tokens).toBe(1);
  expect(s.players[0].archives.length).toBe(1);
});

test("automatic priority skips depend only on public information", () => {
  let s = fixture("instant");
  s.players[0].seeker.exhausted = true;
  s.players[0].council = [card("PRC-033")];
  expect(options(s).map((m) => m.id)).toEqual(["pass"]);
  expect(getAutomaticPass(s)).toBeUndefined(); // Council could conceal Rush 4.
  s.players[0].council = [card("PRC-029")];
  expect(getAutomaticPass(s)).toBeUndefined();
  s.players[0].shards = 2;
  expect(getAutomaticPass(s)?.id).toBe("pass");
  s.players[0].grid[0] = { ...card("PRC-033"), forged: true };
  expect(getAutomaticPass(s)).toBeUndefined(); // Council could conceal Recalibrate.
  s.players[0].council = [];
  expect(getAutomaticPass(s)?.id).toBe("pass");
  s = fixture();
  s.players[0].council = [card("PRC-033", "new"), card("PRC-143")];
  s = act(s, "stage:new:0");
  expect(getAutomaticPass(s)).toBeUndefined(); // Council could conceal Likely a Trap.
  s = act(s, "passReaction");
  expect(getAutomaticPass(s)?.id).toBe("passReaction");
});

test("a seeker is faceup outside the grid and can collect without forging", () => {
  let s = opening();
  const view = projectGame(s, 1);
  expect(view.players[0].seeker.definition?.type).toBe("seeker");
  expect(view.players[0].seeker.forged).toBe(false);
  expect(options(s).some((m) => m.kind === "forge" && m.cardId === s.players[0].seeker.id)).toBe(
    false,
  );
  s = advance(s, "collect");
  expect(s.players[0].shards).toBe(6);
  expect(s.players[0].seeker.exhausted).toBe(true);
});

test("both seats see the same public stage location through reaction and instant priority", () => {
  function stagePrivateCard(def: string) {
    const s = fixture();
    s.players[0].council = [card(def, "private-instance")];
    return act(s, "stage:private-instance:4");
  }
  for (const def of ["PRC-089", "PRC-033"]) {
    let s = stagePrivateCard(def);
    const expected: WindowContext = {
      seat: 0,
      target: { seat: 0, slot: 4 },
      text: "Abnus Orzo staged a facedown card in middle Council.",
    };
    expect(projectGame(s, 0).windowContext).toEqual(expected);
    expect(projectGame(s, 1).windowContext).toEqual(expected);
    s = act(act(s, "passReaction"), "passReaction");
    expect(projectGame(s, 1).phase).toBe("instant");
    expect(projectGame(s, 1).windowContext).toEqual(expected);
    expect(projectGame(s, 1).players[0].grid[4]?.definition).toBeNull();
    expect(JSON.stringify(projectGame(s, 1).windowContext)).not.toContain("private-instance");
  }
});

test("approach names both seats and the defender's slot, and keeps a public forge visible", () => {
  let s = fixture();
  s.players[1].grid[1] = card("PRC-033", "secret");
  s = act(s, "delve:council");
  const target: PublicTarget = { seat: 1, slot: 1, district: "council" };
  expect(projectGame(s, 0).windowContext).toEqual({
    seat: 0,
    target,
    text: "Abnus Orzo is approaching Chairman Bo Pax’s front Council slot.",
  });
  s = act(s, "forge:secret");
  const context = projectGame(s, 0).windowContext!;
  expect(context.text).toContain("Chairman Bo Pax forged Barbican Gate in front Council.");
  expect(context.text).toContain("Abnus Orzo is approaching Chairman Bo Pax’s front Council slot.");
  expect(context.target).toEqual(target);
});

test("Rush scraps the older forged copy; a third secured agent ends the game before reactions", () => {
  let s = fixture("instant");
  s.players[0].grid[0] = { ...card("PRC-029", "older"), forged: true };
  s.players[0].council = [card("PRC-029", "entering")];
  s.players[1].score = [card("PRC-016"), card("PRC-026")];
  s = act(s, "rush:entering:4");
  expect(s.players[0].grid[0]).toBeNull();
  expect(s.players[0].grid[4]).toMatchObject({ id: "entering", forged: true });
  expect(s.players[1].score.at(-1)?.id).toBe("older");
  expect(s.winner).toBe(1);
  expect(options(s)).toEqual([]);
});

test("a unique sharing the seeker's title is itself scrapped", () => {
  let s = fixture("instant");
  const testId = "test-abnus-agent";
  cards[testId] = { ...cards["PRC-029"], id: testId, name: "Abnus Orzo", subtitle: "Test agent" };
  try {
    s.players[0].grid[3] = card(testId, "incoming");
    s = act(s, "forge:incoming");
    expect(s.players[0].seeker.def).toBe("PRC-001");
    expect(s.players[0].grid[3]).toBeNull();
    expect(s.players[1].score.at(-1)?.id).toBe("incoming");
  } finally {
    delete cards[testId];
  }
});
