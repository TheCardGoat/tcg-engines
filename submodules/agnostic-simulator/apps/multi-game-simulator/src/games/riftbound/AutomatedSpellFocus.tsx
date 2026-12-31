import { m } from "../../i18n/messages";
import { useLayoutEffect, useMemo, useState } from "react";
import { RiftboundPhoneChain } from "./RiftboundPhoneChain";
import { isLandscapePhone } from "./board-layout";
import { useMediaQuery, useViewportSize } from "@mantine/hooks";
import type { RiftboundAutomatedPresentation } from "@tcg/riftbound-server-adapter/automated-view-contract";
import type { GameState, PlayerId } from "@tcg/riftbound-engine";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import {
  CardPresentationPlane,
  TargetingOverlay,
  PendingResolutionCards,
  PointerAimOverlay,
  type PendingResolutionCard,
  type CardStageTravel,
} from "@tcg/simulator-ui";
import { entityFor } from "./riftbound-entity";
import { useRiftboundPresentation } from "./card-localization";
import "./automated-spell-focus.css";
import { useRiftboundNeedsLandscape } from "./use-riftbound-orientation";
import { RiftboundEntityVisual } from "./RiftboundCardFace";
import { RiftboundCardInspection } from "./RiftboundCardInspection";

type PendingEffect = NonNullable<RiftboundAutomatedPresentation["pending"]>;

export interface DraftSpellStage {
  pending: PendingEffect;
  board: RiftboundClientMatchStateV1;
  travel?: CardStageTravel;
  aim?: { targetSelectors: readonly string[]; initialPoint?: { left: number; top: number } };
}

function lastPriorityPass(state: GameState): PlayerId | undefined {
  if (!state.prompt && !state.resolution && state.chain.length && state.passes === 1)
    return state.priority === "p1" ? "p2" : "p1";
}

/** The engine owns lifetime; a cosmetic timer cannot end a pending decision. */
export function pendingAutomatedCard(
  state: GameState,
  board: RiftboundClientMatchStateV1,
  viewer: PlayerId,
  locale = "en-US",
): PendingResolutionCard | null {
  const item = state.resolution?.item ?? state.chain.at(-1);
  return pendingProjectedCard(
    item
      ? {
          id: item.id,
          card: item.spell ?? item.source.id,
          controller: item.controller,
          resolving: !!state.resolution,
          targets: item.targets.flat().map((target) => target.id),
        }
      : undefined,
    board,
    viewer,
    locale,
    lastPriorityPass(state),
  );
}

export function pendingProjectedCard(
  pending: RiftboundAutomatedPresentation["pending"],
  board: RiftboundClientMatchStateV1,
  viewer: PlayerId,
  locale = "en-US",
  passedBy?: PlayerId,
): PendingResolutionCard | null {
  if (!pending) return null;
  const card = board.cards[pending.card];
  // A projected reference never grants permission to reveal a concealed face.
  if (!card || card.face !== "up") return null;
  const choosingTarget = pending.id.startsWith("choosing:");
  const ephemeral = choosingTarget || pending.id.startsWith("draft:");
  const battlefieldAbility = !ephemeral && card.zone === "battlefields";
  let label = pending.resolving ? m.resolving_label() : m.resolves_next();
  if (ephemeral) label = choosingTarget ? m.choosing_target() : m.choosing();
  else if (battlefieldAbility)
    label = pending.resolving ? m.resolving_battlefield_ability() : m.battlefield_ability_up_next();
  else if (card.zone === "chain" && !pending.resolving)
    label = passedBy
      ? passedBy === viewer
        ? m.chain_you_passed_priority()
        : m.chain_opponent_passed_priority()
      : m.on_chain();
  return {
    ephemeral,
    showSourceCaption: battlefieldAbility || (!ephemeral && card.zone === "chain"),
    entity: entityFor(card, board, true, locale),
    anchorId: `riftbound-pending:${pending.id}`,
    label,
    ownerLabel: pending.controller === viewer ? m.you() : m.opponent(),
    ownerTone: pending.controller === viewer ? "local" : "opponent",
    instanceKey: card.zone === "chain" || ephemeral ? card.id : pending.id,
    side: pending.controller === viewer ? "right" : "left",
  };
}

export function AutomatedSpellFocus({
  state,
  board,
  viewer = "p1",
  effectsPending = false,
  draftStage,
}: {
  state: GameState;
  board: RiftboundClientMatchStateV1;
  viewer?: PlayerId;
  effectsPending?: boolean;
  draftStage?: DraftSpellStage;
}) {
  const ordered = useMemo(() => {
    const resolving = state.resolution?.item;
    const items = [...state.chain].reverse().filter((item) => item.id !== resolving?.id);
    if (resolving) items.unshift(resolving);
    return items.map(
      (item): PendingEffect => ({
        id: item.id,
        card: item.spell ?? item.source.id,
        controller: item.controller,
        resolving: item.id === resolving?.id,
        targets: item.targets.flat().map((target) => target.id),
      }),
    );
  }, [state.chain, state.resolution?.item]);
  const queued = useMemo(
    () =>
      ordered.filter((item, index) =>
        draftStage ? item.card !== draftStage.pending.card : index > 0,
      ),
    [ordered, draftStage?.pending.card],
  );
  return (
    <ProjectedSpellFocus
      pending={draftStage?.pending ?? ordered[0]}
      passedBy={draftStage ? undefined : lastPriorityPass(state)}
      queued={queued}
      board={draftStage?.board ?? board}
      travel={draftStage?.travel}
      aim={draftStage?.aim}
      viewer={viewer}
      effectsPending={effectsPending}
    />
  );
}

