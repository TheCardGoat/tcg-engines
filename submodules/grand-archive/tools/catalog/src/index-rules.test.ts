import { expect, it } from "vitest";
import { changedIndexRules } from "./index.ts";

const first = { title: "", description: "Choose one.", date_added: "2026-12-18" };
const second = { title: "Errata", description: "Draw one.", date_added: "2026-12-19" };
const edition = { uuid: "E", effect: null, effect_raw: null };
const card = { uuid: "A", rule: [first, second], editions: [edition] };
const baseline = { cards: [card] };

it("compares edition and ruling changes by ID even when canonical card text stays the same", () => {
  const revision = {
    cards: [
      {
        ...card,
        rule: [first, { ...second, description: "Draw two." }],
        editions: [{ ...edition, effect: "New", effect_raw: "New" }],
      },
    ],
  };
  expect(changedIndexRules(baseline, revision)).toEqual(["printing/A/E", "ruling/A"]);
  expect(changedIndexRules(revision, baseline)).toEqual(["printing/A/E", "ruling/A"]);
  expect(changedIndexRules(baseline, { cards: [{ ...card, rule: [] }] })).toEqual(["ruling/A"]);
  expect(changedIndexRules(baseline, { cards: [{ ...card, rule: [second, first] }] })).toEqual([]);
});

it("rejects a partial rule capture", () => {
  expect(() => changedIndexRules(baseline, { cards: [] })).toThrow("Empty Index");
  expect(() => changedIndexRules(baseline, { cards: [{ ...card, rule: undefined }] })).toThrow(
    "A.rule",
  );
  expect(() =>
    changedIndexRules(baseline, { cards: [{ ...card, editions: [{ uuid: "E" }] }] }),
  ).toThrow("E.effect_raw");
});
