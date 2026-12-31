import { pointerWithin, rectIntersection } from "@dnd-kit/core";
import { TargetModal } from "@tcg/simulator-presentation/target-modal";
import { Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { Badge, Button, ActionIcon, Group, Text } from "@mantine/core";
import {
  CardInspectionDialog,
  CardInspectionLayout,
  CardActionPicker,
  useCardInteractionController,
  useInteractionBoard,
  useInteractionDraft,
  CardFace,
  DeckStackZone,
  DiscardPileZone,
  CardFan,
  FaceDownCards,
  PointerDragDropSurface,
  PointerDraggable,
  PointerDroppable,
  SimulatorEntityVisualProvider,
  type SimulatorEntityVisualProps,
} from "@tcg/simulator-ui";
import { useState } from "react";
import type { EngineInteractionView } from "@tcg/protocol";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import styles from "./LorcanaBoard.module.css";
import { LorcanaPlayArea, squareBack, tableArtwork } from "./LorcanaPlayArea";
import type { LorcanaTableView } from "./board-projection";

function LorcanaCardFace({ entity, density, className, faceProps }: SimulatorEntityVisualProps) {
  return (
    <div className={className}>
      <CardFace as="div" entity={entity} density={density} fullImageFit="contain" {...faceProps} />
    </div>
  );
}

/** Printed text plus the values the projection reports now, so modified stats stay readable. */
export function LorcanaCardDetails({ entity }: { entity: SimulatorEntity }) {
  return (
    <>
      {entity.stats.length > 0 && (
        <Group gap={6}>
          {entity.stats.map((stat) => (
            <Badge
              key={stat.label}
              variant="light"
              radius="sm"
              styles={{ root: { textTransform: "none" } }}
            >
              {stat.label} {stat.value}
            </Badge>
          ))}
        </Group>
      )}
      {entity.details?.rules.map((rule) => (
        <Text key={rule.id}>
          {rule.label && <strong>{rule.label} </strong>}
          {rule.text}
        </Text>
      ))}
    </>
  );
}

export function LorcanaBoard({
  board,
  interaction,
  disabled,
}: {
  board: LorcanaTableView;
  interaction: EngineInteractionView;
  disabled: boolean;
}) {
  const draft = useInteractionDraft();
  const targeting = useInteractionBoard(interaction, disabled);
  const [inspectedId, inspect] = useState<string | null>(null);
  const inspected = board.entities.find(
    (entity) => entity.id === inspectedId && entity.face !== "hidden",
  );
  const controls = useCardInteractionController({
    actions:
      disabled || draft.active
        ? []
        : interaction.actions.flatMap((action) =>
            action.enabled && action.source?.kind === "card"
              ? [
                  {
                    id: action.id,
                    label: action.text.key,
                    sourceEntityIds: [action.source.instanceId],
                  },
                ]
              : [],
          ),
    targetableEntityIds: targeting.candidateIds,
    onTarget: (card) => targeting.selectEntity(card.id),
    onExecute: draft.begin,
    onInspect: (card) => {
      if (card.face !== "hidden") inspect(card.id);
    },
  });
  const cardProps = {
    onSelect: controls.activate,
    interactionStateFor: (card: SimulatorEntity) =>
      targeting.selectedIds.has(card.id)
        ? { kind: "selected" as const, actionCount: 1 }
        : controls.stateFor(card),
  };
  const [pileId, setPileId] = useState<string | null>(null);
  const pile = board.table.zones.find((zone) => zone.id === pileId);
  const pileIds =
    pile?.role === "discard" ? [...pile.entityIds].reverse() : (pile?.entityIds ?? []);
  const byId = new Map(board.entities.map((card) => [card.id, card]));
  const [tucked, setTucked] = useState<ReadonlySet<string>>(new Set());
  const [inkRequest, setInkRequest] = useState<string | null>(null);
  const inkActions = new Map<string, EngineInteractionView["actions"][number]>();
  if (!disabled && !draft.active) {
    for (const action of interaction.actions) {
      if (action.enabled && action.intent === "resource-card" && action.source?.kind === "card") {
        inkActions.set(action.source.instanceId, action);
      }
    }
  }
  const inkZone = board.table.zones.find(
    (zone) => zone.role === "resource" && zone.ownerId === interaction.actorId,
  );
  const request = interaction.actorId + ":" + interaction.stateVersion;
  const seats = [...board.table.seats].sort(
    (a, b) => Number(a.perspective === "bottom") - Number(b.perspective === "bottom"),
  );
  return (
    <SimulatorEntityVisualProvider renderer={LorcanaCardFace}>
      <CardActionPicker
        model={controls.actionPicker}
        onChoose={controls.executeAction}
        onClose={controls.clear}
      />
      <CardInspectionDialog
        landscapeColumns
        opened={!!inspected}
        onClose={() => inspect(null)}
        title={inspected?.title}
        centered
      >
        {inspected && (
          <CardInspectionLayout
            aspectRatio={inspected.imageAspectRatio}
            artwork={<CardFace as="div" density="full" fullImageFit="contain" entity={inspected} />}
          >
            <LorcanaCardDetails entity={inspected} />
          </CardInspectionLayout>
        )}
      </CardInspectionDialog>
      {pile && (
        <TargetModal
          opened
          title={[seats.find((seat) => seat.id === pile.ownerId)?.label, pile.label]
            .filter(Boolean)
            .join(" · ")}
          emptyMessage="No cards in this pile."
          cards={pileIds
            .flatMap((id) => byId.get(id) ?? [])
            .map((card) => ({
              id: card.id,
              label: card.title,
              imageUrl: card.face === "hidden" ? card.backImageUrl : card.imageUrl,
              enabled: card.face !== "hidden" || targeting.candidateIds.has(card.id),
            }))}
          mode={draft.active ? "select" : "inspect"}
          onClose={() => setPileId(null)}
          onCard={({ id }) => {
            const card = byId.get(id);
            if (card) {
              setPileId(null);
              controls.activate(card);
            }
          }}
        />
      )}
      {inkRequest === request && inkActions.size > 0 && (
        <TargetModal
          opened
          mode="select"
          title="Choose a card to ink"
          closeLabel="Cancel"
          cards={[...inkActions.keys()].flatMap((id) => {
            const card = byId.get(id);
            return card && card.face !== "hidden"
              ? [
                  {
                    id,
                    label: card.title,
                    imageUrl: card.imageUrl,
                    aspectRatio: card.imageAspectRatio,
                  },
                ]
              : [];
          })}
          onClose={() => setInkRequest(null)}
          onCard={({ id }) => {
            const action = inkActions.get(id);
            if (action) draft.begin(action.id);
            setInkRequest(null);
          }}
        />
      )}
      <PointerDragDropSurface
        id="lorcana-ink"
        cancelKey={request}
        collisionDetection={(args) =>
          args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args)
        }
        decodeSource={(id) => (inkActions.has(id) ? id : null)}
        renderOverlay={(id) => {
          const card = byId.get(id);
          return card ? <img src={tableArtwork(card)} alt={card.title} width={90} /> : null;
        }}
        onDragEnd={(id, over) => {
          const action = id && inkActions.get(id);
          if (!action || !inkZone || over !== inkZone.id) return { kind: "rejected" };
          draft.begin(action.id);
          return { kind: "accepted" };
        }}
      >
        <div className={styles.table} role="region" aria-label="Lorcana table">
          {seats.map((seat) => {
            const zones = board.table.zones.filter((zone) => zone.ownerId === seat.id);
            const hand = zones.find((zone) => zone.role === "hand")!;
            const play = zones.find((zone) => zone.role === "battlefield")!;
            const handCards = hand.entityIds.flatMap((id) => byId.get(id) ?? []);
            const upper = seat.perspective === "top";
            const active = seat.id === board.table.status.activeSeatId;
            const readyInk = seat.counters.find((counter) => counter.label === "Ready ink")?.value;
            return (
              <section
                key={seat.id}
                className={styles.seat}
                data-side={seat.perspective}
                data-active={active}
                aria-label={seat.label}
              >
                {Boolean(hand.count) && (
                  <Button
                    size="compact-xs"
                    variant="filled"
                    color="dark"
                    className={styles.handToggle}
                    aria-expanded={!tucked.has(hand.id)}
                    aria-controls={hand.id}
                    aria-label={
                      (tucked.has(hand.id) ? "Show hand" : "Hide hand") + " · " + seat.label
                    }
                    leftSection={tucked.has(hand.id) ? <Eye size={12} /> : <EyeOff size={12} />}
                    onClick={() =>
                      setTucked((current) => {
                        const next = new Set(current);
                        if (next.has(hand.id)) next.delete(hand.id);
                        else next.add(hand.id);
                        return next;
                      })
                    }
                  >
                    {tucked.has(hand.id) ? "Show hand" : "Hide hand"}
                  </Button>
                )}
                <div
                  id={hand.id}
                  hidden={tucked.has(hand.id)}
                  className={styles.hand}
                  data-zone-id={hand.id}
                  aria-label={hand.label + ", " + hand.count}
                >
                  {handCards.length > 0 ? (
                    <CardFan
                      entities={handCards}
                      zone={hand}
                      cardWidth={106}
                      ariaLabel={seat.label + " hand"}
                      layoutOverride="desktop"
                      fanStyle="spread"
                      renderCard={(card, index) => {
                        // The renderer receives an anonymous back. Keep the engine
                        // identity in the input handler for permitted face-down choices.
                        const choice = handCards[index]!;
                        const face = (
                          <button
                            className={styles.handCard}
                            type="button"
                            disabled={
                              card.face === "hidden" && !targeting.candidateIds.has(choice.id)
                            }
                            onKeyDown={(event) => {
                              // A focused card opens its action menu. The ink picker is the keyboard drop alternative.
                              if (event.key === "Enter" || event.key === " ")
                                event.stopPropagation();
                            }}
                            onClick={() => controls.activate(choice)}
                            aria-label={card.title}
                            data-state={cardProps.interactionStateFor(choice).kind}
                          >
                            {tableArtwork(card) ? (
                              <img
                                src={
                                  card.face === "hidden" ? card.backImageUrl : tableArtwork(card)
                                }
                                alt=""
                              />
                            ) : (
                              card.title
                            )}
                          </button>
                        );
                        return card.face === "public" && inkActions.has(card.id) ? (
                          <PointerDraggable
                            id={card.id}
                            role="presentation"
                            tabIndex={-1}
                            transformBehavior="overlay-only"
                          >
                            {face}
                          </PointerDraggable>
                        ) : (
                          face
                        );
                      }}
                    />
                  ) : hand.count ? (
                    <FaceDownCards
                      className={styles.hiddenHand}
                      count={hand.count}
                      limit={10}
                      renderBack={() => <img src={squareBack} alt="" />}
                    >
                      <span>
                        {hand.count} {hand.count === 1 ? "card" : "cards"}
                      </span>
                    </FaceDownCards>
                  ) : (
                    <small>0 cards</small>
                  )}
                </div>
                <div className={styles.mat}>
                  <div className={styles.bar}>
                    {zones
                      .filter(
                        (zone) =>
                          ["resource", "deck", "discard", "custom"].includes(zone.role) &&
                          (zone.role !== "custom" || zone.count),
                      )
                      .map((zone) => {
                        const count = zone.count ?? zone.entityIds.length;
                        const isInk = zone.role === "resource";
                        const cards = zone.entityIds.flatMap((id) => byId.get(id) ?? []);
                        const canOpen = cards.some(
                          (card) => card.face !== "hidden" || targeting.candidateIds.has(card.id),
                        );
                        if (zone.role === "deck" || zone.role === "discard") {
                          const isDiscard = zone.role === "discard";
                          return (
                            <div key={zone.id} className={styles.sidePile}>
                              {isDiscard ? (
                                <DiscardPileZone
                                  zone={zone}
                                  entities={cards.slice(-1)}
                                  entityCount={count}
                                  showEmptyState={false}
                                  className={styles.zoneStack}
                                  renderTopEntity={(card) => (
                                    <img
                                      alt=""
                                      className={styles.pileArt}
                                      src={
                                        card.face === "hidden"
                                          ? squareBack
                                          : card.imageUrl?.replace(
                                              /\/[A-Z-]+\/([^/]+)\/([^/]+)$/,
                                              "/$1/art_only/$2",
                                            )
                                      }
                                    />
                                  )}
                                />
                              ) : (
                                <DeckStackZone
                                  zone={zone}
                                  entities={cards}
                                  entityCount={count}
                                  className={styles.zoneStack}
                                  renderTopEntity={() => (
                                    <img alt="" src={squareBack} className={styles.pileArt} />
                                  )}
                                />
                              )}
                              {isDiscard && !count && (
                                <Trash2 aria-hidden className={styles.discardIcon} />
                              )}
                              {(isDiscard || canOpen) && (
                                <button
                                  className={styles.openPile}
                                  type="button"
                                  aria-haspopup="dialog"
                                  aria-label={
                                    zone.label + ", " + count + (count === 1 ? " card" : " cards")
                                  }
                                  onClick={() => setPileId(zone.id)}
                                />
                              )}
                            </div>
                          );
                        }
                        const pileButton = (
                          <button
                            key={zone.id}
                            className={styles.pile}
                            data-zone-id={zone.id}
                            data-role={zone.role}
                            disabled={!canOpen}
                            onClick={() => setPileId(zone.id)}
                            aria-label={
                              zone.label + ", " + count + (count === 1 ? " card" : " cards")
                            }
                            title={zone.label + " · " + zone.count}
                          >
                            {isInk && (
                              <span className={styles.inkCount}>
                                Ink {readyInk}/{zone.count}
                              </span>
                            )}
                            <FaceDownCards
                              as="span"
                              className={styles.stack}
                              count={count}
                              limit={isInk ? 12 : 1}
                              renderBack={() => <img src={squareBack} alt="" />}
                            />
                            {isInk && count > 12 && <small>+{count - 12}</small>}
                            {!isInk && (
                              <small>
                                {zone.label} {zone.count}
                              </small>
                            )}
                          </button>
                        );
                        if (!isInk || zone.id !== inkZone?.id || !inkActions.size)
                          return pileButton;
                        return (
                          <PointerDroppable key={zone.id} id={zone.id} className={styles.inkTarget}>
                            <ActionIcon
                              size="sm"
                              variant="light"
                              aria-haspopup="dialog"
                              aria-label="Ink a card"
                              title="Ink a card"
                              onClick={() => setInkRequest(request)}
                            >
                              <Plus size={16} />
                            </ActionIcon>
                            {pileButton}
                          </PointerDroppable>
                        );
                      })}
                  </div>
                  <LorcanaPlayArea
                    cards={play.entityIds.flatMap((id) => byId.get(id) ?? [])}
                    stateFor={cardProps.interactionStateFor}
                    activate={controls.activate}
                    upper={upper}
                  />
                  <div className={styles.status}>
                    <span title={seat.label}>
                      {seat.label} · Lore {seat.counters.find((c) => c.label === "Lore")?.value}
                    </span>
                    {active && (
                      <strong>
                        {disabled || seat.id !== interaction.actorId ? "Priority" : "Your priority"}
                      </strong>
                    )}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      </PointerDragDropSurface>
    </SimulatorEntityVisualProvider>
  );
}
