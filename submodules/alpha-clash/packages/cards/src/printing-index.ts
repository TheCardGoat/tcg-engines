/** Resolve all presentation and older deck IDs to their canonical definition. */
export function indexCatalog<
  T extends { readonly id: string; readonly printings?: readonly { readonly id: string }[] },
>(cards: readonly T[]): ReadonlyMap<string, T> {
  const index = new Map<string, T>(cards.map((card) => [card.id, card]));
  for (const card of cards) {
    for (const printing of card.printings ?? []) {
      const prior = index.get(printing.id);
      if (prior && prior.id !== card.id)
        throw new Error(`Printing ${printing.id} belongs to both ${prior.id} and ${card.id}`);
      index.set(printing.id, card);
    }
  }
  return index;
}
