import { m } from "../../i18n/messages";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CardReference } from "@tcg/simulator-presentation/card-reference";
import { LayoutGroup, motion, MotionConfig } from "motion/react";
import { useReducedMotion } from "@mantine/hooks";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";
import { FocusTrap } from "@mantine/core";
import type { MatchState } from "@tcg/riftbound-engine";
import { openingCard } from "./RiftboundMatchOpening";
import "./riftbound-preparation.css";

/** One persistent stage for setup; only public, committed identities appear here. */
export function RiftboundPreparationShell({
  series,
  step,
  children,
  onInspectionChange,
}: {
  series: MatchState;
  step: number;
  children: ReactNode;
  onInspectionChange: (opened: boolean) => void;
}) {
  const steps = [m.legends(), m.battlefields(), m.first_player(), m.deck()];
  const [previews, setPreviews] = useState<Record<string, boolean>>({});
  const { settings } = useSimulatorSettings();
  const reduced = useReducedMotion() || settings.animationSpeed === "off";
  useEffect(
    () => onInspectionChange(Object.values(previews).some(Boolean)),
    [previews, onInspectionChange],
  );
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    // Coin controls arrive after the reveal; keep keyboard focus in the stage
    // while the previous step's focused action is removed.
    if (step === 2) panel.current?.focus();
  }, [step]);
  return (
    <LayoutGroup id="riftbound-preparation">
      <MotionConfig transition={{ duration: reduced ? 0 : 0.48, ease: [0.22, 1, 0.36, 1] }}>
        <FocusTrap active={step !== 3}>
          <div className="riftbound-duel-backdrop">
            <section
              className="riftbound-duel"
              ref={panel}
              data-step={step}
              tabIndex={-1}
              data-autofocus
              role="dialog"
              aria-modal="true"
              aria-label={m.game_preparation_value1({ value1: steps[step] })}
            >
              <header className="riftbound-duel-header">
                <ol className="riftbound-duel-steps" aria-label={m.preparation_progress()}>
                  {steps.map((label, index) => (
                    <li
                      key={label}
                      aria-current={index === step ? "step" : undefined}
                      data-complete={index < step}
                    >
                      <span>{label}</span>
                      <i aria-hidden="true">{index + 1}</i>
                    </li>
                  ))}
                </ol>
                <div className="riftbound-duel-players">
                  {(["p1", "p2"] as const).map((player) => {
                    const legend = openingCard(series.registered[player].legend);
                    const field =
                      step >= 2 && series.selected[player]
                        ? openingCard(series.selected[player])
                        : undefined;
                    return (
                      <div className="riftbound-duel-player" key={player}>
                        {step > 0 ? (
                          <CardReference
                            card={{
                              id: series.registered[player].legend,
                              label: legend.name,
                              renderFace: legend.renderFace,
                              imageUrl: legend.imageUrl,
                              aspectRatio: 744 / 1039,
                            }}
                            className="riftbound-duel-avatar-trigger"
                            aria-label={m.preview_value1_champion_legend_name({
                              value1: player === "p1" ? m.your_seat() : m.bot_seat(),
                              name: legend.name,
                            })}
                            onPreviewOpenChange={(opened) =>
                              setPreviews((current) =>
                                current[player] === opened
                                  ? current
                                  : { ...current, [player]: opened },
                              )
                            }
                          >
                            <motion.img
                              layoutId={`legend-${player}`}
                              className="riftbound-duel-avatar"
                              src={legend.imageUrl}
                              alt=""
                            />
                          </CardReference>
                        ) : (
                          <span className="riftbound-duel-avatar-placeholder" aria-hidden="true" />
                        )}
                        <div
                          aria-label={
                            step > 0
                              ? m.value1_champion_legend({
                                  value1: player === "p1" ? m.your() : m.bot(),
                                })
                              : undefined
                          }
                        >
                          <strong>{player === "p1" ? m.you() : m.bot()}</strong>
                          {step >= 3 && series.firstPlayer && (
                            <motion.span
                              layoutId={series.firstPlayer === player ? "play-order" : undefined}
                              className="riftbound-duel-order"
                            >
                              {series.firstPlayer === player ? m.plays_first() : m.plays_second()}
                            </motion.span>
                          )}
                        </div>
                        {step > 0 && (
                          <CardReference
                            className="riftbound-duel-legend-title"
                            aria-label={m.preview_title({ title: legend.name })}
                            card={{
                              id: series.registered[player].legend,
                              label: legend.name,
                              renderFace: legend.renderFace,
                              imageUrl: legend.imageUrl,
                              aspectRatio: 744 / 1039,
                            }}
                          />
                        )}
                        {field && (
                          <CardReference
                            className="riftbound-duel-field"
                            aria-label={m.value1_battlefield({
                              value1: player === "p1" ? m.your() : m.bot(),
                            })}
                            card={{
                              id: series.selected[player]!,
                              label: field.name,
                              renderFace: field.renderFace,
                              imageUrl: field.imageUrl,
                              aspectRatio: 1039 / 744,
                            }}
                            previewWidth={520}
                            onPreviewOpenChange={(opened) =>
                              setPreviews((current) =>
                                current[`field-${player}`] === opened
                                  ? current
                                  : { ...current, [`field-${player}`]: opened },
                              )
                            }
                          >
                            <motion.div
                              className="riftbound-prepared-face"
                              layoutId={`field-${player}`}
                            >
                              {field.renderFace?.()}
                            </motion.div>
                            <span>{field.name}</span>
                          </CardReference>
                        )}
                      </div>
                    );
                  })}
                </div>
              </header>
              <div className="riftbound-duel-content">{children}</div>
            </section>
          </div>
        </FocusTrap>
      </MotionConfig>
    </LayoutGroup>
  );
}
