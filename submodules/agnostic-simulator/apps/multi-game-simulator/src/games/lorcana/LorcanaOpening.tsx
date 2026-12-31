import { Button, Group, Paper, Text } from "@mantine/core";
import {
  buildInteractionSubmission,
  type EngineInteractionView,
  type InteractionSubmission,
} from "@tcg/protocol";
import { TargetModal } from "@tcg/simulator-presentation/target-modal";
import { ChoiceChips } from "@tcg/simulator-ui";
import styles from "./LorcanaBoard.module.css";
import { useState } from "react";
import type { LorcanaTableView } from "./board-projection";

export function LorcanaOpening({
  board,
  view,
  submit,
}: {
  board: LorcanaTableView;
  view: EngineInteractionView;
  submit: (submission: InteractionSubmission) => boolean;
}) {
  const first = view.actions.filter((a) => a.enabled && a.id.startsWith("first:"));
  const alter = view.actions.find((a) => a.enabled && a.intent === "mulligan");
  const [picked, setPicked] = useState<string[]>([]);
  const [hidden, setHidden] = useState(false);
  if (!first.length && !alter) return null;
  if (hidden)
    return (
      <Button className={styles.openingTray} onClick={() => setHidden(false)}>
        Show opening choice
      </Button>
    );
  if (first.length)
    return (
      <Paper
        component="section"
        aria-label="Opening choice"
        className={styles.openingTray}
        withBorder
        p="xs"
      >
        <Group justify="space-between">
          <Text fw={700} size="sm">
            Choose who goes first.
          </Text>
          <ChoiceChips
            selectedIds={[]}
            options={first.map((action) => ({
              id: action.id,
              label: action.id === "first:" + view.actorId ? "You" : "Opponent",
            }))}
            onSelect={([id]) => {
              const action = first.find((candidate) => candidate.id === id);
              if (action) submit(buildInteractionSubmission({ view, action, values: {} }));
            }}
          />
        </Group>
      </Paper>
    );
  if (!alter) return null;
  const input = alter.inputs.find((i) => i.kind === "entity-selection");
  const byId = new Map(board.entities.map((card) => [card.id, card]));
  const cards = (input?.candidates ?? []).flatMap((candidate) => {
    const card = byId.get(candidate.entity.instanceId);
    return card
      ? [
          {
            id: card.id,
            label: card.title,
            imageUrl: card.face === "hidden" ? card.backImageUrl : card.imageUrl,
            aspectRatio: card.imageAspectRatio,
            enabled: candidate.enabled,
          },
        ]
      : [];
  });
  return (
    <TargetModal
      opened
      presentation="dialog"
      title="Choose cards to replace"
      cards={cards}
      mode="select"
      selectedIds={new Set(picked)}
      summary={picked.length + " selected"}
      onClose={() => setHidden(true)}
      onCard={(card) =>
        setPicked((ids) =>
          ids.includes(card.id) ? ids.filter((id) => id !== card.id) : [...ids, card.id],
        )
      }
      footer={
        <Button
          onClick={() =>
            submit(
              buildInteractionSubmission({
                view,
                action: alter,
                values: input ? { [input.id]: picked } : {},
              }),
            )
          }
        >
          {picked.length ? "Replace " + picked.length : "Keep hand"}
        </Button>
      }
    />
  );
}
