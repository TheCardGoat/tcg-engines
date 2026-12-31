import { effectSourceRect } from "./effect-source";
import { createPortal } from "react-dom";
import { useReducedMotion } from "@mantine/hooks";
import { DamageStrikeOverlay, type DamageStrike } from "@tcg/simulator-presentation/effects";
import type { GameEvent } from "@tcg/riftbound-engine";
import { reportManualMotion } from "./manual-motion-diagnostics";
import { useSimulatorAudio } from "../../simulator/audio";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";

/** Measure the pre-action board so lethal damage is visible before departures. */
export function captureBotImpact(
  frame: { events: readonly GameEvent[] },
  revision: number,
): DamageStrike | null {
  const grouped = frame.events.some((event) => event.damageBatch !== undefined);
  let group = -1;
  let previousBatch: number | undefined;
  const targets = frame.events.flatMap((event) => {
    if (!["combatDamage", "damage"].includes(event.type) || !event.card || (event.amount ?? 0) <= 0)
      return [];
    if (event.damageBatch === undefined || event.damageBatch !== previousBatch) group++;
    previousBatch = event.damageBatch;
    const element = document.querySelector(`[data-riftbound-card="${CSS.escape(event.card)}"]`);
    if (!element) throw new Error(`Damage target ${event.card} has no visible board anchor.`);
    const rect = element.getBoundingClientRect();
    // Combat damage is assigned by a side. Only card-sourced events identify one attacker.
    const origin = event.source
      ? effectSourceRect(event.source)
      : event.type === "combatDamage" && event.player
        ? document
            .querySelector(`[data-combat-side="${CSS.escape(event.player)}"]`)
            ?.getBoundingClientRect()
        : null;
    return [
      {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
        amount: event.amount!,
        impactElement: element,
        ...(origin?.width && origin.height
          ? {
              origin: {
                x: origin.left + origin.width / 2,
                y: event.source ? origin.top : origin.top + origin.height / 2,
              },
            }
          : {}),
        ...(grouped ? { group } : {}),
      },
    ];
  });
  return targets.length
    ? { key: revision, localImpacts: true, sequentialTargets: true, fromX: 0, fromY: 0, targets }
    : null;
}
export function BotImpact({
  strike,
  onDone,
  onError,
  signal,
}: {
  strike: DamageStrike;
  signal?: AbortSignal;
  onDone: () => void;
  onError: (message: string) => void;
}) {
  const reduced = useReducedMotion();
  const { settings } = useSimulatorSettings();
  const { playCue } = useSimulatorAudio();
  return createPortal(
    <DamageStrikeOverlay
      strike={strike}
      signal={signal}
      reduced={reduced}
      speed={settings.animationSpeed}
      onStart={() => reportManualMotion(`impact:${strike.key}`, "combat-impact", "started")}
      onImpact={() => playCue("combat.hit")}
      onError={(error) => onError(`Damage animation failed: ${String(error)}`)}
      onDone={() => {
        reportManualMotion(`impact:${strike.key}`, "combat-impact", "settled");
        onDone();
      }}
    />,
    document.body,
  );
}
