import { TOKEN_PRINTINGS } from "@tcg/gundam-token-data";
import type { CardEffect, TokenSpec, UnitCard } from "@tcg/gundam-types";

/** Infer a printing only when every gameplay field matches one simple Unit token.
 * Tokens with additional effects require an explicit reference from the card.
 */
function findPrinting(spec: TokenSpec): UnitCard | undefined {
  if (spec.printedCardNumber) return TOKEN_PRINTINGS[spec.printedCardNumber];
  if (spec.cantTargetPlayer || spec.restrictions?.length) return undefined;
  const keywords = spec.keywordEffects ?? [];
  const matches = Object.values(TOKEN_PRINTINGS).filter(
    (card): card is UnitCard =>
      card !== undefined &&
      card.name === spec.name &&
      card.ap === spec.ap &&
      card.hp === spec.hp &&
      !card.effects?.length &&
      card.traits.length === spec.traits.length &&
      card.traits.every((trait, index) => trait === spec.traits[index]) &&
      card.keywordEffects.length === keywords.length &&
      card.keywordEffects.every(
        ({ keyword, value }, index) =>
          keyword === keywords[index]?.keyword && value === keywords[index]?.value,
      ),
  );
  return matches.length === 1 ? matches[0] : undefined;
}

/**
 * Build the runtime Unit definition shared by the authoritative engine and
 * live viewers hydrating a serialized token. Gameplay fields always come
 * from TokenSpec. A printed token contributes only presentation metadata.
 */
export function buildTokenUnitDefinition(
  tokenSpec: TokenSpec,
  syntheticId: string,
  printed: UnitCard | undefined = findPrinting(tokenSpec),
): UnitCard {
  const cardNumber = printed?.cardNumber ?? tokenSpec.printedCardNumber ?? syntheticId;
  const canonicalId = cardNumber.replace(/[-_]p\d+$/i, "");
  const printing = printed?.printings[0];

  return {
    cardNumber,
    canonicalId,
    slug: `token-${cardNumber.toLowerCase()}`,
    printings: [
      {
        id: printing?.id ?? cardNumber,
        artId: printing?.artId ?? canonicalId,
        setCode: printing?.setCode ?? printing?.set?.code ?? "TOKEN",
        collectorNumber: printing?.collectorNumber ?? cardNumber,
        cardNumber: printing?.cardNumber ?? cardNumber,
        set: printing?.set ?? { code: "TOKEN", name: "Token" },
        rarity: printing?.rarity ?? "common",
        finish: printing?.finish ?? "standard",
        imageUrl: printing?.imageUrl ?? printed?.imageUrl ?? "",
        sourceImageUrl: printing?.sourceImageUrl ?? printed?.sourceImageUrl,
        productName: printing?.productName,
      },
    ],
    name: tokenSpec.name,
    type: "unit",
    cost: 0,
    traits: [...tokenSpec.traits],
    level: 0,
    keywordEffects: tokenSpec.keywordEffects?.map((entry) => ({ ...entry })) ?? [],
    rarity: "common",
    ap: tokenSpec.ap,
    hp: tokenSpec.hp,
    effect: printed?.effect ?? tokenDisplayText(tokenSpec),
    effects: tokenEffects(tokenSpec),
  };
}

function tokenEffects(tokenSpec: TokenSpec): CardEffect[] {
  const effects: CardEffect[] = [];
  if (tokenSpec.cantTargetPlayer) {
    effects.push({
      type: "constant",
      activation: {},
      directives: [{ action: { action: "cantTargetPlayer", whose: "opponent" } }],
      sourceText: "This Unit can't choose the enemy player as its attack target.",
    });
  }
  if (tokenSpec.restrictions?.length) {
    effects.push({
      type: "constant",
      activation: {},
      directives: [
        {
          action: {
            action: "restrictUnit",
            target: { owner: "self", cardType: "unit", count: 1 },
            restrictions: [...tokenSpec.restrictions],
          },
        },
      ],
      sourceText: "This Unit has static token restrictions.",
    });
  }
  return effects;
}

function tokenDisplayText(tokenSpec: TokenSpec): string {
  const text: string[] = [];
  if (tokenSpec.cantTargetPlayer) {
    text.push("This Unit can't choose the enemy player as its attack target.");
  }
  if (
    tokenSpec.restrictions?.includes("cannotSetActive") &&
    tokenSpec.restrictions.includes("cannotPairPilot")
  ) {
    text.push("This Unit can't be set as active or paired with a Pilot.");
  } else {
    if (tokenSpec.restrictions?.includes("cannotSetActive")) {
      text.push("This Unit can't be set as active.");
    }
    if (tokenSpec.restrictions?.includes("cannotPairPilot")) {
      text.push("This Unit can't be paired with a Pilot.");
    }
  }
  if (tokenSpec.restrictions?.includes("cannotAttack")) text.push("This Unit can't attack.");
  return text.join(" ") || "-";
}
