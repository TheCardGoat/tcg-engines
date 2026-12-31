import {
  zoneMightPreviews,
  effectiveMight,
  projectGame,
  type GameState,
  type PlayerId,
} from "@tcg/riftbound-engine";
import type { RiftboundAutomatedPresentation } from "./automated-view-contract";

/** Project first. Presentation must never restore an identity hidden from this viewer. */
export function projectAutomatedPresentation(
  state: GameState,
  game: ReturnType<typeof projectGame>,
): RiftboundAutomatedPresentation {
  const visible = new Set([
    ...game.cards.map((card) => card.id),
    ...Object.values(game.players).flatMap((player) => (player.hand ?? []).map((card) => card.id)),
    ...game.hidden.flatMap((card) => ("id" in card ? [card.id] : [])),
  ]);
  const resolving = state.resolution?.item;
  const ordered = [...state.chain].reverse().filter((item) => item.id !== resolving?.id);
  if (resolving) ordered.unshift(resolving);
  const visibleEffects = new Set(
    ordered.filter((item) => visible.has(item.spell ?? item.source.id)).map((item) => item.id),
  );
  const projectEffect = (item: (typeof ordered)[number] | undefined) => {
    if (!item || !visibleEffects.has(item.id)) return undefined;
    return {
      id: item.id,
      card: item.spell ?? item.source.id,
      controller: item.controller,
      resolving: item.id === resolving?.id,
      targets: [
        ...new Set(
          item.targets
            .flat()
            .map((target) => target.id)
            .filter(
              (id) =>
                visible.has(id) ||
                visibleEffects.has(id) ||
                game.battlefields.some((field) => field.id === id),
            ),
        ),
      ],
    };
  };
  const reveals = new Map<string, { cardId: string; player?: PlayerId }>();
  return {
    decisionOwner: state.winner ? undefined : (state.prompt?.player ?? state.priority),
    pending: projectEffect(ordered[0]),
    queued: ordered.slice(1).flatMap((item) => {
      const effect = projectEffect(item);
      return effect ? [effect] : [];
    }),
    lastEventSequence: state.events.at(-1)?.sequence ?? 0,
    events: state.events.flatMap((event) => {
      const cardVisible = !!event.card && visible.has(event.card);
      const reveal = event.card ? reveals.get(event.card) : undefined;
      const publicDraw =
        event.type === "draw" && reveal?.cardId === event.cardId && reveal?.player === event.player;
      const publicReveal = !!event.cardId && (event.type === "revealed" || publicDraw);
      if (event.type === "revealed" && event.card && event.cardId)
        reveals.set(event.card, { cardId: event.cardId, player: event.player });
      if (publicReveal && event.type === "draw" && event.card) reveals.delete(event.card);
      const publicReturn = event.type === "returned" && event.publicDeparture === true;
      // Drawing is public as a count change, even when the arriving face is private.
      // Other concealed-card observations remain absent from this viewer's stream.
      if (event.card && !cardVisible && !publicReturn && !publicReveal && event.type !== "draw")
        return [];
      return [
        {
          sequence: event.sequence,
          type: event.type,
          ...(event.player ? { player: event.player } : {}),
          ...(cardVisible || publicReturn || publicReveal ? { card: event.card } : {}),
          ...(publicReveal ? { cardId: event.cardId } : {}),
          ...(event.source && visible.has(event.source) ? { source: event.source } : {}),
          ...(cardVisible && event.type === "played" && event.arrival
            ? { arrival: event.arrival }
            : {}),
          ...(event.amount !== undefined ? { amount: event.amount } : {}),
          ...(event.type === "inspectionRecycle" && event.inspectionDrawSequence !== undefined
            ? { inspectionDrawSequence: event.inspectionDrawSequence }
            : {}),
          ...(["damage", "combatDamage"].includes(event.type) && event.damageBatch !== undefined
            ? { damageBatch: event.damageBatch }
            : {}),
          ...(cardVisible &&
          ["moved", "recalled", "played"].includes(event.type) &&
          (event.location === "p1:base" ||
            event.location === "p2:base" ||
            game.battlefields.some((field) => field.id === event.location))
            ? { location: event.location }
            : {}),
          ...(event.type === "shuffled" && event.deck ? { deck: event.deck } : {}),
        },
      ];
    }),
  };
}

/** Shared public board projection for the hosted adapter and local acceptance scenes. */
export function projectAutomatedBoardData(state: GameState, player?: PlayerId) {
  const game = projectGame(state, player);
  const presentation = projectAutomatedPresentation(state, game);
  return {
    game: { ...game, events: presentation.events },
    zoneMightPreviews: zoneMightPreviews(state),
    presentation,
    effectiveMightByCard: Object.fromEntries(
      game.cards.map((card) => [card.id, effectiveMight(state, card)]),
    ),
  };
}
