import { m } from "../../i18n/messages";
import { useMemo, useState } from "react";
import { Tooltip } from "@mantine/core";
import { riftboundCardsByCanonicalId } from "@tcg/riftbound-cards";
import type { DeckList } from "@tcg/riftbound-engine";

type StatsCard = { energy?: number; power?: number; cardType: string; domains: readonly string[] };
const lookup = (id: string) => riftboundCardsByCanonicalId.get(id);
const labels = ["Units", "Spells", "Gear", "Other"] as const;
const typeLabels = { Units: m.units, Spells: m.spells, Gear: m.gear, Other: m.other };
export function summarizeRiftboundDeck(
  deck: DeckList,
  getCard: (id: string) => StatsCard | undefined = lookup,
) {
  const curve = Array<number>(8).fill(0);
  const types = { Units: 0, Spells: 0, Gear: 0, Other: 0 };
  let energy = 0,
    knownCosts = 0,
    requiresPower = 0;
  for (const id of [deck.champion, ...deck.main]) {
    const card = getCard(id);
    const type = card?.cardType.toLowerCase() ?? "";
    types[
      type.includes("unit")
        ? "Units"
        : type.includes("spell")
          ? "Spells"
          : type.includes("gear")
            ? "Gear"
            : "Other"
    ]++;
    if (card?.energy !== undefined && Number.isFinite(card.energy) && card.energy >= 0) {
      energy += card.energy;
      knownCosts++;
      curve[Math.min(7, Math.floor(card.energy))]!++;
    }
    if ((card?.power ?? 0) > 0) requiresPower++;
  }
  const runes: Record<string, number> = {};
  for (const id of deck.runes) {
    const domains = getCard(id)?.domains;
    const domain = domains?.length ? domains.join(" / ") : m.unknown();
    runes[domain] = (runes[domain] ?? 0) + 1;
  }
  return {
    curve,
    types,
    average: knownCosts ? energy / knownCosts : null,
    unknownCosts: deck.main.length + 1 - knownCosts,
    requiresPower,
    runes,
  };
}
const delta = (value: number) => (value === 0 ? "" : `${value > 0 ? "+" : "−"}${Math.abs(value)}`);
export function RiftboundDeckStats({ deck, baseline }: { deck: DeckList; baseline: DeckList }) {
  const [expanded, setExpanded] = useState(false);
  const stats = useMemo(() => summarizeRiftboundDeck(deck), [deck]);
  const original = useMemo(() => summarizeRiftboundDeck(baseline), [baseline]);
  const max = Math.max(1, ...stats.curve, ...original.curve);
  const average = stats.average?.toFixed(1) ?? "—";
  const visibleTypes = labels.filter(
    (label) => stats.types[label] || original.types[label] || label !== "Other",
  );
  return (
    <section className="riftbound-deck-stats" aria-label={m.deck_statistics()}>
      <div className="riftbound-deck-stats-strip">
        <div className="riftbound-deck-curve">
          <div className="riftbound-deck-stats-label">
            <span>{m.energy_curve()}</span>
            <strong>
              {average} <small>{m.avg()}</small>
            </strong>
          </div>
          <div
            className="riftbound-deck-bars"
            role="list"
            aria-label={m.printed_energy_cost_distribution()}
          >
            {stats.curve.map((count, cost) => {
              const description = m.value1_energy_count_cards_before_value3({
                value1: cost === 7 ? m.seven_or_more() : cost,
                count,
                value3: original.curve[cost],
              });
              return (
                <Tooltip
                  color="#263649"
                  key={cost}
                  label={description}
                  withArrow
                  events={{ hover: true, focus: true, touch: true }}
                  zIndex={310}
                >
                  <div role="listitem" tabIndex={0} aria-label={description}>
                    <div className="riftbound-deck-bar-track" aria-hidden="true">
                      <i
                        style={{
                          height: `${(original.curve[cost]! / max) * 100}%`,
                          visibility: original.curve[cost] ? "visible" : "hidden",
                        }}
                      />
                      <b style={{ height: `${(count / max) * 100}%` }} />
                    </div>
                    <small>{cost === 7 ? "7+" : cost}</small>
                  </div>
                </Tooltip>
              );
            })}
          </div>
        </div>
        <div className="riftbound-deck-types">
          <div className="riftbound-deck-stats-label">
            <span>{m.card_types()}</span>
            <small>
              {deck.main.length + 1} {m.cards()}
            </small>
          </div>
          <div className="riftbound-deck-type-bar" aria-hidden="true">
            {visibleTypes.map((label) => (
              <span key={label} data-type={label} style={{ flex: stats.types[label] }} />
            ))}
          </div>
          <div className="riftbound-deck-type-legend">
            {visibleTypes.map((label) => (
              <Tooltip
                color="#263649"
                key={label}
                label={m.label_value2_cards_value3_from_before({
                  label: typeLabels[label](),
                  value2: stats.types[label],
                  value3: delta(stats.types[label] - original.types[label]) || m.no_change(),
                })}
                zIndex={310}
                withArrow
                events={{ hover: true, focus: true, touch: true }}
              >
                <span tabIndex={0}>
                  <i data-type={label} />
                  {typeLabels[label]()} <strong>{stats.types[label]}</strong>
                </span>
              </Tooltip>
            ))}
          </div>
        </div>
        <button
          className="riftbound-deck-stats-toggle"
          aria-label={m.deck_stats_details()}
          aria-expanded={expanded}
          aria-controls="riftbound-deck-stats-details"
          onClick={() => setExpanded(!expanded)}
          title={m.rune_mix_power_requirements_and_comparison_details()}
        >
          {expanded ? "−" : "+"}
        </button>
      </div>
      {expanded && (
        <div id="riftbound-deck-stats-details" className="riftbound-deck-stats-details">
          <span>
            {m.require_power()} <strong>{stats.requiresPower}</strong>{" "}
            <em>{delta(stats.requiresPower - original.requiresPower)}</em>
          </span>
          <span>
            {m.runes_label()}{" "}
            {Object.entries(stats.runes)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([domain, count]) => (
                <span className="riftbound-deck-domain" key={domain}>
                  {domain} <strong>{count}</strong>{" "}
                </span>
              ))}
          </span>
          <span>
            {m.gold_current_outline_before_includes_champion_excludes_sideboard_printed_costs()}{" "}
            {stats.unknownCosts ? ` ${stats.unknownCosts} unknown costs excluded.` : ""}
          </span>
        </div>
      )}
    </section>
  );
}
