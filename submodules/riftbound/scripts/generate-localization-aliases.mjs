import { writeFile } from "node:fs/promises";
import { canonicalCards } from "../packages/cards/src/gameplay/definitions.ts";
// Display consumers must not import executable card behaviors to resolve reprints.
const aliases = Object.fromEntries(
  canonicalCards.flatMap((card) =>
    card.printings.filter((id) => id !== card.id).map((id) => [id, card.id]),
  ),
);
await writeFile(
  new URL("../packages/cards/src/locales/printing-aliases.json", import.meta.url),
  JSON.stringify(aliases, null, 2) + "\n",
);
