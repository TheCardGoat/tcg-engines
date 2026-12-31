import { cardMotionMs } from "@tcg/simulator-runtime/animation";
import type { RiftboundClientCardV1 } from "@tcg/riftbound-tabletop";
import { motion } from "motion/react";
import { useReducedMotion } from "@mantine/hooks";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";
/** Printed ability words are labels only; this component never changes card behavior. */
export function RiftboundAnnotations({
  card,
  concealed = false,
  showXp = false,
  showCombatMarkers = true,
}: {
  card: RiftboundClientCardV1;
  concealed?: boolean;
  showXp?: boolean;
  showCombatMarkers?: boolean;
}) {
  const reduced = useReducedMotion();
  const { settings } = useSimulatorSettings();
  const pulse =
    reduced || settings.animationSpeed === "off"
      ? undefined
      : { scale: [1, 1.25, 1], filter: ["brightness(1)", "brightness(1.7)", "brightness(1)"] };
  if (concealed) return null;
  return (
    <span className="riftbound-card-annotations">
      {showXp && <span>XP {card.counters.xp ?? 0}</span>}
      {showCombatMarkers && !!card.buff && (
        <motion.span
          key={`buff:${card.buff}`}
          className="is-buff"
          initial={pulse ? { scale: 1, filter: "brightness(1)" } : false}
          animate={pulse}
          transition={{ duration: cardMotionMs("feedback", settings.animationSpeed) / 1000 }}
        >
          {card.buff > 0 ? "+" : ""}
          {card.buff} buff
        </motion.span>
      )}
      {showCombatMarkers && !!card.counters.damage && (
        <motion.span
          key={`damage:${card.counters.damage}`}
          className="is-damage"
          initial={pulse ? { scale: 1, filter: "brightness(1)" } : false}
          animate={pulse}
          transition={{ duration: cardMotionMs("feedback", settings.animationSpeed) / 1000 }}
        >
          {card.counters.damage}
        </motion.span>
      )}
      {card.labels?.map((l, index) => (
        <span key={index}>
          {l.text}
          {l.count !== undefined ? ` ${l.count}` : ""}
        </span>
      ))}
      {showCombatMarkers && card.attachedTo && <span title="Attached card">↳ Attached</span>}
      {card.legendChoice && <span className="is-choice">{card.legendChoice}</span>}
    </span>
  );
}
