import { readFileSync } from "node:fs";
import { deserialize } from "node:v8";
import { registerCards } from "../../../cards/src/runtime-catalog.ts";

// The watchdog parent already loaded every source definition. A structured
// copy keeps the full catalog, alias resolution and child-only mutations while
// avoiding thousands of file reads per probe. Standalone runs load the sources.
const count = process.env.OP_FIXTURE_CARD_COUNT;
if (count === undefined) {
  await import("../../../cards/src/index.ts");
} else {
  const cards: unknown = deserialize(readFileSync(0));
  if (
    !Array.isArray(cards) ||
    !cards.length ||
    cards.length !== Number(count) ||
    cards.some((card) => !card || typeof card.id !== "string" || !Array.isArray(card.printings))
  ) {
    throw new Error("Incomplete One Piece fixture catalog");
  }
  registerCards(cards);
}
