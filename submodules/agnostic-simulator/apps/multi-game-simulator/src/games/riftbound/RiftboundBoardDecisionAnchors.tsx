import { m } from "../../i18n/messages";
import { RiftboundCardFace as CardFace } from "./RiftboundCardFace";
import { EntityDecisionAnchor } from "@tcg/simulator-ui/components/EntityDecisionAnchor";
import { applyAction, planRunePayment, type GameState, type Action } from "@tcg/riftbound-engine";
import { actionChoiceLabel } from "./RiftboundActionChoices";
import type { SimulatorEntity } from "@tcg/simulator-contract";

interface AnchoredChoice {
  label: string;
  run: () => void;
  portrait?: SimulatorEntity;
  disabled?: boolean;
}

export function RiftboundBoardDecisionAnchors({
  state,
  actions,
  entities,
  remaking,
  candidates,
  onSubmit,
  onTarget,
}: {
  state: GameState;
  actions: Action[];
  entities?: ReadonlyMap<string, SimulatorEntity>;
  remaking: boolean;
  candidates: ReadonlySet<string>;
  onSubmit: (action: Action) => void;
  onTarget: (id: string) => void;
}) {
  const p = state.prompt;
  if (!p) return null;
  const groups = new Map<string, AnchoredChoice[]>();
  const add = (selector: string, choice: AnchoredChoice) =>
    groups.set(selector, [...(groups.get(selector) ?? []), choice]);
  const atCard = (id: string) => `[data-riftbound-card="${CSS.escape(id)}"][aria-label]`;
  for (const a of actions) {
    const anchor = (selector: string, label: string, portrait?: SimulatorEntity) =>
      add(selector, { label, portrait, run: () => onSubmit(a) });
    if (p.type === "equipPayment" && a.type === "payEquip" && applyAction(state, p.player, a).ok) {
      anchor(atCard(p.gear.id), actionChoiceLabel(state, a));
    } else if (
      p.type === "targets" &&
      !p.candidates.length &&
      a.type === "chooseTargets" &&
      a.payCost !== false &&
      a.costs?.flat().length === 1
    ) {
      anchor(atCard(a.costs.flat()[0]!), actionChoiceLabel(state, a));
    } else if (p.type === "harmReplacement" && a.type === "chooseHarmReplacement") {
      const option = p.options.find((o) => o.id === a.replacement);
      if (option) anchor(atCard(option.source), actionChoiceLabel(state, a));
    } else if (p.type === "deathReplacement" && a.type === "chooseDeathReplacement") {
      const option = p.options.find((o) => o.id === a.replacement);
      if (option) anchor(atCard(option.sacrifice ?? option.source), actionChoiceLabel(state, a));
    } else if (p.type === "damageReplacement" && a.type === "chooseDamageReplacement") {
      const option = p.options.find((o) => o.id === a.replacement);
      if (option?.source) anchor(atCard(option.source.id), m.apply_first());
    } else if (
      p.type === "finalizePlay" &&
      a.type === "play" &&
      a.location === `${p.player}:base` &&
      actions.filter((other) => other.type === "play" && !other.accelerate).length === 1
    ) {
      const payment = planRunePayment(state, p.player, a, 2);
      const selector = `[data-decision-zone="${p.player}:base"]`;
      if (a.accelerate && payment.status === "unavailable")
        add(selector, {
          label: m.accelerate_reason({ reason: payment.reason }),
          disabled: true,
          run: () => {},
        });
      else if (payment.status === "ready")
        anchor(selector, actionChoiceLabel(state, a), entities?.get(a.card));
    }
  }
  if (p.type === "spellChoices" && remaking)
    for (const item of state.chain) {
      const selector = `[data-sim-anchor-id="riftbound-pending:${CSS.escape(item.id)}"]`;
      {
        const id = [item.id, item.spell].find((id) => id && candidates.has(id));
        if (id)
          add(selector, {
            label: m.retarget_here_value1({
              value1: entities?.get(item.source.id)?.title ?? m.spell(),
            }),
            run: () => onTarget(id),
          });
      }
    }
  return (
    <>
      {Array.from(groups, ([selector, choices]) => (
        <EntityDecisionAnchor
          key={selector}
          selector={selector}
          avoidSelector=".riftbound-card-action-surface,.riftbound-combat-decision"
          label={m.board_choice_value1({ value1: choices[0]!.label })}
        >
          {choices.map((choice, index) => (
            <button key={index} type="button" disabled={choice.disabled} onClick={choice.run}>
              {choice.portrait && (
                <span className="sim-decision-art">
                  <CardFace entity={choice.portrait} as="div" fill />
                </span>
              )}
              {choice.label}
            </button>
          ))}
        </EntityDecisionAnchor>
      ))}
    </>
  );
}
