import { test } from "node:test";
import assert from "node:assert/strict";
import { spellInventory } from "./spell-inventory.ts";
test("alternate spell printings resolve to one canonical spell", () => {
  const result = spellInventory(
    [
      { id: "a", kind: "spell" },
      { id: "a-alt", kind: "spell" },
    ],
    [{ id: "a", printings: ["a", "a-alt"] }],
  );
  assert.deepEqual([...result.ids], ["a"]);
  assert.deepEqual(result.errors, []);
});
test("alternate spell kinds cannot evade a corrected non-spell canonical kind", () => {
  const result = spellInventory(
    [
      { id: "a", kind: "unit" },
      { id: "a-alt", kind: "spell" },
    ],
    [{ id: "a", printings: ["a", "a-alt"] }],
  );
  assert.equal(result.errors.length, 1);
  assert.equal(result.ids.size, 0);
});
