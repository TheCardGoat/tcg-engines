import { matchCardName } from "./match-card-text";
import { m } from "../../i18n/messages";
import { Checkbox, Stack, Text } from "@mantine/core";
import { riftboundCardsByCanonicalId } from "@tcg/riftbound-cards";
import type { GameConfig } from "@tcg/riftbound-engine";
import { riftboundPrintedEntity } from "./riftbound-entity";
import { RiftboundCardFace } from "./RiftboundCardFace";

export function RiftboundBattlefieldSetup({
  decks,
  value,
  onChange,
}: {
  decks: GameConfig["players"];
  value: GameConfig["battlefields"];
  onChange: (value: GameConfig["battlefields"]) => void;
}) {
  return (
    <Stack gap="xs" aria-label={m.battlefield_setup()}>
      <Text fw={600} size="sm">
        {m.battlefields()}
      </Text>
      <Checkbox
        label={m.choose_battlefields_for_practice()}
        checked={!!value}
        onChange={(event) =>
          onChange(
            event.currentTarget.checked
              ? [decks[0].battlefields[0]!, decks[1].battlefields[0]!]
              : undefined,
          )
        }
      />
      <Text size="xs" c="dimmed">
        {value
          ? m.practice_override_each_seat_uses_the_selected_battlefield()
          : m.duel_rules_one_random_battlefield_from_each_deck()}
      </Text>
      {value &&
        ([0, 1] as const).map((seat) => (
          <fieldset key={seat} className="riftbound-field-choices">
            <legend>{seat === 0 ? m.your_battlefield() : m.bot_battlefield()}</legend>
            {decks[seat].battlefields.map((id) => {
              const definition = riftboundCardsByCanonicalId.get(id);
              return (
                <button
                  type="button"
                  key={id}
                  aria-pressed={value[seat] === id}
                  onClick={() => onChange(seat === 0 ? [id, value[1]] : [value[0], id])}
                >
                  {definition && (
                    <RiftboundCardFace
                      entity={riftboundPrintedEntity(definition)}
                      as="div"
                      fill
                      fullImageChrome="edge-to-edge"
                      imageLoading="lazy"
                    />
                  )}
                  <span>{matchCardName(id)}</span>
                </button>
              );
            })}
          </fieldset>
        ))}
    </Stack>
  );
}
