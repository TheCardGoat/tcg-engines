import { Check, CornerDownRight, Undo2 } from "lucide-react";
import { applyAction, type GameState, type Action } from "@tcg/riftbound-engine";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { m } from "../../i18n/messages";
import { matchCardName } from "./match-card-text";

// Keep the engine's individual ids. Only equivalent copies share a button.
export function RiftboundRuneChoice({
  state,
  draft,
  candidates,
  max,
  locked,
  onPick,
  onConfirm,
}: {
  state: GameState;
  draft: Extract<Action, { type: "chooseTargets" }>;
  candidates: readonly string[];
  max: number;
  locked: boolean;
  onPick: (id: string) => void;
  onConfirm: (action: Action) => void;
}) {
  const prompt = state.prompt;
  if (prompt?.type !== "targets") return null;
  const selected = draft.targets.flat();
  const valid = applyAction(state, prompt.player, draft).ok;
  return (
    <div className="riftbound-rune-choice">
      {[false, true].map((local) => {
        const groups = new Map<string, string[]>();
        for (const id of candidates) {
          const card = state.cards[id];
          if (!card || (card.controller === prompt.player) !== local) continue;
          const key = card.cardId + "/" + card.ready;
          const group = groups.get(key);
          if (group) group.push(id);
          else groups.set(key, [id]);
        }
        const owner = local ? m.you() : m.opponent();
        return (
          groups.size > 0 && (
            <div
              key={owner}
              className="riftbound-rune-picks"
              data-local={local}
              role="group"
              aria-label={owner}
            >
              {[...groups.values()].map((ids) => {
                const card = state.cards[ids[0]!]!;
                const domain = getGameplayCard(card.cardId).domains[0];
                const chosen = ids.filter((id) => selected.includes(id));
                const next =
                  selected.length < max ? ids.find((id) => !selected.includes(id)) : undefined;
                const name = matchCardName(card.cardId);
                const label =
                  owner +
                  " · " +
                  name +
                  " · " +
                  (card.ready ? m.ready() : m.rb_exhausted()) +
                  " · " +
                  chosen.length +
                  "/" +
                  ids.length;
                return (
                  <button
                    key={card.id}
                    type="button"
                    aria-label={label}
                    title={label}
                    aria-pressed={!!chosen.length}
                    disabled={locked || (!next && !chosen.length)}
                    onClick={() => onPick(next ?? chosen.at(-1)!)}
                  >
                    {domain ? (
                      <img
                        src={`https://cdn.tcg.online/public/riftbound/simulator/domains/${domain.toLowerCase()}.svg`}
                        alt=""
                      />
                    ) : (
                      name
                    )}
                    {card.ready ? (
                      <Check size={13} aria-hidden />
                    ) : (
                      <CornerDownRight size={13} aria-hidden />
                    )}{" "}
                    <span>
                      {chosen.length}/{ids.length}
                    </span>
                  </button>
                );
              })}
            </div>
          )
        );
      })}
      <footer>
        <button
          type="button"
          aria-label={m.rb_undo_pick()}
          disabled={locked || !selected.length}
          onClick={() => onPick(selected.at(-1)!)}
        >
          <Undo2 size={18} />
        </button>
        <button
          type="button"
          disabled={!valid || locked}
          aria-label={selected.length ? m.confirm() : m.skip()}
          aria-description={m.rb_ready_runes({ max })}
          onClick={() => onConfirm(draft)}
        >
          <span>
            {m.ready()}{" "}
            <b aria-live="polite">
              {selected.length} / {max}
            </b>
          </span>
          {selected.length ? m.confirm() : m.skip()}
        </button>
      </footer>
    </div>
  );
}
