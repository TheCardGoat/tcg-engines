import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { applyMove, chooseBotMove, getAutomaticPass, projectGame, type Seat } from "../index";
import { starterDecks } from "../catalog";
import { implementedCards } from "../cards/implemented";
import { draftView, pickDraft, startDraft } from "../draft";
import {
  createRegisteredGame,
  inspectDeck,
  registrationCards,
  type RegisteredDeck,
} from "../registration";

const starter = starterDecks[0];
const list = [starter.seeker, ...starter.cards];
const rows = [...registrationCards.values()];
const stock = rows.flatMap((row) =>
  ["seeker", "agent"].includes(row.type) ? [row.id] : [row.id, row.id],
);

test("p24 · all four print-and-play lists are legal and every card has an implementation", () => {
  for (const entry of starterDecks) {
    expect(inspectDeck([entry.seeker, ...entry.cards])).toEqual({ issues: [], pending: [] });
  }
  // Include draft-only printings. A duplicate must not hide an omission.
  expect(
    implementedCards()
      .map((c) => c.id)
      .sort(),
  ).toEqual([...registrationCards.keys()].sort());
  for (const def of implementedCards()) {
    const row = registrationCards.get(def.id)!;
    const { name, type } = row;
    expect(def).toMatchObject({ name, type });
    for (const key of [
      "subtitle",
      "cost",
      "barrier",
      "scrap",
      "councilLimit",
      "shardLimit",
      "collectCards",
      "collectShards",
      "unique",
    ] as const) {
      expect(def[key]).toEqual(row[key]);
    }
  }
});

test("p22 · imported rules and ciphers still match the reviewed edition", () => {
  // The importer reports changed IDs. Only replace this digest after
  // checking those abilities and covering their public decisions.
  const source = rows
    .map((row) => row.id + " " + row.rulesSha256)
    .sort()
    .join("\n");
  expect(createHash("sha256").update(source).digest("hex")).toBe(
    "900146b00bdf0c111826519289310d47b8e74b364b5ff258f986ae2eef397d30",
  );
});

test("p24 · size, seeker, agent, title count and unknown IDs are checked separately", () => {
  const check = (ids: string[]) => inspectDeck(ids).issues.map((i) => i.rule);
  expect(check(list.slice(1))).toEqual(["size", "seekers"]);
  expect(check([...list, "PRC-003"])).toEqual(["size", "seekers"]);
  expect(check(list.filter((id) => id !== "PRC-013"))).toContain("agents");
  expect(check(list.map((id) => (id === "PRC-016" ? "PRC-019" : id)))).toContain("copies");
  expect(check(list.with(list.indexOf("PRC-034"), "PRC-033"))).toEqual(["copies"]);
  expect(check(list.with(1, "not-real"))).toContain("unknown");
});

test("p24 · count agents per affiliation for the seeker and every other non-agent", () => {
  // The starter has one Collective agent and two Old Aidalon agents.
  expect(inspectDeck(list.with(0, "PRC-002"))).toEqual({
    issues: [{ rule: "affiliation", id: "PRC-002" }],
    pending: [],
  });
  expect(inspectDeck(list.with(0, "PRC-004"))).toEqual({ issues: [], pending: [] });
  expect(inspectDeck(list.with(list.indexOf("PRC-033"), "PRC-043")).issues).toEqual([
    { rule: "affiliation", id: "PRC-043" },
  ]);
});

test("p25 · seeker picks snake through a replenished public bank and only the active seat can take one", () => {
  let state = startDraft(4, stock, 11);
  const order = [0, 1, 2, 3, 3, 2, 1, 0];
  for (const [i, seat] of order.entries()) {
    const pick = draftView(state, seat);
    expect(pick.options).toHaveLength(Math.min(3, 8 - i));
    expect(draftView(state, (seat + 1) % 4).options).toEqual(pick.options);
    expect(() => pickDraft(state, (seat + 1) % 4, pick.options[0])).toThrow();
    state = pickDraft(state, seat, pick.options[0]);
    expect(pick.pool).toHaveLength(i < 4 ? 0 : 1);
  }
  expect(state.pools.every((pool) => pool.length === 2)).toBe(true);
});

test("p25 · each draft pack passes in the printed direction and remains private until everyone picks", () => {
  let state = startDraft(4, stock, 482);
  for (const seat of [...state.seats]) state = pickDraft(state, seat, state.bank[0]);
  for (const [round, size] of [6, 9, 12, 15].entries()) {
    const neighbor = round % 2 === 0 ? 1 : 3;
    const expected = draftView(state, neighbor).options.slice(1);
    expect(draftView(state, 0).options).toHaveLength(size);
    for (const id of state.packs.flat()) {
      const card = registrationCards.get(id)!;
      if (round === 0) expect(card.type).toBe("agent");
      else expect(Math.ceil(card.pips! / 2)).toBe(4 - round);
    }
    for (let i = 0; i < size; i++) {
      for (let seat = 0; seat < 4; seat++) {
        const option = draftView(state, seat).options[0];
        state = pickDraft(state, seat, option);
        if (seat === 0) {
          expect(draftView(state, 0).options).toEqual([]);
          expect(() => pickDraft(state, 0, option)).toThrow();
        }
      }
      if (i === 0) expect(draftView(state, 0).options).toEqual(expected);
    }
  }
  expect(draftView(state, 0).complete).toBe(true);
  for (const pool of state.pools) {
    expect(pool).toHaveLength(44);
    const draft = [pool[0], ...pool.slice(2, 38)];
    expect(inspectDeck(draft, { mode: "draft", pool }).issues).toEqual([]);
  }
});

