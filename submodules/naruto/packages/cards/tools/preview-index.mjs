// Public lookup data follows the reviewed runtime, including all retained
// overrides. Never include a raw provider payload or an image location.
export function previewIndex(cards) {
  return {
    schemaVersion: 1,
    cards: cards.map((card) => ({
      id: card.id,
      set: card.set,
      number: card.number,
      rarity: card.rarity,
      cardType: card.cardType,
      color: card.color,
      nameEn: card.nameEn,
      damage: card.damage,
      power: card.power,
      health: card.health,
      life: card.life,
      traits: card.traits,
      skills: card.skills.map(({ labels, text }) => ({ labels, text })),
      support: card.support
        ? {
            name: card.support.name,
            text: card.support.text,
            timing: card.support.timing,
            cost: card.support.cost,
          }
        : null,
    })),
  };
}
