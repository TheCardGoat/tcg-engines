import { m } from "../../i18n/messages";
import { riftboundTextureUrl } from "./card-art";
import { domainColors as colors } from "./domain-colors";
import { RiftboundRulesText } from "./RiftboundRulesText";
import { formatRiftboundText } from "@tcg/riftbound-cards/display-text";
import { useRiftboundPresentation } from "./card-localization";
import { type ComponentProps } from "react";
import {
  CardFace,
  CARD_FACE_WIDTH,
  projectSimulatorEntityForFace,
  type SimulatorEntityVisualProps,
} from "@tcg/simulator-ui";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import "./riftbound-card-fallback.css";
import { mightFrameUrl } from "./RiftboundMightBadge";

export function cardRulesSource(entity: SimulatorEntity): string {
  if (entity.face === "hidden") return "";
  return entity.details
    ? entity.details.rules
        .map((rule) => rule.text ?? rule.label ?? "")
        .filter(Boolean)
        .join("\n")
    : "Rules text unavailable.";
}

export function cardText(entity: SimulatorEntity, locale = "en-US") {
  if (entity.face === "hidden") return { name: "Hidden card", type: "", stats: "", rules: "" };
  return {
    name: entity.title,
    type: [entity.subtitle, ...entity.traits].filter(Boolean).join(" · "),
    stats: entity.stats.map(({ label, value }) => `${label}: ${value}`).join(" · "),
    rules: formatRiftboundText(cardRulesSource(entity), locale),
  };
}

const typeNames: ReadonlyMap<string, () => string> = new Map([
  ["battlefield", m.battlefield],
  ["legend", m.legend],
  ["unit", m.unit],
  ["spell", m.spell],
  ["gear", m.gear],
  ["champion", m.champion],
  ["rune", m.rune],
  ["token", m.token],
]);

export const printedEnergyImage = "https://cdn.tcg.online/public/riftbound/icons/v1/energy_0.svg";
export function cardPresentation(entity: SimulatorEntity) {
  const stats = entity.face === "public" ? entity.stats : [];
  const number = (label: string) => {
    const value = stats.find((stat) => stat.label.toLowerCase() === label)?.value;
    return value === undefined || !Number.isFinite(Number(value)) ? undefined : Number(value);
  };
  const domain =
    entity.face === "public"
      ? entity.traits.find((trait) => colors[trait.toLowerCase()])
      : undefined;
  const printedMight = number("might");
  return {
    badges:
      entity.face === "public"
        ? [
            entity.subtitle,
            ...entity.traits.filter(
              (trait) => !colors[trait.toLowerCase()] && trait.toLowerCase() !== "colorless",
            ),
          ].filter(Boolean)
        : [],
    powerIcon: domain
      ? `https://cdn.tcg.online/public/riftbound/simulator/domains/${domain.toLowerCase()}.svg`
      : "https://cdn.tcg.online/public/riftbound/icons/v1/rune_rainbow.svg",
    powerLabel: domain ?? "Universal",
    energy: number("energy"),
    power: number("power"),
    might:
      printedMight === undefined
        ? undefined
        : Math.max(0, printedMight + (number("might adjustment") ?? 0)),
    accent: colors[domain?.toLowerCase() ?? ""] ?? "#877447",
    otherStats: stats
      .filter(
        (stat) =>
          !["energy", "power", "might", "might adjustment"].includes(stat.label.toLowerCase()),
      )
      .map((stat) => `${stat.label}: ${stat.value}`)
      .join(" · "),
  };
}

function RiftboundTextFace({
  entity,
  omitReminderText,
}: {
  entity: SimulatorEntity;
  omitReminderText: boolean;
}) {
  const { locale } = useRiftboundPresentation();
  const text = cardText(entity, locale);
  const presentation = cardPresentation(entity);
  return (
    <div className="riftbound-card-text">
      <div className="riftbound-text-costs">
        <div className="riftbound-text-cost-column">
          {presentation.energy !== undefined && (
            <span
              className="riftbound-text-energy"
              role="img"
              aria-label={`${presentation.energy} Energy cost`}
            >
              <b>{presentation.energy}</b>
            </span>
          )}
          {!!presentation.power && (
            <span
              className="riftbound-text-power"
              style={{ background: presentation.accent }}
              role="img"
              aria-label={`${presentation.power} ${presentation.powerLabel} Power cost`}
            >
              {Array.from(
                { length: Math.min(6, Math.max(0, Math.floor(presentation.power))) },
                (_, index) => (
                  <img key={index} src={presentation.powerIcon} alt="" />
                ),
              )}
              {presentation.power > 6 && <b>{presentation.power}</b>}
            </span>
          )}
        </div>
        {presentation.might !== undefined && (
          <span
            className="riftbound-text-might"
            role="img"
            aria-label={`${presentation.might} might`}
          >
            <img src={mightFrameUrl(entity.id, entity.imageUrl)} alt="" />
            <b>{presentation.might}</b>
          </span>
        )}
      </div>
      <div className="riftbound-text-types">
        {presentation.badges.map((type, index) => (
          <span key={`${type}-${index}`}>
            {typeNames.get(type?.toLowerCase() ?? "")?.() ?? type}
          </span>
        ))}
      </div>
      <strong style={{ background: presentation.accent }}>{text.name}</strong>
      {presentation.otherStats && <small>{presentation.otherStats}</small>}
      <p>
        <RiftboundRulesText
          text={cardRulesSource(entity)}
          locale={locale}
          omitReminderText={omitReminderText}
        />
      </p>
    </div>
  );
}

export function RiftboundCardFace({
  entity: source,
  omitReminderText = false,
  ...props
}: ComponentProps<typeof CardFace> & { omitReminderText?: boolean }) {
  const entity = source.face === "hidden" ? projectSimulatorEntityForFace(source) : source;
  const imageUrl =
    entity.face === "public" && entity.imageUrl ? riftboundTextureUrl(entity.imageUrl) : undefined;
  return (
    <div
      className="riftbound-readable-card"
      style={{ aspectRatio: entity.imageAspectRatio ?? 744 / 1039 }}
    >
      <CardFace
        {...props}
        entity={imageUrl && imageUrl !== entity.imageUrl ? { ...entity, imageUrl } : entity}
        renderTextFace={(visible) => (
          <RiftboundTextFace entity={visible} omitReminderText={omitReminderText} />
        )}
      />
    </div>
  );
}

export function RiftboundEntityVisual({
  entity,
  className,
  density,
  faceProps,
  presentation,
}: SimulatorEntityVisualProps) {
  const width =
    faceProps && !faceProps.fill ? CARD_FACE_WIDTH[faceProps.density ?? density] : undefined;
  return (
    <div
      className={[!faceProps && "riftbound-catalog-card", className].filter(Boolean).join(" ")}
      style={{ width: width ?? "100%", aspectRatio: entity.imageAspectRatio ?? 744 / 1039 }}
    >
      <RiftboundCardFace
        entity={entity}
        as="div"
        fill
        fullImageChrome="edge-to-edge"
        {...faceProps}
        omitReminderText={presentation === "stack"}
      />
    </div>
  );
}
