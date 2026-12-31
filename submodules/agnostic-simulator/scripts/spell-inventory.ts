export function spellInventory(
  cards: readonly { id: string; kind: string }[],
  definitions: readonly { id: string; printings: readonly string[] }[],
) {
  const canonicalByPrinting = new Map(
    definitions.flatMap((card) => card.printings.map((id) => [id, card.id] as const)),
  );
  const byId = new Map(cards.map((card) => [card.id, card]));
  const ids = new Set<string>();
  const errors: string[] = [];
  for (const card of cards) {
    if (card.kind !== "spell") continue;
    const id = canonicalByPrinting.get(card.id);
    if (!id || byId.get(id)?.kind !== "spell")
      errors.push(`Spell printing ${card.id} does not resolve to a canonical spell`);
    else ids.add(id);
  }
  return { ids, errors };
}