export function ProjectedSpellFocus({
  pending,
  queued,
  passedBy,
  board,
  viewer = "p1",
  effectsPending = false,
  travel,
  aim,
}: {
  pending: RiftboundAutomatedPresentation["pending"];
  queued?: RiftboundAutomatedPresentation["queued"];
  passedBy?: PlayerId;
  board: RiftboundClientMatchStateV1;
  viewer?: PlayerId;
  effectsPending?: boolean;
  travel?: CardStageTravel;
  aim?: DraftSpellStage["aim"];
}) {
  const { locale } = useRiftboundPresentation();
  const phone = isLandscapePhone(useViewportSize());
  // The phone strip has no travel animation to complete a canceled draft.
  useLayoutEffect(() => {
    if (phone && travel?.returning) travel.onReturned?.();
  }, [phone, travel]);
  const needsLandscape = useRiftboundNeedsLandscape();
  // A tap leaves no cursor. Keep the actual target links without drawing a
  // draft arrow back to the last touched card, page arrow or payment button.
  const touchOnly = useMediaQuery("(hover: none) and (pointer: coarse)");
  const [inspectedId, setInspectedId] = useState<string>();
  const card = useMemo(
    () => pendingProjectedCard(pending, board, viewer, locale, passedBy),
    [pending, board, viewer, locale, passedBy],
  );
  const [previewAnchor, setPreviewAnchor] = useState<string>();
  const waiting = useMemo(
    () =>
      (queued ?? []).flatMap((item) => {
        const projected = pendingProjectedCard(item, board, viewer, locale);
        return projected ? [{ item, card: projected }] : [];
      }),
    [queued, board, viewer, locale],
  );
  const waitingCards = useMemo(() => waiting.map((entry) => entry.card), [waiting]);
  const targets = useMemo(() => {
    if (!card || !pending || aim) return { board: [], chain: [] };
    const shown = phone ? waiting : waiting.slice(0, 2);
    const preview = shown.find((entry) => entry.card.anchorId === previewAnchor);
    const active = preview ?? { item: pending, card };
    const visible = [{ item: pending, card }, ...shown];
    const ids = [...new Set(active.item.targets ?? [])];
    const intent = { id: active.item.id, sourceEntityId: active.card.anchorId, targetZoneIds: [] };
    const boardIds = ids.filter(
      (id) => board.cards[id]?.face === "up" && board.cards[id]?.zone !== "chain",
    );
    const chainIds = ids.flatMap((id) => {
      const target = visible.find(
        (entry) =>
          entry.item.id === id || (entry.item.card === id && board.cards[id]?.zone === "chain"),
      );
      return target ? [target.card.anchorId] : [];
    });
    return {
      board: boardIds.length ? [{ ...intent, targetEntityIds: boardIds }] : [],
      chain: chainIds.length ? [{ ...intent, targetEntityIds: chainIds }] : [],
    };
  }, [card, pending, waiting, previewAnchor, board, aim, phone]);
  return (
    <CardPresentationPlane
      layer="sceneFocus"
      portal
      className="riftbound-automated-spell-plane"
      inert={needsLandscape}
      aria-hidden={needsLandscape}
    >
      {aim && card && !touchOnly && (
        <PointerAimOverlay
          sourceSelector={`[data-sim-anchor-id="${CSS.escape(card.anchorId)}"]`}
          targetSelectors={aim.targetSelectors}
          initialPoint={aim.initialPoint}
        />
      )}
      <TargetingOverlay
        targetingIntents={targets.board}
        containerSelector=".riftbound-automated-spell-plane"
        entitySelector={pendingAnchorSelector}
        globalAnchors
        trackAnchors
        anchorEdges={false}
        className="riftbound-pending-links"
        showSpotlight={false}
        animated={false}
        variant="effect"
        arrowColor="#d6c699"
      />
      <TargetingOverlay
        targetingIntents={targets.chain}
        containerSelector=".riftbound-automated-spell-plane"
        entitySelector={chainAnchorSelector}
        globalAnchors
        trackAnchors
        className="riftbound-chain-links"
        showSpotlight={false}
        animated={false}
        variant="chain"
        arrowColor="#ffe0a3"
      />
      {phone ? (
        <RiftboundPhoneChain
          stack={board.players.length === 2}
          key={card?.anchorId}
          cards={card ? [card, ...waitingCards] : waitingCards}
          inspect={setInspectedId}
        />
      ) : (
        <PendingResolutionCards
          current={card}
          entityRenderer={RiftboundEntityVisual}
          queued={waitingCards}
          previewAnchor={previewAnchor}
          onPreviewAnchor={setPreviewAnchor}
          travel={travel}
          effectsPending={effectsPending}
          onInspect={(entity) => setInspectedId(entity.id)}
          elevated
          movable
          showLabel={false}
          entityClassName="riftbound-floating-spell"
          testId="automated-pending-card"
        />
      )}
      <RiftboundCardInspection
        card={inspectedId ? board.cards[inspectedId] : undefined}
        state={board}
        viewerId={viewer}
        readOnly
        onClose={() => setInspectedId(undefined)}
        onInspect={setInspectedId}
      />
    </CardPresentationPlane>
  );
}

function pendingAnchorSelector(id: string) {
  return id.startsWith("riftbound-pending:")
    ? `[data-sim-anchor-id="${CSS.escape(id)}"]`
    : `[data-riftbound-card="${CSS.escape(id)}"]`;
}

function chainAnchorSelector(id: string) {
  return `${pendingAnchorSelector(id)} [data-stack-link]`;
}
