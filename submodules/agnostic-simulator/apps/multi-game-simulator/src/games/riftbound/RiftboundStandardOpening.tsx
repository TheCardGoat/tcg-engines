import { m } from "../../i18n/messages";
import "./match-prompts.css";
import { useMediaQuery } from "@mantine/hooks";
import { useState, type ComponentProps, type ReactNode } from "react";
import { Alert, Modal } from "@mantine/core";
import { RiftboundOpponentStatus } from "./RiftboundOpponentStatus";
import { RiftboundOpeningHandPicker } from "./RiftboundOpeningHandPicker";
import {
  prepareMulliganHelper,
  type RiftboundClientMatchStateV1,
  type RiftboundClientMatchActionInputV1,
} from "@tcg/riftbound-tabletop";
import { entityFor } from "./riftbound-entity";
/** The registered champion, field and starter are already locked by shared preparation. */
export function RiftboundStandardOpening({
  state,
  viewerId,
  disabled,
  dispatch,
}: {
  state: RiftboundClientMatchStateV1;
  viewerId: string;
  disabled: boolean;
  dispatch: (action: RiftboundClientMatchActionInputV1) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const pending = state.standardOpening?.pending ?? [];
  const active = pending[0] === viewerId;
  const hand = Object.values(state.cards).filter(
    (card) => card.ownerId === viewerId && card.zone === "hand",
  );
  const firstPlayer =
    state.turn.actorId === viewerId ? m.you_play_first_label() : m.your_opponent_plays_first();
  if (!pending.length) return null;
  if (!active)
    return (
      <div className="riftbound-decision-corner">
        <RiftboundOpponentStatus
          detail={m.your_opponent_is_choosing_their_opening_hand() + " " + firstPlayer}
        />
      </div>
    );
  return (
    <RiftboundOpeningHandOverlay
      firstPlayer={firstPlayer}
      cards={hand.map((card) => entityFor(card, state))}
      disabled={disabled}
      feedback={error && <Alert color="red">{error}</Alert>}
      onConfirm={(selected) => {
        try {
          dispatch(prepareMulliganHelper(state, viewerId, selected).batch);
          setError(null);
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : m.could_not_prepare_opening_hand());
        }
      }}
    />
  );
}

export function RiftboundOpeningHandOverlay({
  firstPlayer,
  feedback,
  onClose,
  ...picker
}: Omit<ComponentProps<typeof RiftboundOpeningHandPicker>, "columns"> & {
  firstPlayer: string;
  feedback?: ReactNode;
  onClose?: () => void;
}) {
  const wide = useMediaQuery("(min-width: 600px)");
  return (
    <Modal
      classNames={{
        content: "riftbound-opening-spread",
        body: "riftbound-opening-spread-body",
        header: "riftbound-opening-spread-header",
      }}
      opened
      onClose={onClose ?? (() => {})}
      withCloseButton={Boolean(onClose)}
      closeButtonProps={{ "aria-label": "Back to match controls" }}
      closeOnEscape={Boolean(onClose)}
      closeOnClickOutside={false}
      fullScreen
      overlayProps={{ backgroundOpacity: 0.25 }}
      title={m.your_opening_hand()}
      zIndex={220}
    >
      <p className="riftbound-opening-spread-instruction">
        {firstPlayer} {m.select_up_to_two_cards_to_replace()}
      </p>
      <RiftboundOpeningHandPicker {...picker} columns={wide ? 4 : 2} />
      {feedback}
    </Modal>
  );
}
