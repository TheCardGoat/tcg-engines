import { Button, Group, Stack, Text } from "@mantine/core";
import {
  initSimulatorSoundService,
  playActionAttentionSound,
  playSimulatorSound,
  type SimulatorSoundId,
} from "@tcg/simulator-presentation/audio/sound-service";
import { RIFTBOUND_SOUND_LABELS } from "../riftbound-audio";

/** Uses the regular cue path, including Riftbound's recordings, volume, and mute. */
export function RiftboundSoundPreview() {
  return (
    <details>
      <summary>Sound check</summary>
      <Stack gap="xs" mt="sm">
        <Text size="xs" fw={600}>
          Kenney + Fantasy Deck Builder
        </Text>
        <Text size="xs">Listen to each action. Sound settings apply.</Text>
        <Group gap="xs">
          {(Object.keys(RIFTBOUND_SOUND_LABELS) as SimulatorSoundId[]).map((cue) => (
            <Button
              key={cue}
              size="compact-xs"
              variant="light"
              onClick={() => {
                void initSimulatorSoundService();
                if (cue === "attention.reminder") playActionAttentionSound(() => true);
                else playSimulatorSound(cue);
              }}
            >
              {RIFTBOUND_SOUND_LABELS[cue]}
            </Button>
          ))}
        </Group>
      </Stack>
    </details>
  );
}
