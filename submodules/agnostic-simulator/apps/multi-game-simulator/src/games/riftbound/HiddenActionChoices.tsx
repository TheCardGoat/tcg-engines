import { m } from "../../i18n/messages";
import { riftboundDecider } from "./practice";
import { Fragment, useMemo } from "react";
import { riftboundCardsByCanonicalId } from "@tcg/riftbound-cards";
import { cardArtworkRequest } from "@tcg/simulator-ui";
import { riftboundTextureUrl } from "./card-art";
import { RiftboundRulesText } from "./RiftboundRulesText";
import { RIFTBOUND_MAIN_DECK_BACK } from "./card-backs";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { previewPlayPrice, applyAction, type Action, type GameState } from "@tcg/riftbound-engine";

function CostIcon({ resource, amount }: { resource: "Energy" | "Power"; amount: number }) {
  if (resource === "Energy") return <RiftboundRulesText text={`:rb_energy_${amount}:`} />;
  return (
    <>
      {amount > 1 && `${amount} × `}
      <RiftboundRulesText text=":rb_rune_rainbow:" />
    </>
  );
}

export function HiddenActionChoices({
  state,
  source,
  options,
  atDestination,
  onChoose,
  onPreview,
}: {
  state: GameState;
  source: string;
  options: { hides: Extract<Action, { type: "hide" }>[]; plays: { actions: Action[] } };
  atDestination: boolean;
  onPreview: (intent?: "play" | "hide") => void;
  onChoose: (intent: "play" | "hide") => void;
}) {
  const viewerId = riftboundDecider(state);
  const cardId = state.cards[source]!.cardId;
  const card = getGameplayCard(cardId);
  const art = riftboundCardsByCanonicalId.get(cardId)?.printings[0]?.imageUrl;
  const draft = options.plays.actions[0];
  const price = useMemo(
    () => (draft?.type === "play" ? previewPlayPrice(state, viewerId, draft) : undefined),
    [state, draft, viewerId],
  );
  const playCost = price
    ? [
        price.energy && m.energy_energy({ energy: price.energy }),
        price.power && m.power_power({ power: price.power }),
      ]
        .filter(Boolean)
        .join(" + ") || m.free()
    : draft
      ? m.choose_cost()
      : m.unavailable();
  const payments = [
    ...new Set(options.hides.map((a) => (a.payment === "energy" ? "Energy" : "Power"))),
  ];
  const hideCost = state.players[viewerId].freeHide
    ? "0"
    : `1 ${payments.map((resource) => (resource === "Energy" ? m.energy() : m.power())).join(m.or_separator()) || m.power()}`;
  let reason: string | undefined;
  if (!options.hides.length) {
    const fields = state.battlefields.filter((f) => f.controller === viewerId);
    const failures = fields.map((f) =>
      applyAction(state, viewerId, { type: "hide", card: source, location: f.id }),
    );
    reason = fields.length
      ? (failures.find((r) => !r.ok)?.error ?? m.no_legal_hiding_place())
      : m.you_need_to_control_a_battlefield();
  }
  return (
    <>
      <div className="riftbound-hidden-options" aria-label={card.name}>
        {(["play", "hide"] as const).map((intent) => {
          const play = intent === "play";
          const src = play
            ? art && cardArtworkRequest(riftboundTextureUrl(art)).src
            : RIFTBOUND_MAIN_DECK_BACK;
          const label = play ? m.play() : m.hide();
          const cost = play ? playCost : hideCost;
          return (
            <button
              key={intent}
              type="button"
              aria-label={`${atDestination ? (play ? m.play_here() : m.hide_here()) : play ? label : m.hide_face_down()} · ${cost}`}
              disabled={play ? !draft : !options.hides.length}
              onPointerEnter={(e) => {
                if (e.pointerType !== "touch") onPreview(intent);
              }}
              onPointerLeave={() => onPreview()}
              onFocus={() => onPreview(intent)}
              onBlur={() => onPreview()}
              onClick={() => onChoose(intent)}
            >
              <span className="riftbound-hidden-miniature">
                {src ? <img src={src} alt="" /> : card.name}
              </span>
              <strong>{label}</strong>
              <small className="riftbound-hidden-cost" title={cost}>
                {play && price && (price.energy || price.power) ? (
                  <>
                    {price.energy > 0 && <CostIcon resource="Energy" amount={price.energy} />}
                    {price.power > 0 && <CostIcon resource="Power" amount={price.power} />}
                  </>
                ) : !play && !state.players[viewerId].freeHide ? (
                  (payments.length ? payments : ["Power" as const]).map((resource, index) => (
                    <Fragment key={resource}>
                      {index > 0 && "or"}
                      <CostIcon resource={resource} amount={1} />
                    </Fragment>
                  ))
                ) : (
                  cost
                )}
              </small>
            </button>
          );
        })}
      </div>
      {reason && <p>{reason}</p>}
    </>
  );
}
