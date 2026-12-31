import { expect, it } from "vitest";
import { prepareLimitedBestOfOne, registerLimitedDeck, sideboardLimitedDeck } from "./index.ts";
import type { LimitedDeck } from "./index.ts";

const poro = "ogn-013-298",
  rune = "ogn-007-298",
  field = "ogn-278-298",
  jinx = "ogn-030-298",
  monk = "ogn-257-298";
const copies = (id: string, count: number) => Array<string>(count).fill(id);
function deck(size: number): LimitedDeck {
  return {
    domains: ["fury"],
    main: copies(poro, size),
    runes: copies(rune, 12),
    battlefields: [null, null, null],
  };
}

for (const [format, minimum] of [
  ["sealed", 25],
  ["draft", 20],
] as const) {
  it(`${format} permits pool copies above three, external basic runes, blanks, and no legend or champion`, () => {
    const selected = deck(minimum);
    const pool = { format, bestOf: 1 as const, cards: [...selected.main, field, field, rune] };
    const registration = registerLimitedDeck(pool, selected);
    expect(registration.sideboard).toEqual([field, field]);
    expect(
      registerLimitedDeck({ ...pool, bestOf: 3 }, { ...selected, battlefields: [] }).sideboard,
    ).toEqual([field, field]);
    expect(() => registerLimitedDeck(pool, deck(minimum - 1))).toThrow(`at least ${minimum}`);
    expect(() => registerLimitedDeck(pool, deck(minimum + 1))).toThrow("pool copy");
    expect(() => registerLimitedDeck(pool, { ...selected, runes: copies(rune, 11) })).toThrow(
      "12 runes",
    );
    expect(() =>
      registerLimitedDeck(pool, { ...selected, battlefields: [field, field, field] }),
    ).toThrow("pool copy");
    expect(() =>
      registerLimitedDeck(pool, { ...selected, main: [...selected.main.slice(1), "unl-220-219"] }),
    ).toThrow("pool copy");
    expect(() =>
      registerLimitedDeck(pool, { ...selected, runes: copies("ogn-126-298", 12) }),
    ).toThrow("domain identity");
  });
  it(`${format} counts a nonmatching champion toward the minimum and validates every domain`, () => {
    const chosen = {
      ...deck(minimum - 1),
      domains: ["calm", "body", "fury"] as const,
      legend: monk,
      champion: jinx,
    };
    const pool = { format, bestOf: 3 as const, cards: [...chosen.main, monk, jinx] };
    expect(registerLimitedDeck(pool, chosen).sideboard).toEqual([]);
    expect(() =>
      registerLimitedDeck(pool, { ...chosen, domains: ["calm", "body", "order"] }),
    ).toThrow("domain identity");
    expect(() =>
      registerLimitedDeck(pool, { ...chosen, domains: ["fury", "calm", "body", "order"] }),
    ).toThrow("domains");
    expect(() => registerLimitedDeck(pool, { ...chosen, champion: poro })).toThrow("Champion Unit");
  });
}

it("Sealed sideboarding can grow the deck and replace domains, champion, legend and runes from the same pool", () => {
  const start = {
    ...deck(24),
    domains: ["fury", "chaos"] as const,
    legend: "ogn-251-298",
    champion: jinx,
  };
  const gear = "sfd-190-221",
    hourglass = "ogn-077-298";
  const pool = {
    format: "sealed" as const,
    bestOf: 3 as const,
    cards: [...start.main, start.legend, jinx, ...copies(gear, 25), hourglass, field],
  };
  const initial = registerLimitedDeck(pool, start);
  const next: LimitedDeck = {
    domains: ["calm", "mind"],
    main: [...copies(gear, 25), hourglass],
    runes: copies("ogn-042-298", 12),
    battlefields: [field],
  };
  const changed = sideboardLimitedDeck(initial, next);
  expect(changed.deck.main).toHaveLength(26);
  expect(changed.sideboard).toEqual([...start.main, start.legend, jinx]);
  expect(initial.deck.champion).toBe(jinx);
  expect(sideboardLimitedDeck(changed, start)).toEqual(initial);
  expect(() => registerLimitedDeck({ ...pool, bannedNames: ["Zhonya's Hourglass"] }, next)).toThrow(
    "Banned in this Limited format",
  );
});

it("best-of-one Limited selects from the three registered slots and skips the sideboard exchange", () => {
  const start = { ...deck(20), battlefields: [null, field, null] };
  const pool = {
    format: "draft" as const,
    bestOf: 1 as const,
    cards: [...start.main, field, poro],
  };
  const initial = registerLimitedDeck(pool, start);
  const selected = new Set<string | null>();
  for (const seed of [1, 12345, 7654321, 983421, 2147483647]) {
    const opening = prepareLimitedBestOfOne(initial, seed);
    expect(opening).toEqual(prepareLimitedBestOfOne(initial, seed));
    expect(opening.deck).toEqual(start);
    selected.add(opening.battlefield);
  }
  expect(selected).toEqual(new Set([null, field]));
  expect(() => sideboardLimitedDeck(initial, deck(21))).toThrow("no sideboarding step");
  expect(() => registerLimitedDeck(pool, { ...start, battlefields: [null] })).toThrow(
    "three battlefields",
  );
});

it("unrelated signature copies require every printed domain and consume one pool copy each", () => {
  const storm = "ogn-250-298";
  const selected: LimitedDeck = {
    ...deck(20),
    domains: ["fury", "body", "calm"],
    legend: monk,
    champion: jinx,
    main: [...copies(storm, 5), ...copies(poro, 19)],
  };
  const pool = {
    format: "sealed" as const,
    bestOf: 3 as const,
    cards: [...selected.main, monk, jinx],
  };
  expect(registerLimitedDeck(pool, selected).sideboard).toEqual([]);
  const missingBody = { ...selected, legend: undefined, domains: ["fury", "calm"] as const };
  expect(() => registerLimitedDeck(pool, missingBody)).toThrow("Outside Limited domain");
  expect(() => registerLimitedDeck(pool, { ...selected, main: [...selected.main, jinx] })).toThrow(
    "pool copy",
  );
  expect(() =>
    registerLimitedDeck(pool, { ...selected, main: [...selected.main, "nonexistent-promo"] }),
  ).toThrow("Unknown Riftbound card");
});
