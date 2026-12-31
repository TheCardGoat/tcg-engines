import { m } from "../../i18n/messages";
import { riftboundDecider } from "./practice";
import { useMemo } from "react";
import { DecisionOptions } from "@tcg/simulator-ui/components/DecisionControls";
import { applyAction, type Action, type GameState } from "@tcg/riftbound-engine";
import { ChevronDown, Gem, Zap } from "lucide-react";
import { RiftboundRulesText } from "./RiftboundRulesText";
import { getGameplayCard, getGameplayCardName } from "@tcg/riftbound-cards/gameplay";

type Rune = Extract<Action, { type: "rune" }>;

export function RiftboundFunding({
  state,
  sources,
  actions,
  locked,
  onFund,
  onPlan,
}: {
  state: GameState;
  sources: Rune[];
  actions: Action[];
  locked: boolean;
  onFund: (a: Rune) => void;
  onPlan: (actions: readonly Action[]) => void;
}) {
  const viewerId = riftboundDecider(state);
  const prompt = state.prompt;
  const ready = actions.some((a) => "pay" in a && a.pay && applyAction(state, viewerId, a).ok);
  const cost =
    prompt?.type === "effectPayment" || prompt?.type === "replacementPayment"
      ? prompt.cost
      : undefined;
  const plans = useMemo(() => {
    if (ready || prompt?.type !== "replacementPayment") return [];
    const pay: Action = { type: "payDeathReplacement", pay: true };
    return sources.flatMap((source) => {
      const after = applyAction(state, viewerId, source);
      if (
        !after.ok ||
        after.state.prompt?.type !== "replacementPayment" ||
        after.state.prompt.source !== prompt.source ||
        after.state.prompt.unit !== prompt.unit ||
        !applyAction(after.state, viewerId, pay).ok
      )
        return [];
      return [{ source, pay }];
    });
  }, [state, prompt, ready, sources, viewerId]);
  const player = state.players[viewerId];
  const pool = (resource: "energy" | "power") =>
    resource === "energy"
      ? player.energy
      : Object.values(player.power).reduce((sum, n) => sum + n, 0);
  const fundedAmount =
    prompt?.type === "payEnergy" ? pool("energy") : prompt?.type === "payPower" ? pool("power") : 0;
  const runeName = (source: Rune) => {
    const card = state.cards[source.card]!;
    const copies = sources.filter(
      (s) => s.mode === source.mode && state.cards[s.card]?.cardId === card.cardId,
    );
    return (
      getGameplayCardName(card.cardId) +
      (copies.length > 1 ? ` · copy ${copies.indexOf(source) + 1}` : "")
    );
  };
  const verb = (source: Rune) => (source.mode === "energy" ? m.exhaust() : m.recycle());
  function runeGlyph(source: Rune) {
    const domain = getGameplayCard(state.cards[source.card]!.cardId).domains[0];
    return (
      domain && (
        <span aria-hidden="true" className="riftbound-rune-glyph">
          <RiftboundRulesText text={`:rb_rune_${domain}:`} />
        </span>
      )
    );
  }
  const price =
    cost &&
    [
      cost.energy && m.energy_energy({ energy: cost.energy }),
      cost.power && `${cost.power} ${[...cost.domains, m.power()].join(" ")}`,
    ]
      .filter(Boolean)
      .join(" + ");
  return (
    <div className="riftbound-funding">
      {cost && (
        <div className="riftbound-receipt">
          {(["energy", "power"] as const)
            .filter((k) => cost[k] > 0)
            .map((k) => (
              <div key={k} className="riftbound-resource-meter" data-funded={pool(k) >= cost[k]}>
                {k === "energy" ? (
                  <Zap size={18} aria-hidden="true" />
                ) : (
                  <Gem size={18} aria-hidden="true" />
                )}
                <strong>{k === "energy" ? m.energy() : m.power()}</strong>
                <span
                  aria-label={m.value1_in_pool_value2_required({
                    value1: pool(k),
                    value2: cost[k],
                  })}
                  title={m.value1_in_pool_value2_required({ value1: pool(k), value2: cost[k] })}
                >
                  <b>{pool(k)}</b> / {cost[k]}
                </span>
              </div>
            ))}
        </div>
      )}
      {!!plans.length && (
        <DecisionOptions
          label={m.fund_and_pay()}
          options={plans.map(({ source }, i) => ({
            id: String(i),
            label: runeName(source),
            detail:
              price && plans.length <= 2
                ? m.value1_pay_price({ value1: verb(source), price })
                : verb(source),
            accessibleLabel: price
              ? m.value1_value2_pay_price({ value1: verb(source), value2: runeName(source), price })
              : runeName(source),
            visual: runeGlyph(source),
            disabled: locked,
          }))}
          onChoose={(id) => {
            const plan = plans[Number(id)]!;
            onPlan([plan.source, plan.pay]);
          }}
        />
      )}
      <details key={prompt?.type} open={!ready && !fundedAmount && !plans.length}>
        <summary>
          <ChevronDown size={14} aria-hidden="true" />
          {ready || fundedAmount
            ? m.additional_funding()
            : plans.length
              ? m.fund_separately()
              : m.available_rune_sources()}
        </summary>
        {(["energy", "power"] as const).map((resource) => {
          const matching = sources.filter((s) => s.mode === resource);
          if (!matching.length) return null;
          return (
            <div className="riftbound-funding-row" key={resource}>
              <strong>
                {resource === "energy" ? m.exhaust_for_energy() : m.recycle_for_power()}
              </strong>
              <div>
                {matching.map((source) => (
                  <button
                    type="button"
                    className="riftbound-game-link"
                    key={source.card}
                    aria-label={`${verb(source)} ${runeName(source)}`}
                    disabled={locked}
                    onClick={() => onFund(source)}
                  >
                    {runeGlyph(source)}
                    {runeName(source).replace(/ Rune(?= ·|$)/, "")}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </details>
    </div>
  );
}
