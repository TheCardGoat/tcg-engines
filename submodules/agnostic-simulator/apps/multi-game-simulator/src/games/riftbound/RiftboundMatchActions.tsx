import { m } from "../../i18n/messages";
import "./match-prompts.css";
import { Button, Group, Modal, Text } from "@mantine/core";
import { useState } from "react";

export function RiftboundMatchActions({
  onDraw,
  onConcede,
  disabled,
}: {
  readonly onDraw: () => void;
  readonly onConcede: () => void;
  readonly disabled: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <div className="riftbound-actions">
        <button type="button" disabled={disabled} onClick={onDraw}>
          {m.draw()}
        </button>
        <button
          type="button"
          data-destructive
          disabled={disabled}
          onClick={() => setConfirming(true)}
        >
          {m.concede()}
        </button>
      </div>
      <Modal
        classNames={{ content: "riftbound-match-dialog" }}
        opened={confirming}
        onClose={() => setConfirming(false)}
        centered
        title={m.concede_this_game()}
        onKeyDown={(event) => {
          if (event.key !== "Escape") event.stopPropagation();
        }}
      >
        <Text size="sm">{m.this_records_a_loss_for_this_game_and_cannot_be()}</Text>
        <Group justify="flex-end" mt="lg">
          <Button variant="default" onClick={() => setConfirming(false)}>
            {m.keep_playing()}
          </Button>
          <Button
            color="red"
            disabled={disabled}
            onClick={() => {
              setConfirming(false);
              onConcede();
            }}
          >
            {m.concede_game()}
          </Button>
        </Group>
      </Modal>
    </>
  );
}
