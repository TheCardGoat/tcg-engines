import { m } from "../../i18n/messages";
import { motion } from "motion/react";
import { Group, Text } from "@mantine/core";
import type { MatchState } from "@tcg/riftbound-engine";
import { CardReference } from "@tcg/simulator-presentation/card-reference";
import { openingCard } from "./RiftboundMatchOpening";

/** Only public preparation information; never expose either draft Chosen Champion. */
export function RiftboundPreparationCards({
  series,
  battlefields = false,
  compact = false,
  fieldsOnly = false,
  hideLegendNames = false,
  onInspectionChange,
}: {
  series: MatchState;
  battlefields?: boolean;
  compact?: boolean;
  fieldsOnly?: boolean;
  hideLegendNames?: boolean;
  onInspectionChange?: (opened: boolean) => void;
}) {
  return (
    <Group justify="center" align="start" className="riftbound-preparation-cards">
      {(["p1", "p2"] as const).map((player) => {
        const ids = fieldsOnly ? [] : [series.registered[player].legend];
        if (battlefields && series.selected[player]) ids.push(series.selected[player]);
        return (
          <div key={player} className="riftbound-preparation-seat">
            <Text size="sm" fw={600}>
              {player === "p1" ? m.you() : m.bot()}
            </Text>
            {ids.map((id, index) => {
              const card = openingCard(id);
              const legend = !fieldsOnly && index === 0;
              const label = legend ? m.champion_legend() : m.battlefield();
              const ratio = legend ? 744 / 1039 : 1039 / 744;
              return (
                <figure key={id} aria-label={`${player === "p1" ? m.your() : m.bot()} ${label}`}>
                  {!compact && (
                    <CardReference
                      className="riftbound-duel-card-trigger"
                      card={{
                        id,
                        label: card.name,
                        renderFace: card.renderFace,
                        imageUrl: card.imageUrl,
                        aspectRatio: ratio,
                      }}
                      aria-label={m.preview_value1_label_name({
                        value1: player === "p1" ? m.your_seat() : m.bot_seat(),
                        label,
                        name: card.name,
                      })}
                      previewWidth={legend ? 320 : 520}
                      onPreviewOpenChange={onInspectionChange}
                    >
                      <motion.div
                        className="riftbound-prepared-face"
                        layoutId={`${legend ? "legend" : "field"}-${player}`}
                        style={{ aspectRatio: ratio }}
                      >
                        {card.renderFace?.()}
                      </motion.div>
                    </CardReference>
                  )}
                  {!(legend && hideLegendNames) && (
                    <figcaption>
                      <Text size="xs" c="dimmed">
                        {label}
                      </Text>
                      <CardReference
                        aria-label={m.preview_title({ title: card.name })}
                        onPreviewOpenChange={onInspectionChange}
                        card={{
                          id,
                          label: card.name,
                          renderFace: card.renderFace,
                          imageUrl: card.imageUrl,
                          aspectRatio: ratio,
                        }}
                      />
                    </figcaption>
                  )}
                </figure>
              );
            })}
          </div>
        );
      })}
    </Group>
  );
}
