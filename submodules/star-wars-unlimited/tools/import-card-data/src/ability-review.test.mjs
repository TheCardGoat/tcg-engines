import assert from "node:assert/strict";
import { test } from "node:test";
import { abilityReview } from "./ability-review.mjs";

test("keyword and matching trigger do not hide an unstructured second side", () => {
  const cards = [
    {
      id: "1",
      text: "Raid 1 (A reminder, with punctuation.)\nOn Attack: Draw.",
      deployBox: "An additional instruction.",
      abilities: [
        { kind: "keyword", text: "Raid" },
        { kind: "triggered", text: "On Attack: Draw.", effects: [{ type: "draw" }] },
      ],
    },
    { id: "2", text: "Several instructions." },
    {
      id: "3",
      text: "Ready 2\nWhen Played: Draw.",
      abilities: [{ kind: "keyword", text: "Ready" }],
    },
    {
      id: "4",
      text: "Hidden, Sentinel",
      abilities: [
        { kind: "keyword", text: "Hidden" },
        { kind: "keyword", text: "Sentinel" },
      ],
    },
    { id: "5" },
  ];
  assert.deepEqual(abilityReview(cards), {
    total: 5,
    rows: [
      { id: "1", label: "line-review", unaligned: ["deployBox/1"] },
      { id: "2", label: "no-abilities", unaligned: ["text/1"] },
      { id: "3", label: "keyword-or-empty", unaligned: ["text/2"] },
    ],
  });
  assert.throws(() => abilityReview([...cards, cards[0]]), /repeated/);
  assert.throws(() => abilityReview([]), /Empty/);
});

test("a label with empty effects still needs review", () => {
  const row = {
    id: "1",
    epicAction: "Epic Action: Deploy.",
    abilities: [{ text: "Epic Action: Deploy.", kind: "action", effects: [] }],
  };
  assert.equal(abilityReview([row]).rows[0].label, "keyword-or-empty");
  row.abilities[0].effects.push({ type: "deploy" });
  assert.equal(abilityReview([row]).rows.length, 0);
});
