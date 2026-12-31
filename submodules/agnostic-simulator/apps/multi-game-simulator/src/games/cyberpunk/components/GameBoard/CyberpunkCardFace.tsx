import type { CardDefinition } from "@tcg/cyberpunk-types";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { CardFace, type SimulatorEntityVisualProps } from "@tcg/simulator-ui";
import type { CardFaceProps } from "@tcg/simulator-ui/components/CardFace";
import classes from "./CyberpunkCardFace.module.css";

export interface CardPreviewDetails {
  name?: string;
  cardType?: string | null;
  cost?: number | null;
  effectiveCost?: number | null;
  power?: number | null;
  effectivePower?: number | null;
  classifications?: readonly string[];
  keywords?: readonly string[];
  rules?: readonly string[];
  costEffects?: readonly { label: string; detail: string }[];
  activeEffects?: readonly { label: string; detail: string }[];
  hasSellTag?: boolean;
}

export function cyberpunkCardEntity({
  name,
  imageUrl,
  backImageUrl,
  face = "public",
  cardType,
}: {
  name?: string;
  imageUrl?: string;
  backImageUrl?: string;
  face?: SimulatorEntity["face"];
  cardType?: string | null;
}): SimulatorEntity {
  return {
    id: name || "card",
    title: name || "Card",
    subtitle: cardType ?? "",
    face,
    imageUrl,
    backImageUrl,
    ownerId: "viewer",
    kind: "card",
    states: [],
    stats: [],
    traits: [],
  };
}

/** Use the catalog's printed identity before a card has a match instance. */
export function cyberpunkCatalogCardProps(
  card: CardDefinition | undefined,
  name = card?.displayName,
) {
  return {
    entity: cyberpunkCardEntity({ name, imageUrl: card?.imageUrl, cardType: card?.type }),
    details: card
      ? {
          name: card.displayName,
          cardType: card.type,
          cost: card.cost,
          power: card.power,
          classifications: card.classifications,
          keywords: card.keywords,
          hasSellTag: card.hasSellTag,
          rules: card.rulesText ? [card.rulesText] : [],
        }
      : undefined,
  };
}

export function cyberpunkPrintedDetails(entity: SimulatorEntity): CardPreviewDetails {
  if (entity.face === "hidden") return {};
  const stat = (label: string) => entity.stats.find((stat) => stat.label === label);
  const cost = stat("Cost");
  const power = stat("Power");
  const number = (value: string | undefined) =>
    value === undefined || !Number.isFinite(Number(value)) ? undefined : Number(value);
  return {
    name: entity.title,
    cardType: entity.subtitle,
    cost: number(cost?.baseValue ?? cost?.value),
    effectiveCost: number(stat("Effective Cost")?.value ?? cost?.value),
    power: number(power?.baseValue ?? power?.value),
    effectivePower: number(stat("Effective Power")?.value ?? power?.value),
    classifications: entity.traits,
    rules: entity.details?.rules.map((rule) => rule.text || rule.label || ""),
    activeEffects: entity.activeEffects,
    hasSellTag: entity.decorations?.some((item) => item.id === "sell-tag"),
  };
}

export function CyberpunkCardFace({
  details,
  ...props
}: CardFaceProps & { details?: CardPreviewDetails }) {
  return (
    <CardFace
      as="div"
      fill
      embedded
      fullImageChrome="edge-to-edge"
      {...props}
      renderTextFace={(entity) => (
        <PrintedCard
          details={
            details
              ? {
                  ...details,
                  name: details.name || entity.title,
                  cardType: details.cardType ?? entity.subtitle,
                }
              : cyberpunkPrintedDetails(entity)
          }
        />
      )}
    />
  );
}

/** Card surfaces outside the match animation tree also use Cyberpunk print. */
export function CyberpunkCardVisual({
  entity,
  density,
  className,
  faceProps,
}: SimulatorEntityVisualProps) {
  const face = (
    <CyberpunkCardFace entity={entity} density={density} embedded={false} {...faceProps} />
  );
  return className ? <div className={className}>{face}</div> : face;
}

function PrintedCard({ details }: { details: CardPreviewDetails }) {
  const stat = (label: string, printed?: number | null, effective?: number | null) => {
    const current = effective ?? printed;
    if (current == null) return null;
    return printed != null && printed !== current
      ? `${label} ${printed} → ${current}`
      : `${label} ${current}`;
  };
  const stats = [
    details.cardType,
    stat("Cost", details.cost, details.effectiveCost),
    stat("Power", details.power, details.effectivePower),
    details.hasSellTag ? "Sell tag" : null,
  ].filter(Boolean);
  const traits = [
    ...new Set([
      ...(details.classifications ?? []),
      ...(details.keywords ?? []).map(formatRuleLabel),
    ]),
  ];
  const effects = [...(details.costEffects ?? []), ...(details.activeEffects ?? [])];
  return (
    <div className={classes.printed}>
      <strong>{details.name || "Card"}</strong>
      {stats.length > 0 && (
        <div className={classes.stats}>
          {stats.map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
      )}
      {traits.length > 0 && <span className={classes.traits}>{traits.join(" / ")}</span>}
      {details.rules?.map((rule, index) => (
        <p key={index}>{rule}</p>
      ))}
      {effects.map((effect) => (
        <small key={effect.label + effect.detail}>{effect.detail}</small>
      ))}
    </div>
  );
}

function formatRuleLabel(rule: string): string {
  return rule
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/-/g, " ")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

export function cyberpunkZoneCardDetails(
  card: Omit<CardPreviewDetails, "rules"> & {
    rulesText?: string | null;
    effectiveRules?: readonly string[];
  },
): CardPreviewDetails {
  const keywords = card.keywords ?? [];
  const effectiveRules = card.effectiveRules ?? [];
  return {
    name: card.name,
    cardType: card.cardType,
    cost: card.cost,
    effectiveCost: card.effectiveCost,
    power: card.power,
    effectivePower: card.effectivePower,
    classifications: card.classifications,
    keywords: card.keywords,
    rules: [
      ...keywords.map(formatRuleLabel),
      ...(card.rulesText ? [card.rulesText] : []),
      ...effectiveRules
        .filter((rule) => !keywords.includes(rule))
        .map((rule) => `Effective: ${formatRuleLabel(rule)}.`),
    ],
    costEffects: card.costEffects,
    activeEffects: card.activeEffects,
    hasSellTag: card.hasSellTag,
  };
}