test("p25 · drafted copies can exceed constructed limits and ignore pips, within their own pool", () => {
  const draft = [
    "PRC-002",
    ...Array<string>(6).fill("PRC-016"),
    ...Array<string>(30).fill("PRC-043"),
  ];
  const pool = [...draft, "PRC-001", ...Array<string>(6).fill("PRC-034")];
  expect(inspectDeck(draft).issues.map((i) => i.rule)).toContain("copies");
  expect(inspectDeck(draft, { mode: "draft", pool }).issues).toEqual([]);
  expect(inspectDeck(draft, { mode: "draft", pool: pool.with(7, "PRC-033") }).issues).toEqual([
    { rule: "pool", id: "PRC-043" },
  ]);
  expect(inspectDeck(draft, { mode: "draft", pool: pool.slice(1) }).issues[0].rule).toBe("pool");
  expect(() =>
    startDraft(
      4,
      stock.filter((id) => id !== "PRC-009"),
      0,
    ),
  ).toThrow(/pile/);
});

test("p24 · custom matches deal only a fully implemented, legal list and never change starter networks", () => {
  const first = { ids: list.with(list.indexOf("PRC-027"), "PRC-030") };
  const second = { ids: list };
  const game = createRegisteredGame([first, second], { seed: 55, firstPlayer: 0 });
  expect(game.cardPool).toBe("registered");
  for (const seat of [0, 1] as const) {
    const player = game.players[seat];
    const ids = [player.seeker, ...player.council, ...player.network].map((c) => c.def);
    expect(ids.sort()).toEqual([first, second][seat].ids.toSorted());
  }
  expect(
    createRegisteredGame([{ ids: list.with(0, "PRC-004") }, second]).players[0].seeker.def,
  ).toBe("PRC-004");
  expect(() => createRegisteredGame([{ ids: list.with(0, "PRC-999") }, second])).toThrow(
    "Illegal registration: unknown",
  );
  expect(() => createRegisteredGame([{ ids: list.slice(1) }, second])).toThrow(
    "Illegal registration",
  );
});

test("pp13,24 · registered games finish and replay through public moves", () => {
  const linza = { ids: list.with(list.indexOf("PRC-027"), "PRC-030") };
  const geel = { ids: list.with(list.indexOf("PRC-016"), "PRC-017") };
  const begin = () => createRegisteredGame([linza, geel], { seed: 55, firstPlayer: 0 });
  let state = begin();
  const moves: string[] = [];
  while (state.winner === null && moves.length < 2500) {
    const view = projectGame(state, state.actor);
    const move = chooseBotMove(view, "balanced", () => 0.23);
    if (!move) throw new Error("Missing registered move in " + view.phase);
    moves.push(move.id);
    state = applyMove(state, state.actor, move.id);
  }
  expect(state.winner).not.toBeNull();
  const replay = moves.reduce((s, id) => applyMove(s, s.actor, id), begin());
  expect(replay).toEqual(state);
});

// Combine full draft pools, bot decisions and legal alternatives. An even
// seed uses only bots with fixed tie breaks, so toggle loops are reproducible.
const matches = Number(process.env.HUBWORLD_DRAFT_MATCHES ?? 4);
if (!Number.isSafeInteger(matches) || matches <= 0)
  throw new RangeError("Invalid draft match count");
for (let seed = 1; seed <= matches; seed++) {
  test("pp13–25 · a complete two-seat draft replays from every saved choice, seed " + seed, () => {
    let n = seed * 31 + 1;
    const random = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    function pick<T>(options: readonly T[]) {
      return options[Math.floor(random() * options.length)];
    }
    let draft = startDraft(2, stock, seed * 401 + 761);
    while (!draftView(draft, 0).complete) {
      for (const seat of [0, 1]) {
        const view = draftView(draft, seat);
        if (view.canPick) draft = pickDraft(draft, seat, pick(view.options));
      }
    }
    function register(seat: Seat): RegisteredDeck {
      const pool = draftView(draft, seat).pool;
      return { ids: [pool[0], ...pool.slice(2, 38)], format: { mode: "draft", pool } };
    }
    let state = createRegisteredGame([register(0), register(1)], {
      seed: seed * 857 + 300,
      firstPlayer: seed % 2 === 0 ? 0 : 1,
    });
    for (let i = 0; state.winner === null; i++) {
      const actor = state.actor;
      const view = projectGame(state, actor);
      if (i >= 5000 || !view.moves.length)
        throw new Error(
          "No progress during " + view.phase + " / " + view.prompt + " after " + i + " moves",
        );
      expect(new Set(view.moves.map((m) => m.id)).size).toBe(view.moves.length);
      const automatic = getAutomaticPass(state);
      if (automatic) expect(view.moves).toEqual([automatic]);
      const strategy = (["warden", "balanced", "raider"] as const)[(seed + actor) % 3];
      let move = automatic ?? chooseBotMove(view, strategy, () => 0.23);
      if (!automatic && seed % 2 && random() < 0.83) {
        const fresh = view.moves.filter((m) => !m.selected);
        if (fresh.length)
          move =
            fresh.find((m) => ["effect:pay", "effect:divide"].includes(m.id)) ??
            pick(
              fresh.filter((m) =>
                ["rush", "ability", "trigger", "payBarrier", "take"].includes(m.kind),
              ),
            ) ??
            pick(fresh);
      }
      if (!move) throw new Error("No choice in " + view.phase);
      const next = applyMove(state, actor, move.id);
      const replay = applyMove(JSON.parse(JSON.stringify(state)), actor, move.id);
      expect(JSON.parse(JSON.stringify(replay))).toEqual(JSON.parse(JSON.stringify(next)));
      state = next;
    }
    expect(projectGame(state, 0).winner).toBe(projectGame(state, 1).winner);
  });
}
