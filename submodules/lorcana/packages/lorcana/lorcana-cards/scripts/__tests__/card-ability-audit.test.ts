import { describe, expect, test } from "bun:test";
import type { AbilityDefinition, CharacterCard } from "@tcg/lorcana-types";
import {
  classificationShift,
  duoShift,
  shift,
  temporaryShift,
} from "../../src/helpers/abilities/shift";
import { mingLeeOverprotectiveParent } from "../../src/cards/013/characters/049-ming-lee-overprotective-parent";
import { meridaWispConjurer } from "../../src/cards/013/characters/050-merida-wisp-conjurer";
import { quackerjackLoonyToymaker } from "../../src/cards/013/characters/147-quackerjack-loony-toymaker";
import { monstroInfamousWhale } from "../../src/cards/008/characters/064-monstro-infamous-whale";
import { analyzeCards } from "../smoke-test/analysis";
import { hasDirectAbilityMatch } from "../smoke-test/entry-analysis";
import { normalizeEntry } from "../smoke-test/utils";

function categories(card: CharacterCard) {
  return analyzeCards([card], new Map(), { canonicalParity: true }).findings.map((x) => x.category);
}

describe("checking structured trigger conditions", () => {
  test("a combined timing must still account for both events", () => {
    expect(categories(quackerjackLoonyToymaker)).toEqual([]);
    const abilities = quackerjackLoonyToymaker.abilities?.map(
      (a): AbilityDefinition =>
        a.type === "triggered" ? { ...a, trigger: { ...a.trigger, events: ["play"] } } : a,
    );
    expect(categories({ ...quackerjackLoonyToymaker, abilities })).toContain(
      "trigger-timing-mismatch",
    );
  });

  test("a Shift on this card is a play event with a restricted subject", () => {
    expect(categories(mingLeeOverprotectiveParent)).toEqual([]);
    const abilities = mingLeeOverprotectiveParent.abilities?.map(
      (a): AbilityDefinition =>
        a.type === "triggered" ? { ...a, trigger: { ...a.trigger, on: "SELF" } } : a,
    );
    expect(categories({ ...mingLeeOverprotectiveParent, abilities })).toContain(
      "trigger-subject-mismatch",
    );
  });

  test("another character entering play needs the correct turn and subject", () => {
    expect(categories(meridaWispConjurer)).toEqual([]);
    const abilities = meridaWispConjurer.abilities?.map(
      (a): AbilityDefinition =>
        a.type === "triggered" && a.name === "BECKON"
          ? { ...a, trigger: { ...a.trigger, restrictions: [], on: "SELF" } }
          : a,
    );
    expect(categories({ ...meridaWispConjurer, abilities })).toContain("trigger-subject-mismatch");
    const noGate = meridaWispConjurer.abilities?.map(
      (a): AbilityDefinition =>
        a.type === "triggered" ? { ...a, trigger: { ...a.trigger, restrictions: [] } } : a,
    );
    expect(categories({ ...meridaWispConjurer, abilities: noGate })).toContain(
      "trigger-like-family-mismatch",
    );
  });

  test("distinguishes an additional labeled shortcut from a leaked name", () => {
    expect(categories(monstroInfamousWhale)).toEqual([]);
    const abilities = monstroInfamousWhale.abilities?.map((a) =>
      a.name === "FULL BREACH" ? { ...a, name: "FULL BREACH Choose and discard" } : a,
    );
    expect(categories({ ...monstroInfamousWhale, abilities })).toContain("ability-name-leak");
  });
});

describe("checking Shift", () => {
  test("requires the printed class, duration and cost", () => {
    const entry = normalizeEntry("Temporary Red Panda Shift 2 {I}", "(You may pay 2 {I}.)");
    expect(hasDirectAbilityMatch(entry, [temporaryShift("Red Panda", 2, "classification")])).toBe(
      true,
    );
    for (const ability of [
      classificationShift("Red Panda", 2),
      temporaryShift("Red Panda", 4, "classification"),
      temporaryShift("Animal", 2, "classification"),
      shift(2),
    ]) {
      expect(hasDirectAbilityMatch(entry, [ability])).toBe(false);
    }
  });

  test("requires both named characters for Duo Shift", () => {
    const entry = normalizeEntry(
      "Duo Shift 0 {I}",
      "(You may play this on two of your characters, one named A and one named B.)",
    );
    expect(hasDirectAbilityMatch(entry, [duoShift(["A", "B"], 0)])).toBe(true);
    expect(hasDirectAbilityMatch(entry, [duoShift(["A", "C"], 0)])).toBe(false);
  });

  test("checks the printed allowed card type and name", () => {
    const entry = normalizeEntry(
      "Potato Shift 5 {I}",
      "(You may play this on one of your items named Potato.)",
    );
    const base = {
      type: "keyword",
      keyword: "Shift",
      cost: { ink: 5 },
      shiftTarget: "Potato",
    } satisfies AbilityDefinition;
    expect(hasDirectAbilityMatch(entry, [{ ...base, shiftTargetCardType: "item" }])).toBe(true);
    expect(hasDirectAbilityMatch(entry, [base])).toBe(false);
    expect(
      hasDirectAbilityMatch(entry, [
        { ...base, shiftTargetCardType: "item", shiftTarget: "Apple" },
      ]),
    ).toBe(false);
  });
});
