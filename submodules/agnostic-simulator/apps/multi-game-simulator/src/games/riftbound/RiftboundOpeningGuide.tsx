import { RiftboundEntityVisual } from "./RiftboundCardFace";
import { RiftboundStandardOpening } from "./RiftboundStandardOpening";
import { useState } from "react";
import "./riftbound-opening-guide.css";
import { Alert, Button, Group, Stack, Text } from "@mantine/core";
import { CardGrid, SimulatorEntityVisualProvider } from "@tcg/simulator-ui";
import {
  cardLocation,
  prepareTabletopHelper,
  prepareMulliganHelper,
  helperIsCurrent,
  type ManualOperation,
  type TabletopHelperProposal,
  type RiftboundClientMatchStateV1,
  type RiftboundClientMatchActionInputV1,
  type RiftboundClientCardV1,
  type RiftboundClientCardDefinitionV1,
} from "@tcg/riftbound-tabletop";
import { entityFor } from "./riftbound-entity";
import { inspectedEntities } from "./manual-ui-adapter";

const ownCards = (state: RiftboundClientMatchStateV1, viewer: string, zone: string) =>
  Object.values(state.cards).filter((card) => card.ownerId === viewer && card.zone === zone);
const move = (
  card: RiftboundClientCardV1,
  zone: RiftboundClientCardV1["zone"],
  hidden: boolean,
): ManualOperation => ({
  kind: "move",
  sources: [{ id: card.id, zone: card.zone, locationId: cardLocation(card) }],
  zone,
  locationId: card.ownerId,
  placement: "top",
  ready: true,
  hidden,
  keepAnnotations: true,
});
function availableOpeningBattlefields(state: RiftboundClientMatchStateV1, viewer: string) {
  const used = state.battlefieldSeries?.usedNamesByPlayer[viewer] ?? [];
  const committed = state.battlefieldSeries?.selectedNamesByPlayer[viewer];
  return ownCards(state, viewer, "battlefields").filter((card) => {
    const name = state.cardDefinitions[card.cardId]?.name ?? "";
    return !used.includes(name) && (!committed || name === committed);
  });
}
export function prepareOpeningBattlefield(
  state: RiftboundClientMatchStateV1,
  viewer: string,
  selected: string,
) {
  const fields = ownCards(state, viewer, "battlefields");
  if (!availableOpeningBattlefields(state, viewer).some((card) => card.id === selected))
    throw new Error("Choose one of your remaining battlefields.");
  return prepareTabletopHelper(
    state,
    viewer,
    "Choose opening battlefield",
    ["The chosen battlefield stays face up. Other battlefields stay face down in the same pile."],
    [
      ...fields.filter((card) => card.id !== selected),
      ...fields.filter((card) => card.id === selected),
    ].map((card) => move(card, "battlefields", card.id !== selected)),
  );
}
function isChampion(definition: RiftboundClientCardDefinitionV1 | undefined) {
  return (
    !!definition &&
    /unit/i.test(definition.cardType) &&
    (/champion/i.test(definition.cardType) ||
      (definition.tags ?? []).some((tag) => tag.toLowerCase() === "champion"))
  );
}
/** Same Fisher–Yates entropy source as assisted practice; hosted execution may reshuffle. */
function shuffled(ids: string[], chooseIndex: (limit: number) => number) {
  const order = [...ids];
  for (let index = order.length - 1; index > 0; index--) {
    const other = chooseIndex(index + 1);
    if (!Number.isInteger(other) || other < 0 || other > index)
      throw new Error("Invalid shuffle index");
    [order[index], order[other]] = [order[other]!, order[index]!];
  }
  return order;
}
export function prepareOpeningChampion(
  state: RiftboundClientMatchStateV1,
  viewer: string,
  selected: string,
  chooseIndex: (limit: number) => number = (limit) =>
    crypto.getRandomValues(new Uint32Array(1))[0]! % limit,
) {
  const peek = Object.values(state.manual?.inspections ?? {}).find(
    (item) => item.actorId === viewer && item.zone === "deck",
  );
  const card = state.cards[selected];
  if (
    !peek?.cards.includes(selected) ||
    !card ||
    card.ownerId !== viewer ||
    card.zone !== "deck" ||
    card.cardId === "hidden" ||
    !isChampion(state.cardDefinitions[card.cardId])
  )
    throw new Error("Inspect your deck and choose a champion.");
  return prepareTabletopHelper(
    state,
    viewer,
    "Choose opening champion",
    ["Put the chosen card in your Champion zone and shuffle the remaining main deck."],
    [
      { kind: "close_inspection", id: peek.id },
      move(card, "champion", false),
      {
        kind: "shuffle_pile",
        zone: "deck",
        order: shuffled(
          ownCards(state, viewer, "deck")
            .filter((item) => item.id !== selected)
            .map((item) => item.id),
          chooseIndex,
        ),
        unrecycledOnly: false,
      },
    ],
  );
}

