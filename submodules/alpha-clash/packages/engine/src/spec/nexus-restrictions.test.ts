import { expect, it } from "vite-plus/test";
import { getCard, hasCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { HUNTERS_DECK } from "../testing/index.ts";
import { validateDeckForCatalog } from "../state.ts";
import { staged } from "./nexus-helpers.ts";

const catalog = new Map(stagedCardData.map((c) => [c.id, c]));
function check(contenderId: string, cardId: string) {
  return validateDeckForCatalog(
    { contenderId, deckIds: HUNTERS_DECK.map((c) => c.id), sideboardIds: [cardId] },
    (id) => catalog.get(id) ?? getCard(id),
  );
}
it.each([
  [9, "destroyer", 72, 35],
  [33, "savior", "ac-ac7-072", 72],
  [43, "sentinel", 35, 72],
  [84, "destroyer", 72, 35],
  [85, "destroyer", 72, 35],
  [113, "sentinel", 35, 72],
  [164, "savior", "ac-ac7-072", 72],
  [177, "destroyer", 72, 35],
  [179, "progenitor", 35, 72],
  [189, "harbinger", 72, 35],
] as const)(
  "100.2g checks a staged %i against %s on a Contender during construction",
  (n, _s, valid, wrong) => {
    const id = staged(n).id;
    expect(hasCard(id)).toBe(false);
    expect(check(typeof valid === "string" ? valid : staged(valid).id, id)).toBeNull();
    expect(check(staged(wrong).id, id)).toMatch(/100.2g/);
  },
);
