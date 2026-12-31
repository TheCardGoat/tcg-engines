import { m } from "../../i18n/messages";
import { useRiftboundPresentation } from "./card-localization";
import { useLayoutEffect, useState } from "react";
import { CardContextMenu } from "@tcg/simulator-ui";
import type { CardInteractionMode } from "@tcg/simulator-contract";
import {
  cardController,
  type RiftboundClientMatchStateV1,
  type RiftboundClientMatchActionInputV1,
} from "@tcg/riftbound-tabletop";
import type { ManualInteractions } from "./manual-interactions";
import { manualCardMenu } from "./manual-ui-adapter";

/** Riftbound supplies commands; the catalog owns the context surface and input behavior. */
export function RiftboundCardMenu(props: {
  state: RiftboundClientMatchStateV1;
  id: string;
  viewerId: string;
  ui: ManualInteractions;
  dispatch: (action: RiftboundClientMatchActionInputV1) => void;
  inspect: (id: string) => void;
  close: () => void;
}) {
  const { entityFor } = useRiftboundPresentation();
  const { state, id, viewerId, close } = props;
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [mode, setMode] = useState<CardInteractionMode>("quick");
  useLayoutEffect(() => {
    setAnchor(
      document.querySelector<HTMLElement>('[data-riftbound-card="' + CSS.escape(id) + '"]'),
    );
  }, [id, state.manual?.branchId]);
  const card = state.cards[id];
  if (!card || cardController(card) !== viewerId) return null;
  const model = manualCardMenu(props);
  const pile = card.zone === "deck" || card.zone === "runeDeck";
  const entity = entityFor(card, state, card.cardId !== "hidden");
  if (pile) {
    entity.title = card.zone === "deck" ? m.main_deck() : m.rune_deck();
    entity.subtitle = m.deck();
    entity.face = "hidden";
    entity.imageUrl = undefined;
    entity.traits = [];
    entity.stats = [];
  }
  return (
    <CardContextMenu
      entity={entity}
      actions={model.actions}
      mode={mode}
      onModeChange={setMode}
      open
      anchorElement={anchor}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      onAction={model.execute}
      visualIdentity={{ hideDisabledActionsInQuickMode: true, actionsFirstOnMobile: true }}
    />
  );
}