export function isManualOpeningState(state: RiftboundClientMatchStateV1, viewerId: string) {
  if (state.standardOpening)
    return !state.terminal && state.standardOpening.pending.includes(viewerId);
  return (
    !state.terminal &&
    state.runtimeProfile !== "automated-practice" &&
    state.players.includes(viewerId) &&
    !Object.values(state.cards).some(
      (card) =>
        card.ownerId === viewerId &&
        [
          "hand",
          "champion",
          "base",
          "play",
          "battlefieldTwo",
          "battlefieldThree",
          "runes",
        ].includes(card.zone),
    )
  );
}

/** Manual setup uses the same observed-revision commands as the tabletop tools. */
export function RiftboundOpeningGuide({
  state,
  viewerId,
  disabled = false,
  dispatch,
}: {
  state: RiftboundClientMatchStateV1;
  viewerId: string;
  disabled?: boolean;
  dispatch: (action: RiftboundClientMatchActionInputV1) => void;
}) {
  const hand = ownCards(state, viewerId, "hand");
  const [open, setOpen] = useState(() => isManualOpeningState(state, viewerId));
  const [step, setStep] = useState<"field" | "champion" | "draw" | "mulligan">("field");
  const [selected, setSelected] = useState<string[]>([]);
  const [proposal, setProposal] = useState<TabletopHelperProposal | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (
    state.terminal ||
    state.runtimeProfile === "automated-practice" ||
    !state.players.includes(viewerId)
  )
    return null;
  if (state.standardOpening)
    return (
      <RiftboundStandardOpening
        state={state}
        viewerId={viewerId}
        disabled={disabled}
        dispatch={dispatch}
      />
    );
  const fields = availableOpeningBattlefields(state, viewerId);
  const usedFields = state.battlefieldSeries?.usedNamesByPlayer[viewerId] ?? [];
  const committedField = state.battlefieldSeries?.selectedNamesByPlayer[viewerId];
  const inspected = inspectedEntities(state, viewerId, "deck");
  const options =
    step === "field"
      ? committedField
        ? []
        : fields.map((card) => entityFor({ ...card, face: "up" }, state))
      : step === "champion"
        ? inspected.filter((entity) =>
            isChampion(state.cardDefinitions[state.cards[entity.id]?.cardId ?? ""]),
          )
        : step === "mulligan"
          ? hand.map((card) => entityFor(card, state))
          : [];
  const fieldSelectionAvailable =
    step !== "field" || (!committedField && fields.some((card) => card.id === selected[0]));
  const advance = () => {
    setSelected([]);
    setProposal(null);
    setError(null);
    if (step === "mulligan") setOpen(false);
    else setStep(step === "field" ? "champion" : step === "champion" ? "draw" : "mulligan");
  };
  const send = (action: RiftboundClientMatchActionInputV1) => {
    if (!disabled) dispatch(action);
  };
  const review = () => {
    try {
      setProposal(
        step === "field"
          ? prepareOpeningBattlefield(state, viewerId, selected[0] ?? "")
          : step === "champion"
            ? prepareOpeningChampion(state, viewerId, selected[0] ?? "")
            : prepareMulliganHelper(state, viewerId, selected),
      );
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Cannot prepare setup.");
    }
  };
  return (
    <section aria-label="Opening setup" className="riftbound-opening-guide">
      <Button variant="subtle" fullWidth aria-expanded={open} onClick={() => setOpen(!open)}>
        Opening setup
      </Button>
      {open && (
        <Stack gap="xs" className="riftbound-opening-guide-content" key={`${step}:${!!proposal}`}>
          <Text size="xs" c="dimmed">
            Manual setup. Agree on first player and the format's battlefield choice before you
            confirm.
          </Text>
          <Group gap={4}>
            {(["field", "champion", "draw", "mulligan"] as const).map((value, index) => (
              <Button
                key={value}
                size="compact-xs"
                variant={step === value ? "filled" : "subtle"}
                onClick={() => {
                  setStep(value);
                  setProposal(null);
                  setSelected([]);
                }}
              >
                {index + 1}.{" "}
                {value === "field"
                  ? "Field"
                  : value === "draw"
                    ? "Hand"
                    : value === "champion"
                      ? "Champion"
                      : "Mulligan"}
              </Button>
            ))}
          </Group>
          {step === "field" && committedField && (
            <Text size="xs">
              Battlefield selected: {committedField}. This choice is fixed for this game and after a
              draw.
            </Text>
          )}
          {step === "field" && !committedField && usedFields.length > 0 && (
            <Text size="xs">
              {fields.length} battlefield{fields.length === 1 ? "" : "s"} available. Battlefields
              used in earlier completed games cannot be chosen again.
            </Text>
          )}
          {step === "field" && !committedField && !fields.length && (
            <Alert color="yellow">
              No unused battlefield is available. Check the series setup.
            </Alert>
          )}
          {error && <Alert color="red">{error}</Alert>}
          {proposal ? (
            <>
              <Text fw={600} size="sm">
                {proposal.title}
              </Text>
              {proposal.details.map((line) => (
                <Text size="xs" key={line}>
                  {line}
                </Text>
              ))}
              {!helperIsCurrent(state, viewerId, proposal) && (
                <Text size="xs" c="yellow">
                  The table changed. Review this step again.
                </Text>
              )}
              <Button
                disabled={
                  disabled ||
                  !fieldSelectionAvailable ||
                  !helperIsCurrent(state, viewerId, proposal)
                }
                onClick={() => {
                  if (fieldSelectionAvailable && helperIsCurrent(state, viewerId, proposal)) {
                    send(proposal.batch);
                    advance();
                  }
                }}
              >
                Confirm setup step
              </Button>
              <Button variant="subtle" onClick={() => setProposal(null)}>
                Edit setup step
              </Button>
            </>
          ) : (
            <>
              {step === "champion" && !inspected.length && (
                <Button
                  disabled={disabled || !ownCards(state, viewerId, "deck").length}
                  onClick={() =>
                    send(
                      prepareTabletopHelper(
                        state,
                        viewerId,
                        "Inspect deck for champion",
                        [],
                        [
                          {
                            kind: "inspect",
                            id: crypto.randomUUID(),
                            zone: "deck",
                            edge: "top",
                            count: ownCards(state, viewerId, "deck").length,
                          },
                        ],
                      ).batch,
                    )
                  }
                >
                  Inspect deck for champion
                </Button>
              )}
              {step === "champion" && !!inspected.length && (
                <Text size="xs">Choose the Champion unit that matches your Legend.</Text>
              )}
              {!!options.length && (
                <div style={{ maxHeight: 310, overflowY: "auto", padding: 4 }}>
                  <SimulatorEntityVisualProvider renderer={RiftboundEntityVisual}>
                    <CardGrid
                      entities={options}
                      columns={2}
                      compact
                      animated={false}
                      showTitles
                      ariaLabel="Opening setup cards"
                      interactionStateFor={(entity) =>
                        selected.includes(entity.id)
                          ? { kind: "selected", actionCount: 1 }
                          : { kind: "idle" }
                      }
                      onSelect={(entity) =>
                        setSelected((current) =>
                          step === "mulligan"
                            ? current.includes(entity.id)
                              ? current.filter((id) => id !== entity.id)
                              : current.length < 2
                                ? [...current, entity.id]
                                : current
                            : [entity.id],
                        )
                      }
                    />
                  </SimulatorEntityVisualProvider>
                </div>
              )}
              {step === "draw" ? (
                <Button
                  disabled={
                    disabled || hand.length > 0 || ownCards(state, viewerId, "deck").length < 4
                  }
                  onClick={() => {
                    send({ type: "draw", ownerId: viewerId, count: 4 });
                    advance();
                  }}
                >
                  Draw opening four
                </Button>
              ) : (
                <Button
                  disabled={
                    disabled ||
                    (step !== "mulligan" && !selected.length) ||
                    (step === "field" && !fieldSelectionAvailable) ||
                    (step === "mulligan" && !hand.length)
                  }
                  onClick={review}
                >
                  {step === "mulligan" && !selected.length
                    ? "Keep opening hand"
                    : "Review setup step"}
                </Button>
              )}
              {step === "draw" && hand.length > 0 && (
                <Text size="xs">Your hand already has {hand.length} cards.</Text>
              )}
              <Button variant="subtle" onClick={advance}>
                Step already complete
              </Button>
            </>
          )}
        </Stack>
      )}
    </section>
  );
}
