import { useRiftboundPresentation } from "./card-localization";
import { CARD_PRESENTATION_LAYERS } from "@tcg/simulator-ui";
import { CardMarkerIcon } from "./CardMarkers";
import { keywordMarkers, type KeywordMarker } from "./card-markers";
import { useState } from "react";
import { Button, NumberInput, Popover, Stack, Switch, TextInput } from "@mantine/core";
import type {
  RiftboundClientCardV1,
  RiftboundClientMatchStateV1,
  RiftboundClientMatchActionInputV1,
} from "@tcg/riftbound-tabletop";

export function CardTabletopControls({
  card,
  state,
  disabled,
  dispatch,
}: {
  card: RiftboundClientCardV1;
  state: RiftboundClientMatchStateV1;
  disabled: boolean;
  dispatch: (action: RiftboundClientMatchActionInputV1) => void;
}) {
  const { cardName } = useRiftboundPresentation();
  const [custom, setCustom] = useState("");
  const def = state.cardDefinitions[card.cardId];
  const unit = def?.cardType.toLowerCase().endsWith("unit");
  const gear = def?.cardType.toLowerCase().endsWith("gear");
  const onBoard = ["base", "play", "battlefieldTwo", "legend"].includes(card.zone);
  const counter = (name: string, value: number) =>
    dispatch({ type: "set_counter", cardId: card.id, counter: name, value });
  return (
    <Popover
      position="bottom"
      middlewares={{ flip: true, shift: { crossAxis: true, padding: 12 } }}
      withinPortal
      trapFocus
      zIndex={CARD_PRESENTATION_LAYERS.focus + 1}
      shadow="md"
      width={270}
    >
      <Popover.Target>
        <Button size="compact-xs" disabled={disabled}>
          Markers & gear
        </Button>
      </Popover.Target>
      <Popover.Dropdown style={{ maxHeight: "min(70dvh, 520px)", overflowY: "auto" }}>
        <fieldset disabled={disabled} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
          <Stack gap="xs">
            {onBoard && card.face === "up" && (
              <>
                {unit && (
                  <Switch
                    label="Buff (+1 might)"
                    checked={!!(card.buff ?? card.counters.buff)}
                    onChange={(event) => counter("buff", event.currentTarget.checked ? 1 : 0)}
                  />
                )}
                <Switch
                  label="Empowered"
                  checked={!!card.counters.empowered}
                  onChange={(event) => counter("empowered", event.currentTarget.checked ? 1 : 0)}
                />
                {!!card.counters.empowered && (
                  <NumberInput
                    label="Empowered count (if a card permits multiple)"
                    min={1}
                    allowDecimal={false}
                    value={card.counters.empowered}
                    onChange={(value) => {
                      if (typeof value === "number") counter("empowered", value);
                    }}
                  />
                )}
                {unit && (
                  <>
                    <NumberInput
                      label="Marked damage"
                      min={0}
                      allowDecimal={false}
                      value={card.counters.damage ?? 0}
                      onChange={(value) => {
                        if (typeof value === "number") counter("damage", value);
                      }}
                    />
                    <NumberInput
                      label="Might adjustment · this turn"
                      allowDecimal={false}
                      value={card.counters.might_turn ?? 0}
                      onChange={(value) => {
                        if (typeof value === "number") counter("might_turn", value);
                      }}
                    />
                    <NumberInput
                      label="Other might adjustment"
                      allowDecimal={false}
                      value={card.counters.might ?? 0}
                      onChange={(value) => {
                        if (typeof value === "number") counter("might", value);
                      }}
                    />
                  </>
                )}
                {unit && (
                  <details className="riftbound-granted-abilities">
                    <summary>Granted abilities</summary>
                    <small>
                      Record abilities granted by an effect. Printed and attached keywords appear
                      automatically; conditional effects still need player resolution.
                    </small>
                    <Stack gap="xs" mt="xs">
                      {(Object.keys(keywordMarkers) as KeywordMarker[]).map((id) => (
                        <Switch
                          key={id}
                          label={
                            <span className="riftbound-status-control-label">
                              <CardMarkerIcon icon={id} />
                              {keywordMarkers[id].label}
                            </span>
                          }
                          checked={!!card.counters[id]}
                          onChange={(event) => counter(id, event.currentTarget.checked ? 1 : 0)}
                        />
                      ))}
                    </Stack>
                  </details>
                )}
                <TextInput
                  label="Custom counter (XP, etc.)"
                  maxLength={32}
                  value={custom}
                  onChange={(event) => setCustom(event.currentTarget.value)}
                />
                {custom.trim() &&
                  !["buff", "damage", "might", "might_turn", "empowered"].includes(
                    custom.trim(),
                  ) && (
                    <NumberInput
                      label={custom.trim()}
                      allowDecimal={false}
                      value={card.counters[custom.trim()] ?? 0}
                      onChange={(value) => {
                        if (typeof value === "number") counter(custom.trim(), value);
                      }}
                    />
                  )}
              </>
            )}
            {gear && onBoard && (
              <>
                <label>
                  Attach to a unit
                  <select
                    aria-label="Attach gear to unit"
                    value={card.attachedTo ?? ""}
                    onChange={(event) =>
                      dispatch({
                        type: "attach_card",
                        cardId: card.id,
                        hostId: event.currentTarget.value || null,
                      })
                    }
                  >
                    <option value="">Not attached</option>
                    {Object.values(state.cards)
                      .filter(
                        (host) =>
                          host.face === "up" &&
                          ["base", "play", "battlefieldTwo"].includes(host.zone) &&
                          state.cardDefinitions[host.cardId]?.cardType
                            .toLowerCase()
                            .endsWith("unit"),
                      )
                      .map((host, index) => (
                        <option key={host.id} value={host.id}>
                          {cardName(host.cardId, state)} · {host.zone} · #{index + 1}
                        </option>
                      ))}
                  </select>
                </label>
              </>
            )}
            {["hand", "champion"].includes(card.zone) && (
              <>
                <Button
                  onClick={() =>
                    dispatch({ type: "hide_card", cardId: card.id, battlefield: "play" })
                  }
                >
                  Hide at left battlefield
                </Button>
                <Button
                  onClick={() =>
                    dispatch({ type: "hide_card", cardId: card.id, battlefield: "battlefieldTwo" })
                  }
                >
                  Hide at right battlefield
                </Button>
              </>
            )}
            {card.hiddenAt && (
              <Button onClick={() => dispatch({ type: "set_face", cardId: card.id, face: "up" })}>
                Reveal / play hidden card
              </Button>
            )}
            <small>
              Record effects after resolving their costs. Empowered grants no automatic might. Clear
              temporary markers at the appropriate cleanup.
            </small>
            <Button
              size="compact-xs"
              variant="subtle"
              onClick={() => dispatch({ type: "clear_markers", scope: "damage" })}
            >
              Clear your marked damage
            </Button>
            <Button
              size="compact-xs"
              variant="subtle"
              onClick={() => dispatch({ type: "clear_markers", scope: "turn" })}
            >
              Clear your turn markers
            </Button>
          </Stack>
        </fieldset>
      </Popover.Dropdown>
    </Popover>
  );
}
