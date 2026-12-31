// Run after packing. Check the compiled entry points with the backend's Bun runtime.
// The engine's Vitest setup intentionally uses the editable source instead.
import assert from "node:assert/strict";
import { test } from "bun:test";
import { getAllCards, onePiecePrintingImageUrl } from "../../cards/dist/index.mjs";
import { OnePieceTestEngine } from "@tcg/op-engine";
import {
  getAllCards as authoredCards,
  onePiecePrintingImageUrl as authoredImage,
} from "../../cards/src/index.ts";

test("the card package includes the active definitions, printings and image inventory", () => {
  const cards = getAllCards();
  const built = new Map(cards.map((card) => [card.id, card]));
  const source = authoredCards();
  assert.ok(source.length > 0);
  assert.equal(cards.length, source.length);
  assert.equal(built.size, source.length);
  for (const card of source) {
    assert.deepEqual(built.get(card.id), card, "Stale card package entry " + card.id);
    for (const printing of card.printings) {
      assert.equal(onePiecePrintingImageUrl(printing), authoredImage(printing), printing.id);
    }
  }
});

test("the packaged OP18-005 counts only its controller's cards on that player's turn", () => {
  assert.match(import.meta.resolve("@tcg/op-engine"), /\/dist\/index\.mjs$/);
  const south = OnePieceTestEngine.create(
    { hand: ["OP18-005", "OP04-005"], activeDon: 4 },
    { character: ["OP18-005"] },
  ).asSouth();
  south.play("OP18-005");
  assert.equal(south.view().players.south.characters[0]?.power, 1000);
  south.play("OP04-005");
  assert.equal(south.view().players.south.characters[0]?.power, 2000);
  south.endTurn();
  assert.equal(south.view().players.south.characters[0]?.power, 0);
  assert.equal(south.view().players.north.characters[0]?.power, 1000);
});
